// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {
    TransparentUpgradeableProxy,
    ITransparentUpgradeableProxy
} from "@openzeppelin/contracts/proxy/transparent/TransparentUpgradeableProxy.sol";
import {ProxyAdmin} from "@openzeppelin/contracts/proxy/transparent/ProxyAdmin.sol";
import {ERC1967Utils} from "@openzeppelin/contracts/proxy/ERC1967/ERC1967Utils.sol";
import {Initializable} from "@openzeppelin/contracts/proxy/utils/Initializable.sol";
import {Market} from "../src/Market.sol";

/// 돈을 받으면 거부하는 판매자 (마루에서 PCL 규칙에 막혀 지급이 실패하는 상황을 흉내)
contract RejectingSeller {
    function list(Market m, uint256 price) external returns (uint256) {
        return m.createListing("Blocked item", "", "", price);
    }

    function dispute(Market m, uint256 dealId) external {
        m.openDispute(dealId);
    }

    receive() external payable {
        revert("blocked");
    }
}

/// 돈을 받는 순간 다시 컨트랙트를 호출하는 공격자 판매자 (재진입 시도)
contract ReentrantSeller {
    Market public m;
    uint256 public dealId;

    function list(Market m_, uint256 price) external returns (uint256) {
        m = m_;
        return m_.createListing("Bait", "", "", price);
    }

    function setDeal(uint256 id) external {
        dealId = id;
    }

    function cancel(uint256 id) external {
        m.refund(id);
    }

    receive() external payable {
        // 이미 지급된 거래로 한 번 더 받아 가려는 시도
        m.claimAfterDeadline(dealId);
    }
}

