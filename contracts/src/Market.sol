// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Initializable} from "@openzeppelin/contracts/proxy/utils/Initializable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title Market — 판매글 + 안전결제(에스크로)를 한 컨트랙트로
/// @notice 당근처럼 "판매자가 올리고 → 구매자가 고르고 → 돈은 컨트랙트가 맡는" 흐름.
///
///   1) 판매자: createListing(제목, 설명, 사진 링크, 가격)        판매글 등록
///      판매자: updateListing / cancelListing                     판매중일 때만 수정·취소
///   2) 구매자: requestPurchase(판매글 번호)                       구매 요청 (돈은 아직 안 냄, 여러 명 가능)
///      판매자: acceptRequest(판매글 번호, 구매자)                 "이 사람에게 판매" → 예약 (결제 기한 시작)
///      구매자: buy(판매글 번호) + 정확히 그 가격                  예약된 구매자만, 기한 안에 → 거래(Deal) 생성, 돈은 컨트랙트 보관
///      (기한이 지나면 예약은 저절로 풀려 다시 판매중. 판매자는 cancelReservation으로 예약을 풀 수 있다)
///   3) 구매자: release        → 판매자에게 지급 (구매확정)
///      판매자: refund         → 구매자에게 환불 (거래 취소)
///      판매자: claimAfterDeadline → 확정 기한이 지나면 판매자가 받아 감
///      둘 중 누구든: openDispute → 중재자(arbiter)가 resolveDispute로 결정
///
/// 이전 Escrow와 달라진 점
///   - 결제 화폐: ERC-20(MockUSD) → 체인 기본 코인(마루의 OKRW, Anvil의 ETH). msg.value로 받으므로 approve가 필요 없다.
///   - 가격은 판매자가 정하고, 구매자는 그 가격을 그대로 보내야만 산다. (구매자가 금액·판매자를 적는 일방 통보 방식 제거)
///   - 생성자 대신 initialize: 마루의 PCL 프록시(업그레이드 가능 프록시) 뒤에 두기 위해서.
///   - 중재자: 마루에서는 PCL 규칙에 막혀 지급·환불이 실패할 수 있어서, 돈이 갇히지 않도록 제3자가 결정하는 길을 둔다.
contract Market is Initializable, ReentrancyGuard {
    // ───────────── 데이터 ─────────────

    enum ListingStatus {
        Active, // 판매중
        Reserved, // 거래중 (결제돼서 에스크로 진행 중). ※ 결제 전 "예약"은 상태가 아니라 _reservations로 따로 관리
        Sold, // 거래완료
        Cancelled // 판매 취소
    }

    enum DealStatus {
        Funded, // 돈이 컨트랙트에 보관 중
        Released, // 판매자에게 지급됨
        Refunded, // 구매자에게 환불됨
        Disputed // 분쟁 중 (중재자 결정 대기)
    }

    struct Listing {
        uint256 id;
        address seller;
        uint256 price; // wei 단위 (OKRW·ETH 모두 18자리)
        string title;
        string description;
        string imageURI; // 사진 링크. Node 서버가 생기면 서버에 올린 사진 주소가 들어간다
        ListingStatus status;
        uint256 dealId; // 결제되면 연결된 거래 번호 (없으면 0)
        uint64 createdAt;
    }

    struct Deal {
        uint256 id;
        uint256 listingId;
        address buyer;
        address seller;
        uint256 amount;
        uint64 deadline; // 이 시각이 지나면 판매자가 claimAfterDeadline 가능
        DealStatus status;
    }

    /// 판매글 글자 수 상한 (바이트). 체인에 저장하는 비용이 글자 수에 비례하므로 너무 긴 글을 막는다.
    uint256 public constant MAX_TITLE_BYTES = 100;
    uint256 public constant MAX_DESCRIPTION_BYTES = 1000;
    uint256 public constant MAX_IMAGE_URI_BYTES = 300;

    /// 관리자: 확정 기한과 중재자를 바꿀 수 있다. 돈은 건드릴 수 없다.
    address public owner;
    /// 중재자: 분쟁이 열린 거래만 판매자 또는 구매자에게 보낼 수 있다.
    address public arbiter;
    /// 결제 후 구매확정까지 기다리는 시간(초). 이 시간이 지나면 판매자가 직접 받아 갈 수 있다.
    uint64 public confirmPeriod;

    uint256 public nextListingId;
    uint256 public nextDealId;

    mapping(uint256 => Listing) private _listings;
    mapping(uint256 => Deal) private _deals;
    mapping(address => uint256[]) private _listingIdsBySeller;
    mapping(address => uint256[]) private _dealIdsByBuyer;
    mapping(address => uint256[]) private _dealIdsBySeller;

    // ── v2: 구매 요청 → 판매자 수락(예약) → 결제 ──
    // 업그레이드로 추가한 변수는 기존 변수 뒤, __gap 앞에만 넣고 그만큼 __gap을 줄인다. (저장 위치가 밀리지 않게)

    /// 수락 후 결제까지 기다리는 시간(초). 0이면 기본 30분 (업그레이드 전에 초기화하지 않아도 동작하게)
    uint64 public payWindow;
    /// 판매글별: 이 주소가 구매 요청 중인지
    mapping(uint256 => mapping(address => bool)) private _requested;
    /// 판매글별: 요청한 적 있는 주소 목록 (취소한 사람은 _requested가 false)
    mapping(uint256 => address[]) private _requesters;
    /// 판매글별: 판매자가 수락한 구매자와 결제 기한
    mapping(uint256 => Reservation) private _reservations;
    /// 구매자별: 내가 요청한 판매글 번호
    mapping(address => uint256[]) private _requestedListingIds;

    struct Reservation {
        address buyer;
        uint64 payBy;
    }

    uint64 public constant DEFAULT_PAY_WINDOW = 30 minutes;

    /// 업그레이드할 때 새 변수를 넣을 자리. 프록시 뒤의 컨트랙트는 저장 위치가 밀리면 데이터가 깨진다.
    uint256[35] private __gap; // v1: 40칸 → v2에서 5칸 사용

    // ───────────── 이벤트 ─────────────

    event ListingCreated(uint256 indexed id, address indexed seller, uint256 price, string title);
    event ListingUpdated(uint256 indexed id, uint256 price, string title);
    event ListingCancelled(uint256 indexed id);
    event DealCreated(
        uint256 indexed id,
        uint256 indexed listingId,
        address indexed buyer,
        address seller,
        uint256 amount,
        uint64 deadline
    );
    event DealReleased(uint256 indexed id, address indexed seller, uint256 amount, bool afterDeadline);
    event DealRefunded(uint256 indexed id, address indexed buyer, uint256 amount);
    event DisputeOpened(uint256 indexed id, address indexed by);
    event DisputeResolved(uint256 indexed id, bool toSeller);
    event PurchaseRequested(uint256 indexed id, address indexed buyer);
    event PurchaseRequestCancelled(uint256 indexed id, address indexed buyer);
    event RequestAccepted(uint256 indexed id, address indexed buyer, uint64 payBy);
    event ReservationCancelled(uint256 indexed id, address indexed buyer);
    event PayWindowChanged(uint64 window);
    event ConfirmPeriodChanged(uint64 period);
    event ArbiterChanged(address indexed arbiter);

    // ───────────── 오류 ─────────────

    error ZeroPrice();
    error EmptyTitle();
    error TooLong(string field);
    error ListingNotFound(uint256 id);
    error ListingNotActive(uint256 id);
    error NotSeller();
    error NotBuyer();
    error NotParty();
    error NotOwner();
    error NotArbiter();
    error SellerCannotBuy();
    error WrongPayment(uint256 expected, uint256 sent);
    error DealNotFound(uint256 id);
    error DealNotFunded(uint256 id);
    error DealNotDisputed(uint256 id);
    error DeadlineNotPassed(uint256 id, uint64 deadline, uint256 nowTs);
    error InvalidAddress();
    error InvalidPeriod();
    error TransferFailed(address to, uint256 amount);
    error AlreadyRequested(uint256 id);
    error NotRequested(uint256 id, address buyer);
    error ReservationActive(uint256 id, address buyer, uint64 payBy);
    error NotReservedBuyer(uint256 id);
    error ReservationExpired(uint256 id, uint64 payBy);

    // ───────────── 초기화 ─────────────

    /// 로직 컨트랙트 자체는 초기화하지 못하게 잠근다. (프록시를 거쳐서만 쓰도록)
    constructor() {
        _disableInitializers();
    }

    /// 프록시를 만들 때 한 번만 실행된다. (생성자 대신)
    function initialize(address owner_, address arbiter_, uint64 confirmPeriod_) external initializer {
        if (owner_ == address(0) || arbiter_ == address(0)) revert InvalidAddress();
        if (confirmPeriod_ == 0) revert InvalidPeriod();
        owner = owner_;
        arbiter = arbiter_;
        confirmPeriod = confirmPeriod_;
        nextListingId = 1; // 0번은 "없음"을 뜻하도록 1부터
        nextDealId = 1;
    }

    // ───────────── 판매자: 판매글 ─────────────

    /// [쓰기] 판매글 등록. 가격은 판매자가 정하고, 구매자는 이 가격 그대로만 살 수 있다.
    function createListing(string calldata title, string calldata description, string calldata imageURI, uint256 price)
        external
        returns (uint256 id)
    {
        _validateListing(title, description, imageURI, price);

        id = nextListingId++;
        _listings[id] = Listing({
            id: id,
            seller: msg.sender,
            price: price,
            title: title,
            description: description,
            imageURI: imageURI,
            status: ListingStatus.Active,
            dealId: 0,
            createdAt: uint64(block.timestamp)
        });
        _listingIdsBySeller[msg.sender].push(id);
        emit ListingCreated(id, msg.sender, price, title);
    }

    /// [쓰기] 판매글 수정 (판매자만, 판매중일 때만).
    /// 누군가 결제한 뒤(예약중)에는 가격이 바뀌면 안 되므로 막는다.
    /// 구매자가 결제하는 순간 판매자가 가격을 바꿔도, buy는 msg.value == price를 검사하므로 옛 가격으로는 실패한다.
    function updateListing(
        uint256 id,
        string calldata title,
        string calldata description,
        string calldata imageURI,
        uint256 price
    ) external {
        Listing storage l = _getListing(id);
        if (l.seller != msg.sender) revert NotSeller();
        if (l.status != ListingStatus.Active) revert ListingNotActive(id);
        // 예약된 구매자가 결제하려는 중에 가격이 바뀌면 안 되므로, 예약 중에는 수정 금지 (예약을 먼저 풀어야 함)
        Reservation memory r = _reservations[id];
        if (_isActive(r)) revert ReservationActive(id, r.buyer, r.payBy);
        _validateListing(title, description, imageURI, price);

        l.title = title;
        l.description = description;
        l.imageURI = imageURI;
        l.price = price;
        emit ListingUpdated(id, price, title);
    }

    /// [쓰기] 판매 취소. 아직 아무도 결제하지 않은 판매중 글만 내릴 수 있다.
    function cancelListing(uint256 id) external {
        Listing storage l = _getListing(id);
        if (l.seller != msg.sender) revert NotSeller();
        if (l.status != ListingStatus.Active) revert ListingNotActive(id);
        l.status = ListingStatus.Cancelled;
        delete _reservations[id]; // 예약이 있었다면 함께 풀림
        emit ListingCancelled(id);
    }

    // ───────────── 구매 요청 → 판매자 수락(예약) ─────────────

    /// [쓰기] 구매 요청. 돈은 내지 않는다. 판매자가 여러 요청 중 한 명을 고른다.
    function requestPurchase(uint256 id) external {
        Listing storage l = _getListing(id);
        if (l.status != ListingStatus.Active) revert ListingNotActive(id);
        if (msg.sender == l.seller) revert SellerCannotBuy();
        if (_requested[id][msg.sender]) revert AlreadyRequested(id);
        _requested[id][msg.sender] = true;
        _requesters[id].push(msg.sender); // 다시 요청해도 목록에 또 들어가지만, 읽을 때 중복을 걸러 낸다
        _requestedListingIds[msg.sender].push(id);
        emit PurchaseRequested(id, msg.sender);
    }

    /// [쓰기] 구매 요청 취소 (요청한 본인). 내가 예약된 구매자였다면 예약도 풀린다.
    function cancelRequest(uint256 id) external {
        if (!_requested[id][msg.sender]) revert NotRequested(id, msg.sender);
        _requested[id][msg.sender] = false;
        if (_reservations[id].buyer == msg.sender) {
            delete _reservations[id];
            emit ReservationCancelled(id, msg.sender);
        }
        emit PurchaseRequestCancelled(id, msg.sender);
    }

    /// [쓰기] "이 사람에게 판매" (판매자). 그 구매자만 결제 기한 안에 결제할 수 있다.
    /// 다른 사람과의 예약이 아직 유효하면 먼저 cancelReservation으로 풀어야 한다. (기한이 지난 예약은 덮어쓴다)
    function acceptRequest(uint256 id, address buyer) external {
        Listing storage l = _getListing(id);
        if (l.seller != msg.sender) revert NotSeller();
        if (l.status != ListingStatus.Active) revert ListingNotActive(id);
        if (!_requested[id][buyer]) revert NotRequested(id, buyer);
        Reservation memory cur = _reservations[id];
        if (_isActive(cur)) revert ReservationActive(id, cur.buyer, cur.payBy);

        uint64 payBy = uint64(block.timestamp) + paymentWindow();
        _reservations[id] = Reservation({buyer: buyer, payBy: payBy});
        emit RequestAccepted(id, buyer, payBy);
    }

    /// [쓰기] 예약 풀기 (판매자). 구매자의 요청은 남아 있어서 다시 수락할 수 있다.
    function cancelReservation(uint256 id) external {
        Listing storage l = _getListing(id);
        if (l.seller != msg.sender) revert NotSeller();
        address buyer = _reservations[id].buyer;
        delete _reservations[id];
        emit ReservationCancelled(id, buyer);
    }

    // ───────────── 구매자: 결제 ─────────────

    /// [쓰기] 결제. 판매자가 수락한 구매자만, 결제 기한 안에, 판매자가 정한 가격과 정확히 같은 금액을 보내야 한다.
    /// 돈은 판매자에게 바로 가지 않고 이 컨트랙트에 보관된다.
    function buy(uint256 listingId) external payable nonReentrant returns (uint256 dealId) {
        Listing storage l = _getListing(listingId);
        if (l.status != ListingStatus.Active) revert ListingNotActive(listingId);
        if (msg.sender == l.seller) revert SellerCannotBuy();
        // 판매자가 "이 사람에게 판매"로 수락한 구매자만, 결제 기한 안에
        Reservation memory r = _reservations[listingId];
        if (r.buyer != msg.sender) revert NotReservedBuyer(listingId);
        if (block.timestamp > r.payBy) revert ReservationExpired(listingId, r.payBy);
        if (msg.value != l.price) revert WrongPayment(l.price, msg.value);
        delete _reservations[listingId];

        dealId = nextDealId++;
        uint64 deadline = uint64(block.timestamp) + confirmPeriod;
        _deals[dealId] = Deal({
            id: dealId,
            listingId: listingId,
            buyer: msg.sender,
            seller: l.seller,
            amount: msg.value,
            deadline: deadline,
            status: DealStatus.Funded
        });
        l.status = ListingStatus.Reserved;
        l.dealId = dealId;
        _dealIdsByBuyer[msg.sender].push(dealId);
        _dealIdsBySeller[l.seller].push(dealId);
        emit DealCreated(dealId, listingId, msg.sender, l.seller, msg.value, deadline);
    }

    // ───────────── 거래 마무리 ─────────────

    /// [쓰기] 구매확정 (구매자만) → 판매자에게 지급, 판매글은 거래완료
    function release(uint256 dealId) external nonReentrant {
        Deal storage d = _getFundedDeal(dealId);
        if (msg.sender != d.buyer) revert NotBuyer();
        _payout(d, true, false);
    }

    /// [쓰기] 거래 취소 (판매자만) → 구매자에게 환불, 판매글은 판매 취소
    function refund(uint256 dealId) external nonReentrant {
        Deal storage d = _getFundedDeal(dealId);
        if (msg.sender != d.seller) revert NotSeller();
        _payout(d, false, false);
    }

    /// [쓰기] 확정 기한이 지났는데 구매자가 구매확정을 안 했으면 판매자가 받아 감
    function claimAfterDeadline(uint256 dealId) external nonReentrant {
        Deal storage d = _getFundedDeal(dealId);
        if (msg.sender != d.seller) revert NotSeller();
        if (block.timestamp <= d.deadline) revert DeadlineNotPassed(dealId, d.deadline, block.timestamp);
        _payout(d, true, true);
    }

    /// [쓰기] 분쟁 신청 (구매자 또는 판매자). 이후에는 중재자만 돈을 보낼 수 있다.
    /// 예: 물건에 문제가 있음, 또는 마루 PCL 규칙에 막혀 지급·환불이 계속 실패함
    function openDispute(uint256 dealId) external {
        Deal storage d = _getFundedDeal(dealId);
        if (msg.sender != d.buyer && msg.sender != d.seller) revert NotParty();
        d.status = DealStatus.Disputed;
        emit DisputeOpened(dealId, msg.sender);
    }

    /// [쓰기] 중재자의 결정: toSeller = true면 판매자에게, false면 구매자에게
    function resolveDispute(uint256 dealId, bool toSeller) external nonReentrant {
        if (msg.sender != arbiter) revert NotArbiter();
        Deal storage d = _getDeal(dealId);
        if (d.status != DealStatus.Disputed) revert DealNotDisputed(dealId);
        emit DisputeResolved(dealId, toSeller);
        _payout(d, toSeller, false);
    }

    /// 돈을 보내는 공통 부분. CEI 순서: ① 검사(호출 전에 끝남) → ② 상태 변경 → ③ 송금
    /// 상태를 먼저 바꿔 두기 때문에, 받는 쪽이 다시 호출해도(재진입) "이미 끝난 거래"로 막힌다.
    function _payout(Deal storage d, bool toSeller, bool afterDeadline) private {
        Listing storage l = _listings[d.listingId];
        address to;
        if (toSeller) {
            d.status = DealStatus.Released;
            l.status = ListingStatus.Sold;
            to = d.seller;
            emit DealReleased(d.id, d.seller, d.amount, afterDeadline);
        } else {
            d.status = DealStatus.Refunded;
            l.status = ListingStatus.Cancelled;
            to = d.buyer;
            emit DealRefunded(d.id, d.buyer, d.amount);
        }
        (bool ok,) = payable(to).call{value: d.amount}("");
        if (!ok) revert TransferFailed(to, d.amount);
    }

    // ───────────── 관리자 ─────────────

    function setPayWindow(uint64 window) external {
        if (msg.sender != owner) revert NotOwner();
        if (window == 0) revert InvalidPeriod();
        payWindow = window;
        emit PayWindowChanged(window);
    }

    function setConfirmPeriod(uint64 period) external {
        if (msg.sender != owner) revert NotOwner();
        if (period == 0) revert InvalidPeriod();
        confirmPeriod = period; // 이미 만들어진 거래의 기한은 바뀌지 않는다
        emit ConfirmPeriodChanged(period);
    }

    function setArbiter(address arbiter_) external {
        if (msg.sender != owner) revert NotOwner();
        if (arbiter_ == address(0)) revert InvalidAddress();
        arbiter = arbiter_;
        emit ArbiterChanged(arbiter_);
    }

    // ───────────── 읽기 (view, 가스 없음) ─────────────

    /// 수락 후 결제까지의 시간 (설정 안 했으면 30분)
    function paymentWindow() public view returns (uint64) {
        return payWindow == 0 ? DEFAULT_PAY_WINDOW : payWindow;
    }

    /// 지금 유효한 예약. 없거나 기한이 지났으면 active = false
    function getReservation(uint256 id) external view returns (address buyer, uint64 payBy, bool active) {
        Reservation memory r = _reservations[id];
        return (r.buyer, r.payBy, _isActive(r));
    }

    /// 지금 구매 요청 중인 주소들 (취소한 사람·중복 제외)
    function getRequesters(uint256 id) external view returns (address[] memory out) {
        address[] storage all = _requesters[id];
        address[] memory tmp = new address[](all.length);
        uint256 n;
        for (uint256 i = 0; i < all.length; i++) {
            address a = all[i];
            if (!_requested[id][a]) continue;
            bool dup;
            for (uint256 j = 0; j < n; j++) {
                if (tmp[j] == a) {
                    dup = true;
                    break;
                }
            }
            if (!dup) tmp[n++] = a;
        }
        out = new address[](n);
        for (uint256 i = 0; i < n; i++) {
            out[i] = tmp[i];
        }
    }

    function hasRequested(uint256 id, address buyer) external view returns (bool) {
        return _requested[id][buyer];
    }

    /// 내가 요청한 적 있는 판매글 번호 (취소한 것도 포함 → hasRequested로 확인)
    function getRequestedListingIds(address buyer) external view returns (uint256[] memory) {
        return _requestedListingIds[buyer];
    }

    function getListing(uint256 id) external view returns (Listing memory) {
        return _getListing(id);
    }

    function getDeal(uint256 id) external view returns (Deal memory) {
        return _getDeal(id);
    }

    function getListingIdsBySeller(address seller) external view returns (uint256[] memory) {
        return _listingIdsBySeller[seller];
    }

    function getDealIdsByBuyer(address buyer) external view returns (uint256[] memory) {
        return _dealIdsByBuyer[buyer];
    }

    function getDealIdsBySeller(address seller) external view returns (uint256[] memory) {
        return _dealIdsBySeller[seller];
    }

    // ───────────── 내부 도우미 ─────────────

    /// 판매글 입력 규칙 (등록·수정 공통)
    function _validateListing(
        string calldata title,
        string calldata description,
        string calldata imageURI,
        uint256 price
    ) private pure {
        if (price == 0) revert ZeroPrice();
        if (bytes(title).length == 0) revert EmptyTitle();
        if (bytes(title).length > MAX_TITLE_BYTES) revert TooLong("title");
        if (bytes(description).length > MAX_DESCRIPTION_BYTES) revert TooLong("description");
        if (bytes(imageURI).length > MAX_IMAGE_URI_BYTES) revert TooLong("imageURI");
    }

    function _isActive(Reservation memory r) private view returns (bool) {
        return r.buyer != address(0) && block.timestamp <= r.payBy;
    }

    function _getListing(uint256 id) private view returns (Listing storage l) {
        l = _listings[id];
        if (l.seller == address(0)) revert ListingNotFound(id);
    }

    function _getDeal(uint256 id) private view returns (Deal storage d) {
        d = _deals[id];
        if (d.buyer == address(0)) revert DealNotFound(id);
    }

    function _getFundedDeal(uint256 id) private view returns (Deal storage d) {
        d = _getDeal(id);
        if (d.status != DealStatus.Funded) revert DealNotFunded(id);
    }
}