contract MarketTest is Test {
    Market market;

    address owner = makeAddr("owner");
    address arbiter = makeAddr("arbiter");
    address seller = makeAddr("seller");
    address buyer = makeAddr("buyer");
    address stranger = makeAddr("stranger");

    uint64 constant PERIOD = 3 days;
    uint256 constant PRICE = 30_000 ether; // 3만 OKRW (18자리)

    function setUp() public {
        // 실제 배포처럼: 로직 컨트랙트 + 프록시. 사용자는 프록시 주소만 쓴다.
        Market logic = new Market();
        bytes memory init = abi.encodeCall(Market.initialize, (owner, arbiter, PERIOD));
        TransparentUpgradeableProxy proxy = new TransparentUpgradeableProxy(address(logic), owner, init);
        market = Market(address(proxy));

        vm.deal(buyer, 1_000_000 ether);
        vm.deal(stranger, 1_000_000 ether);
    }

    function _list() internal returns (uint256) {
        vm.prank(seller);
        return
            market.createListing(unicode"중고 키보드", unicode"한 달 사용", "https://example.com/k.jpg", PRICE);
    }

    /// 구매 요청 → 판매자 수락(예약). sellerAddr는 판매글을 올린 주소
    function _reserve(uint256 id, address who, address sellerAddr) internal {
        vm.prank(who);
        market.requestPurchase(id);
        vm.prank(sellerAddr);
        market.acceptRequest(id, who);
    }

    function _listAndBuy() internal returns (uint256 listingId, uint256 dealId) {
        listingId = _list();
        _reserve(listingId, buyer, seller);
        vm.prank(buyer);
        dealId = market.buy{value: PRICE}(listingId);
    }

    // ───────────── 초기화 ─────────────

    function test_InitializeSetsConfig() public view {
        assertEq(market.owner(), owner);
        assertEq(market.arbiter(), arbiter);
        assertEq(market.confirmPeriod(), PERIOD);
        assertEq(market.nextListingId(), 1);
        assertEq(market.nextDealId(), 1);
    }

    function test_RevertWhen_InitializeTwice() public {
        vm.expectRevert(Initializable.InvalidInitialization.selector);
        market.initialize(stranger, stranger, 1);
    }

    function test_RevertWhen_InitializeLogicDirectly() public {
        Market logic = new Market();
        vm.expectRevert(Initializable.InvalidInitialization.selector);
        logic.initialize(owner, arbiter, PERIOD);
    }

    // ───────────── 판매글 ─────────────

    function test_CreateListing() public {
        vm.expectEmit(true, true, false, true);
        emit Market.ListingCreated(1, seller, PRICE, unicode"중고 키보드");
        uint256 id = _list();

        Market.Listing memory l = market.getListing(id);
        assertEq(l.id, 1);
        assertEq(l.seller, seller);
        assertEq(l.price, PRICE);
        assertEq(l.title, unicode"중고 키보드");
        assertEq(uint8(l.status), uint8(Market.ListingStatus.Active));
        assertEq(l.dealId, 0);
        assertEq(market.getListingIdsBySeller(seller).length, 1);
    }

    function test_RevertWhen_ZeroPrice() public {
        vm.prank(seller);
        vm.expectRevert(Market.ZeroPrice.selector);
        market.createListing("A", "", "", 0);
    }

    function test_RevertWhen_EmptyTitle() public {
        vm.prank(seller);
        vm.expectRevert(Market.EmptyTitle.selector);
        market.createListing("", "", "", 1);
    }

    function test_RevertWhen_TitleTooLong() public {
        vm.prank(seller);
        vm.expectRevert(abi.encodeWithSelector(Market.TooLong.selector, "title"));
        market.createListing(string(new bytes(101)), "", "", 1);
    }

    function test_CancelListing() public {
        uint256 id = _list();
        vm.prank(seller);
        market.cancelListing(id);
        assertEq(uint8(market.getListing(id).status), uint8(Market.ListingStatus.Cancelled));
    }

    function test_RevertWhen_CancelByOther() public {
        uint256 id = _list();
        vm.prank(stranger);
        vm.expectRevert(Market.NotSeller.selector);
        market.cancelListing(id);
    }

    function test_RevertWhen_CancelReserved() public {
        (uint256 id,) = _listAndBuy();
        vm.prank(seller);
        vm.expectRevert(abi.encodeWithSelector(Market.ListingNotActive.selector, id));
        market.cancelListing(id);
    }

    // ───────────── 결제 ─────────────

    function test_Buy() public {
        uint256 id = _list();
        _reserve(id, buyer, seller);
        vm.expectEmit(true, true, true, true);
        emit Market.DealCreated(1, id, buyer, seller, PRICE, uint64(block.timestamp) + PERIOD);
        vm.prank(buyer);
        uint256 dealId = market.buy{value: PRICE}(id);

        Market.Deal memory d = market.getDeal(dealId);
        assertEq(d.listingId, id);
        assertEq(d.buyer, buyer);
        assertEq(d.seller, seller);
        assertEq(d.amount, PRICE);
        assertEq(d.deadline, uint64(block.timestamp) + PERIOD);
        assertEq(uint8(d.status), uint8(Market.DealStatus.Funded));

        Market.Listing memory l = market.getListing(id);
        assertEq(uint8(l.status), uint8(Market.ListingStatus.Reserved));
        assertEq(l.dealId, dealId);

        assertEq(address(market).balance, PRICE); // 돈은 컨트랙트가 보관
        assertEq(seller.balance, 0);
        assertEq(market.getDealIdsByBuyer(buyer)[0], dealId);
        assertEq(market.getDealIdsBySeller(seller)[0], dealId);
        (,, bool active) = market.getReservation(id);
        assertFalse(active); // 결제하면 예약은 끝
    }

    function test_RevertWhen_WrongPayment() public {
        uint256 id = _list();
        _reserve(id, buyer, seller);
        vm.prank(buyer);
        vm.expectRevert(abi.encodeWithSelector(Market.WrongPayment.selector, PRICE, PRICE - 1));
        market.buy{value: PRICE - 1}(id);
    }

    function test_RevertWhen_SellerBuysOwnListing() public {
        uint256 id = _list();
        vm.deal(seller, PRICE);
        vm.prank(seller);
        vm.expectRevert(Market.SellerCannotBuy.selector);
        market.buy{value: PRICE}(id);
    }

    function test_RevertWhen_BuyDealtListing() public {
        (uint256 id,) = _listAndBuy();
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(Market.ListingNotActive.selector, id));
        market.buy{value: PRICE}(id);
    }

    function test_RevertWhen_BuyMissingListing() public {
        vm.prank(buyer);
        vm.expectRevert(abi.encodeWithSelector(Market.ListingNotFound.selector, 9));
        market.buy{value: 1}(9);
    }

    // ───────────── 마무리 ─────────────

    function test_ReleasePaysSeller() public {
        (uint256 id, uint256 dealId) = _listAndBuy();
        vm.prank(buyer);
        market.release(dealId);

        assertEq(seller.balance, PRICE);
        assertEq(address(market).balance, 0);
        assertEq(uint8(market.getDeal(dealId).status), uint8(Market.DealStatus.Released));
        assertEq(uint8(market.getListing(id).status), uint8(Market.ListingStatus.Sold));
    }

    function test_RevertWhen_ReleaseByNonBuyer() public {
        (, uint256 dealId) = _listAndBuy();
        vm.prank(seller);
        vm.expectRevert(Market.NotBuyer.selector);
        market.release(dealId);
    }

    function test_RefundReturnsToBuyer() public {
        (uint256 id, uint256 dealId) = _listAndBuy();
        uint256 before = buyer.balance;
        vm.prank(seller);
        market.refund(dealId);

        assertEq(buyer.balance, before + PRICE);
        assertEq(uint8(market.getDeal(dealId).status), uint8(Market.DealStatus.Refunded));
        assertEq(uint8(market.getListing(id).status), uint8(Market.ListingStatus.Cancelled));
    }

    function test_RevertWhen_RefundByNonSeller() public {
        (, uint256 dealId) = _listAndBuy();
        vm.prank(buyer);
        vm.expectRevert(Market.NotSeller.selector);
        market.refund(dealId);
    }

    function test_RevertWhen_ProcessTwice() public {
        (, uint256 dealId) = _listAndBuy();
        vm.prank(buyer);
        market.release(dealId);
        vm.prank(seller);
        vm.expectRevert(abi.encodeWithSelector(Market.DealNotFunded.selector, dealId));
        market.refund(dealId);
    }

    function test_ClaimAfterDeadline() public {
        (, uint256 dealId) = _listAndBuy();
        vm.warp(block.timestamp + PERIOD + 1);
        vm.expectEmit(true, true, false, true);
        emit Market.DealReleased(dealId, seller, PRICE, true);
        vm.prank(seller);
        market.claimAfterDeadline(dealId);
        assertEq(seller.balance, PRICE);
    }

    function test_RevertWhen_ClaimBeforeDeadline() public {
        (, uint256 dealId) = _listAndBuy();
        uint64 deadline = market.getDeal(dealId).deadline;
        vm.warp(deadline); // 기한 "당일"은 아직 안 됨 (block.timestamp > deadline 이어야 함)
        vm.prank(seller);
        vm.expectRevert(abi.encodeWithSelector(Market.DeadlineNotPassed.selector, dealId, deadline, deadline));
        market.claimAfterDeadline(dealId);
    }

    // ───────────── 분쟁 ─────────────

    function test_DisputeBlocksNormalActions() public {
        (, uint256 dealId) = _listAndBuy();
        vm.prank(buyer);
        market.openDispute(dealId);
        assertEq(uint8(market.getDeal(dealId).status), uint8(Market.DealStatus.Disputed));

        vm.warp(block.timestamp + PERIOD + 1);
        vm.prank(seller);
        vm.expectRevert(abi.encodeWithSelector(Market.DealNotFunded.selector, dealId));
        market.claimAfterDeadline(dealId);
    }

    function test_RevertWhen_DisputeByStranger() public {
        (, uint256 dealId) = _listAndBuy();
        vm.prank(stranger);
        vm.expectRevert(Market.NotParty.selector);
        market.openDispute(dealId);
    }

    function test_ArbiterResolvesToBuyer() public {
        (uint256 id, uint256 dealId) = _listAndBuy();
        vm.prank(seller);
        market.openDispute(dealId);
        uint256 before = buyer.balance;

        vm.prank(arbiter);
        market.resolveDispute(dealId, false);
        assertEq(buyer.balance, before + PRICE);
        assertEq(uint8(market.getListing(id).status), uint8(Market.ListingStatus.Cancelled));
    }

    function test_ArbiterResolvesToSeller() public {
        (, uint256 dealId) = _listAndBuy();
        vm.prank(buyer);
        market.openDispute(dealId);
        vm.prank(arbiter);
        market.resolveDispute(dealId, true);
        assertEq(seller.balance, PRICE);
    }

    function test_RevertWhen_ResolveByNonArbiter() public {
        (, uint256 dealId) = _listAndBuy();
        vm.prank(buyer);
        market.openDispute(dealId);
        vm.prank(owner); // 관리자도 돈은 못 옮긴다
        vm.expectRevert(Market.NotArbiter.selector);
        market.resolveDispute(dealId, true);
    }

    function test_RevertWhen_ResolveWithoutDispute() public {
        (, uint256 dealId) = _listAndBuy();
        vm.prank(arbiter);
        vm.expectRevert(abi.encodeWithSelector(Market.DealNotDisputed.selector, dealId));
        market.resolveDispute(dealId, true);
    }

    /// 판매자에게 돈이 안 들어가는 상황(마루에서 PCL에 막힘)에서도 돈이 갇히지 않는다
    function test_StuckPaymentRecoveredByDispute() public {
        RejectingSeller rs = new RejectingSeller();
        uint256 id = rs.list(market, PRICE);
        _reserve(id, buyer, address(rs));
        vm.prank(buyer);
        uint256 dealId = market.buy{value: PRICE}(id);

        vm.prank(buyer);
        vm.expectRevert(abi.encodeWithSelector(Market.TransferFailed.selector, address(rs), PRICE));
        market.release(dealId); // 판매자가 못 받음 → 통째로 되돌려짐, 돈은 그대로 보관

        uint256 before = buyer.balance;
        vm.prank(buyer);
        market.openDispute(dealId);
        vm.prank(arbiter);
        market.resolveDispute(dealId, false);
        assertEq(buyer.balance, before + PRICE);
        assertEq(address(market).balance, 0);
    }

    /// 재진입 공격: 돈을 받는 순간 다시 호출해도 실패하고, 전체가 되돌려진다
    function test_ReentrancyBlocked() public {
        ReentrantSeller rs = new ReentrantSeller();
        uint256 id = rs.list(market, PRICE);
        _reserve(id, buyer, address(rs));
        vm.prank(buyer);
        uint256 dealId = market.buy{value: PRICE}(id);
        rs.setDeal(dealId);

        vm.prank(buyer);
        vm.expectRevert(abi.encodeWithSelector(Market.TransferFailed.selector, address(rs), PRICE));
        market.release(dealId);
        assertEq(address(market).balance, PRICE);
        assertEq(uint8(market.getDeal(dealId).status), uint8(Market.DealStatus.Funded));
    }

    // ───────────── 관리자 ─────────────

    function test_OwnerSetsConfirmPeriod() public {
        vm.prank(owner);
        market.setConfirmPeriod(5 minutes);
        assertEq(market.confirmPeriod(), 5 minutes);
    }

    function test_RevertWhen_NonOwnerSetsConfig() public {
        vm.startPrank(stranger);
        vm.expectRevert(Market.NotOwner.selector);
        market.setConfirmPeriod(1);
        vm.expectRevert(Market.NotOwner.selector);
        market.setArbiter(stranger);
        vm.stopPrank();
    }

    function test_OwnerChangesArbiter() public {
        vm.prank(owner);
        market.setArbiter(stranger);
        assertEq(market.arbiter(), stranger);
    }

    // ───────────── 판매글 수정 ─────────────

    function test_UpdateListing() public {
        uint256 id = _list();
        vm.expectEmit(true, false, false, true);
        emit Market.ListingUpdated(id, 25_000 ether, unicode"키보드 가격 내려요");
        vm.prank(seller);
        market.updateListing(id, unicode"키보드 가격 내려요", unicode"급처", "", 25_000 ether);

        Market.Listing memory l = market.getListing(id);
        assertEq(l.title, unicode"키보드 가격 내려요");
        assertEq(l.description, unicode"급처");
        assertEq(l.imageURI, "");
        assertEq(l.price, 25_000 ether);
        assertEq(l.seller, seller); // 판매자·상태·등록 시각은 그대로
        assertEq(uint8(l.status), uint8(Market.ListingStatus.Active));
    }

    function test_RevertWhen_UpdateByOther() public {
        uint256 id = _list();
        vm.prank(stranger);
        vm.expectRevert(Market.NotSeller.selector);
        market.updateListing(id, "A", "", "", 1);
    }

    function test_RevertWhen_UpdateReserved() public {
        (uint256 id,) = _listAndBuy();
        vm.prank(seller);
        vm.expectRevert(abi.encodeWithSelector(Market.ListingNotActive.selector, id));
        market.updateListing(id, "A", "", "", 1);
    }

    function test_RevertWhen_UpdateWithBadInput() public {
        uint256 id = _list();
        vm.startPrank(seller);
        vm.expectRevert(Market.ZeroPrice.selector);
        market.updateListing(id, "A", "", "", 0);
        vm.expectRevert(Market.EmptyTitle.selector);
        market.updateListing(id, "", "", "", 1);
        vm.stopPrank();
    }

    /// 판매자가 가격을 올린 뒤 구매자가 옛 가격으로 결제하면 실패 (가격을 몰래 바꿔 더 받아 갈 수 없음)
    function test_BuyAtOldPriceFailsAfterUpdate() public {
        uint256 id = _list();
        vm.prank(seller);
        market.updateListing(id, "A", "", "", PRICE * 2);
        _reserve(id, buyer, seller);
        vm.prank(buyer);
        vm.expectRevert(abi.encodeWithSelector(Market.WrongPayment.selector, PRICE * 2, PRICE));
        market.buy{value: PRICE}(id);
    }

    // ───────────── 업그레이드 ─────────────

    /// 프록시의 로직만 새 버전으로 바꿔도, 이미 저장된 판매글·거래·잔고는 그대로 남는다
    function test_UpgradeKeepsData() public {
        (uint256 id, uint256 dealId) = _listAndBuy();
        ProxyAdmin admin = ProxyAdmin(address(uint160(uint256(vm.load(address(market), ERC1967Utils.ADMIN_SLOT)))));
        assertEq(admin.owner(), owner);

        Market newLogic = new Market();
        vm.prank(owner);
        admin.upgradeAndCall(ITransparentUpgradeableProxy(address(market)), address(newLogic), "");

        assertEq(
            address(uint160(uint256(vm.load(address(market), ERC1967Utils.IMPLEMENTATION_SLOT)))), address(newLogic)
        );
        assertEq(market.getListing(id).title, unicode"중고 키보드");
        assertEq(market.getDeal(dealId).amount, PRICE);
        assertEq(address(market).balance, PRICE);
        assertEq(market.owner(), owner);
    }

    function test_RevertWhen_UpgradeByStranger() public {
        ProxyAdmin admin = ProxyAdmin(address(uint160(uint256(vm.load(address(market), ERC1967Utils.ADMIN_SLOT)))));
        Market newLogic = new Market();
        vm.prank(stranger);
        vm.expectRevert();
        admin.upgradeAndCall(ITransparentUpgradeableProxy(address(market)), address(newLogic), "");
    }

    // ───────────── 구매 요청 → 수락(예약) → 결제 ─────────────

    function test_RequestPurchase() public {
        uint256 id = _list();
        vm.expectEmit(true, true, false, false);
        emit Market.PurchaseRequested(id, buyer);
        vm.prank(buyer);
        market.requestPurchase(id);
        vm.prank(stranger);
        market.requestPurchase(id);

        assertTrue(market.hasRequested(id, buyer));
        address[] memory reqs = market.getRequesters(id);
        assertEq(reqs.length, 2);
        assertEq(reqs[0], buyer);
        assertEq(reqs[1], stranger);
        assertEq(market.getRequestedListingIds(buyer)[0], id);
        assertEq(address(market).balance, 0); // 요청만으로는 돈이 움직이지 않음
    }

    function test_RevertWhen_RequestTwice() public {
        uint256 id = _list();
        vm.startPrank(buyer);
        market.requestPurchase(id);
        vm.expectRevert(abi.encodeWithSelector(Market.AlreadyRequested.selector, id));
        market.requestPurchase(id);
        vm.stopPrank();
    }

    function test_RevertWhen_SellerRequestsOwn() public {
        uint256 id = _list();
        vm.prank(seller);
        vm.expectRevert(Market.SellerCannotBuy.selector);
        market.requestPurchase(id);
    }

    function test_CancelRequestRemovesFromList() public {
        uint256 id = _list();
        vm.prank(buyer);
        market.requestPurchase(id);
        vm.prank(buyer);
        market.cancelRequest(id);
        assertFalse(market.hasRequested(id, buyer));
        assertEq(market.getRequesters(id).length, 0);
        // 다시 요청해도 목록에는 한 번만
        vm.prank(buyer);
        market.requestPurchase(id);
        assertEq(market.getRequesters(id).length, 1);
    }

    function test_AcceptRequestReserves() public {
        uint256 id = _list();
        vm.prank(buyer);
        market.requestPurchase(id);
        uint64 payBy = uint64(block.timestamp) + market.DEFAULT_PAY_WINDOW();
        vm.expectEmit(true, true, false, true);
        emit Market.RequestAccepted(id, buyer, payBy);
        vm.prank(seller);
        market.acceptRequest(id, buyer);

        (address b, uint64 p, bool active) = market.getReservation(id);
        assertEq(b, buyer);
        assertEq(p, payBy);
        assertTrue(active);
        assertEq(uint8(market.getListing(id).status), uint8(Market.ListingStatus.Active)); // 결제 전이라 상태는 그대로
    }

    function test_RevertWhen_AcceptByNonSeller() public {
        uint256 id = _list();
        vm.prank(buyer);
        market.requestPurchase(id);
        vm.prank(stranger);
        vm.expectRevert(Market.NotSeller.selector);
        market.acceptRequest(id, buyer);
    }

    function test_RevertWhen_AcceptSomeoneWhoDidNotRequest() public {
        uint256 id = _list();
        vm.prank(seller);
        vm.expectRevert(abi.encodeWithSelector(Market.NotRequested.selector, id, stranger));
        market.acceptRequest(id, stranger);
    }

    function test_RevertWhen_AcceptWhileAnotherReservationActive() public {
        uint256 id = _list();
        _reserve(id, buyer, seller);
        vm.prank(stranger);
        market.requestPurchase(id);
        (, uint64 payBy,) = market.getReservation(id);
        vm.prank(seller);
        vm.expectRevert(abi.encodeWithSelector(Market.ReservationActive.selector, id, buyer, payBy));
        market.acceptRequest(id, stranger);
    }

    function test_RevertWhen_BuyWithoutReservation() public {
        uint256 id = _list();
        vm.prank(buyer);
        market.requestPurchase(id); // 요청만 하고 수락은 안 됨
        vm.prank(buyer);
        vm.expectRevert(abi.encodeWithSelector(Market.NotReservedBuyer.selector, id));
        market.buy{value: PRICE}(id);
    }

    function test_RevertWhen_OtherRequesterBuys() public {
        uint256 id = _list();
        _reserve(id, buyer, seller);
        vm.prank(stranger);
        market.requestPurchase(id);
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(Market.NotReservedBuyer.selector, id));
        market.buy{value: PRICE}(id);
    }

    /// 결제 기한이 지나면 예약은 저절로 무효 → 예약된 구매자도 결제 불가, 판매자는 다른 사람을 수락 가능
    function test_ReservationExpires() public {
        uint256 id = _list();
        _reserve(id, buyer, seller);
        (, uint64 payBy,) = market.getReservation(id);
        vm.warp(uint256(payBy) + 1);

        (,, bool active) = market.getReservation(id);
        assertFalse(active);
        vm.prank(buyer);
        vm.expectRevert(abi.encodeWithSelector(Market.ReservationExpired.selector, id, payBy));
        market.buy{value: PRICE}(id);

        vm.prank(stranger);
        market.requestPurchase(id);
        vm.prank(seller);
        market.acceptRequest(id, stranger); // 기한 지난 예약은 덮어씀
        vm.prank(stranger);
        market.buy{value: PRICE}(id);
    }

    function test_SellerCancelsReservation() public {
        uint256 id = _list();
        _reserve(id, buyer, seller);
        vm.prank(seller);
        market.cancelReservation(id);
        (,, bool active) = market.getReservation(id);
        assertFalse(active);
        assertTrue(market.hasRequested(id, buyer)); // 요청은 남아 있어 다시 수락 가능
        vm.prank(seller);
        market.acceptRequest(id, buyer);
    }

    function test_BuyerCancelsRequestClearsReservation() public {
        uint256 id = _list();
        _reserve(id, buyer, seller);
        vm.prank(buyer);
        market.cancelRequest(id);
        (,, bool active) = market.getReservation(id);
        assertFalse(active);
    }

    function test_RevertWhen_UpdateDuringReservation() public {
        uint256 id = _list();
        _reserve(id, buyer, seller);
        (, uint64 payBy,) = market.getReservation(id);
        vm.prank(seller);
        vm.expectRevert(abi.encodeWithSelector(Market.ReservationActive.selector, id, buyer, payBy));
        market.updateListing(id, "A", "", "", PRICE * 2);
    }

    function test_CancelListingClearsReservation() public {
        uint256 id = _list();
        _reserve(id, buyer, seller);
        vm.prank(seller);
        market.cancelListing(id);
        (,, bool active) = market.getReservation(id);
        assertFalse(active);
    }

    function test_OwnerSetsPayWindow() public {
        assertEq(market.paymentWindow(), 30 minutes); // 설정 전 기본값
        vm.prank(owner);
        market.setPayWindow(10 minutes);
        assertEq(market.paymentWindow(), 10 minutes);
        vm.prank(stranger);
        vm.expectRevert(Market.NotOwner.selector);
        market.setPayWindow(1);
    }
}
