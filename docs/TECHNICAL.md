# 기술 문서

이 디앱의 구조, 컨트랙트 로직, 웹 화면 동작, 테스트를 설명합니다.
소개는 [README.md](../README.md), 실행 방법은 [GETTING_STARTED.md](GETTING_STARTED.md)를 보세요.

- [1. 전체 구조](#1-전체-구조)
- [2. 폴더 구성](#2-폴더-구성)
- [3. 스마트 컨트랙트](#3-스마트-컨트랙트)
- [4. 웹 화면](#4-웹-화면)
- [5. 테스트](#5-테스트)
- [6. 강의와의 연결](#6-강의와의-연결)

---

## 1. 전체 구조

```
[웹 화면]  web/ — React + wagmi v2 + viem        ← 일반 웹앱의 프론트엔드
   │  읽기: 화면이 노드에 직접 물어봄 (eth_call · 가스 없음 · 서명 없음)
   │  쓰기: 지갑에 서명을 부탁함 ↓
[지갑]     MetaMask — 개인키 보관·서명           ← 로그인 + 결제 비밀번호
   │  서명된 트랜잭션 전송 ↓
[블록체인 네트워크] Anvil · Sepolia · 마루       ← 서버 + DB (실제 이더리움은 수천 개 노드)
   │  블록에 담아 실행 ↓
[스마트 컨트랙트] contracts/ — Market         ← 백엔드 로직 (배포 후 수정 불가, 누구나 검증 가능)
```

백엔드 서버가 없습니다. 화면은 읽기를 노드에 직접 요청하고, 쓰기는 MetaMask를 거쳐 보냅니다. 개인키는 MetaMask 안에만 있고 화면은 볼 수 없습니다.

### 기술 스택

| 영역 | 사용 기술 |
|---|---|
| 컨트랙트 | Solidity 0.8.30, [Foundry](https://getfoundry.sh/) (forge · anvil · cast), OpenZeppelin Contracts v5.7.0 |
| 웹 | Vite, React, TypeScript, wagmi v2 (2.19.5), viem, TanStack Query |
| 지갑 | MetaMask (injected connector만 사용, WalletConnect 등 외부 키 없음) |
| 체인 | Anvil 로컬 (31337), Sepolia (11155111, v1), 마루 테스트넷 (450815) |
| CI | GitHub Actions — 컨트랙트 fmt·build·test, 웹 build·lint ([.github/workflows](../.github/workflows)) |

---

## 2. 폴더 구성

```
escrow-DApp/
├── contracts/                    Foundry 프로젝트
│   ├── src/
│   │   ├── Market.sol            v2: 판매글 + 안전결제 (지금 웹이 쓰는 컨트랙트)
│   │   ├── Escrow.sol            v1 기록: 구매자가 판매자·금액을 입력하는 에스크로
│   │   └── MockUSD.sol           v1 기록: 테스트용 스테이블코인 (ERC-20 + permit)
│   ├── test/                     Foundry 테스트 81개 (Market 40 + v1 41)
│   ├── script/
│   │   ├── DeployMarket.s.sol    v2 배포: 로직 + 프록시, deployments/<chainId>.json 기록
│   │   ├── UpgradeMarket.s.sol   v2 업그레이드: 프록시는 그대로, 로직만 새 버전으로
│   │   └── Deploy.s.sol          v1 배포 (기록용), deployments/v1/ 에 기록
│   ├── deployments/<chainId>.json  v2 Market 주소 (웹이 읽음). v1/ 은 이전 배포 기록
│   └── lib/                      OpenZeppelin, forge-std (git submodule)
└── web/                          Vite + React
    ├── scripts/
    │   ├── sync-contracts.mjs    Market ABI·주소 → src/contracts/generated.ts
    │   └── fix-nonce.mjs         Anvil 재시작 후 nonce 꼬임 해결
    └── src/                      기능(화면)별로 폴더를 나누고, 한 파일에는 한 가지 일만 둠
        ├── main.tsx              진입점 (wagmi·react-query Provider)
        ├── App.tsx               앱 뼈대: 앱 바 + 지금 화면 + 탭 바 (화면 고르기만 함)
        ├── app/router.ts         #/ · #/sell · #/my · #/wallet · #/listing/5 · #/listing/5/edit · #/deal/3 화면 전환
        ├── config/               network.ts(체인·주소 선택), wagmi.ts(지갑·RPC 설정)
        ├── contracts/generated.ts  (자동 생성) Market ABI와 체인별 주소
        ├── layout/               AppBar, TabBar, ScreenHeader(← 뒤로), NotDeployed
        ├── features/
        │   ├── listings/         홈 피드: FeedScreen, ListingCard, SearchBar, searchByTitle(제목 검색), useListings
        │   ├── sell/             판매하기: SellScreen, ListingFormFields, useListingForm, validateListingForm, useCreateListing
        │   ├── listing-detail/   판매글 상세: ListingDetailScreen, ListingActions, useListing, useBuy, useCancelListing
        │   ├── edit-listing/     판매글 수정: EditListingScreen, EditListingForm, useUpdateListing (입력칸은 sell/ 것을 재사용)
        │   ├── my-deals/         내 거래: MyScreen, DealList, DealListItem, MyListings, useMyDeals, useMyListings
        │   ├── deal-detail/      거래 상세: DealDetailScreen, DealSummary, DealActions, DealTimeline, useDeal, useDealEvents
        │   └── wallet/           내 지갑: WalletScreen, WalletSummary, CoinGuide, ConnectButton, NetworkGuard, TestnetNotice, useCoinBalance
        ├── shared/
        │   ├── hooks/            useTx(쓰기 공통), useChainNow(체인 시각), useMarketConfig, useRefreshOnNewBlock
        │   ├── lib/              errors(한국어 오류), format, gas, amount, image, time, dealStatus
        │   └── ui/               TxStatus, Tag, StatusBadge, Thumb, EmptyState
        └── styles/               tokens · base · layout · form · feedback · deals · detail (index.css가 모아 불러옴)
```

---

## 3. 스마트 컨트랙트

### Market ([contracts/src/Market.sol](../contracts/src/Market.sol)) — v2

당근처럼 **판매자가 올리고 → 구매자가 고르고 → 돈은 컨트랙트가 맡는** 구조입니다. v1(Escrow)은 구매자가 판매자 주소·물건·금액을 직접 적어 "이거 살게요"라고 일방적으로 통보하는 형태였는데, 판매자가 가격에 동의한 적이 없다는 문제가 있어 바꿨습니다.

| | v1 Escrow | v2 Market |
|---|---|---|
| 거래 시작 | 구매자가 판매자·금액·마감을 입력 | **판매자가 판매글(가격)을 올리고**, 구매자는 골라서 결제 |
| 가격 | 구매자가 정함 | 판매자가 정함. 구매자는 정확히 그 금액만 보낼 수 있음 |
| 결제 화폐 | ERC-20 MockUSD (approve 또는 permit 필요) | **체인 기본 코인**(마루 OKRW, Anvil ETH). `msg.value`라 approve 없이 서명 1번 |
| 구조 | 생성자 | **`initialize` + 프록시** (마루 PCL 프록시 대비) |
| 분쟁 | 없음 | **중재자(arbiter)**: 분쟁이 열린 거래만 한쪽으로 보냄 |

#### 데이터

| 구조체 | 필드 |
|---|---|
| `Listing` | `id`, `seller`, `price`(wei), `title`, `description`, `imageURI`, `status`(Active/Reserved/Sold/Cancelled), `dealId`, `createdAt` |
| `Deal` | `id`, `listingId`, `buyer`, `seller`, `amount`, `deadline`(= 결제 시각 + `confirmPeriod`), `status`(Funded/Released/Refunded/Disputed) |

제목·설명·사진 링크는 지금은 체인에 저장합니다(제목 100, 설명 1,000, 링크 300바이트 제한). Node 서버 단계에서 서버로 옮기고 체인에는 지문(해시)만 남길 계획입니다.

#### 함수

| 함수 | 누가 | 하는 일 |
|---|---|---|
| `createListing(title, description, imageURI, price)` | 누구나(판매자) | 판매글 등록 |
| `updateListing(id, title, description, imageURI, price)` | 판매자 | 판매중일 때만 수정. 결제된 뒤에는 가격을 못 바꿈 |
| `cancelListing(id)` | 판매자 | 판매중인 글 내리기 |
| `buy(listingId)` payable | 판매자 외 누구나 | `msg.value == price`일 때만. 거래 생성, 돈 보관, 글은 예약중 |
| `release(dealId)` | 구매자 | 구매확정 → 판매자에게 지급, 글은 거래완료 |
| `refund(dealId)` | 판매자 | 거래 취소 → 구매자에게 환불, 글은 판매취소 |
| `claimAfterDeadline(dealId)` | 판매자 | `block.timestamp > deadline`이면 판매자가 받아 감 |
| `openDispute(dealId)` | 구매자·판매자 | 분쟁 신청. 이후 일반 처리 불가 |
| `resolveDispute(dealId, toSeller)` | 중재자 | 분쟁 거래를 판매자 또는 구매자에게 |
| `setConfirmPeriod`, `setArbiter` | 관리자(owner) | 설정 변경. **돈은 못 옮김** |
| `getListing`, `getDeal`, `getListingIdsBySeller`, `getDealIdsByBuyer/Seller` | 누구나 | 읽기 (view) |

#### 상태 전이

```
판매글: Active ──buy──▶ Reserved      (Active일 때만 updateListing 가능) ──release/claim/중재(판매자)──▶ Sold
          │                    └──refund/중재(구매자)────────────▶ Cancelled
          └──cancelListing──────────────────────────────────────▶ Cancelled

거래:   Funded ──release / claimAfterDeadline──▶ Released
          ├────refund─────────────────────────▶ Refunded
          └────openDispute──▶ Disputed ──resolveDispute──▶ Released 또는 Refunded
```

#### 규칙과 custom error

`ZeroPrice`, `EmptyTitle`, `TooLong(field)`, `ListingNotFound`, `ListingNotActive`, `SellerCannotBuy`, `WrongPayment(expected, sent)`, `NotSeller`, `NotBuyer`, `NotParty`, `NotOwner`, `NotArbiter`, `DealNotFound`, `DealNotFunded`, `DealNotDisputed`, `DeadlineNotPassed`, `TransferFailed(to, amount)`. 화면은 이 이름을 한국어로 바꿔 보여 줍니다.

#### 이벤트

`ListingCreated`, `ListingUpdated`, `ListingCancelled`, `DealCreated`, `DealReleased(afterDeadline)`, `DealRefunded`, `DisputeOpened`, `DisputeResolved`, `ConfirmPeriodChanged`, `ArbiterChanged`. 거래 번호(`id`)가 indexed라 거래 내역 화면이 "이 거래의 로그만" 골라 읽습니다.

#### 보안

- **CEI 순서 + `nonReentrant`**: 상태를 먼저 바꾸고 마지막에 송금합니다. 받는 쪽이 다시 호출해도 "이미 끝난 거래"로 막힙니다.
- **송금은 `call{value}`**, 실패하면 `TransferFailed`로 전체를 되돌립니다(돈은 그대로 보관).
- **돈이 갇히지 않게**: 마루에서는 받는 주소가 PCL 규칙(차단 목록, 실명 미확인 한도)에 걸려 송금이 계속 실패할 수 있습니다. 그때 구매자·판매자가 분쟁을 열면 중재자가 반대쪽으로 보낼 수 있습니다.
- **관리자와 중재자 분리**: 관리자는 설정만, 중재자는 분쟁 거래만. 누구도 진행 중인 거래의 돈을 마음대로 꺼낼 수 없습니다.
- **프록시**: 로직 컨트랙트는 생성자에서 `_disableInitializers()`로 잠그고, 프록시를 만들 때 `initialize`를 한 번만 실행합니다. 저장 변수 뒤에 `__gap`을 둬 업그레이드 시 저장 위치가 밀리지 않게 합니다. OpenZeppelin v5의 `ReentrancyGuard`는 이름 붙은 저장 슬롯을 쓰고 "ENTERED(2)인지"만 검사해서 프록시 뒤에서도 그대로 동작합니다.

#### 배포와 업그레이드 ([DeployMarket.s.sol](../contracts/script/DeployMarket.s.sol), [UpgradeMarket.s.sol](../contracts/script/UpgradeMarket.s.sol))

`Market`(로직) → `TransparentUpgradeableProxy`(데이터 보관, 코드는 로직에 위임). 화면은 항상 **프록시 주소**를 씁니다. 4단계에서 마루의 `deployPclProxy`로 바꾸면 PCL 컨트랙트 정책(예: 실명 확인 필수)을 붙일 수 있습니다. 환경 변수 `ARBITER`(기본 배포자), `CONFIRM_PERIOD`(기본 Anvil 1일, 공개 테스트넷 10분)로 설정합니다.

프록시 덕분에 **이미 배포한 컨트랙트에 기능을 더할 수 있습니다.** `updateListing`을 추가할 때 새로 배포하지 않고, 업그레이드 스크립트가 새 로직을 배포한 뒤 `ProxyAdmin.upgradeAndCall`로 프록시가 가리키는 로직 주소만 바꿨습니다. 판매글·거래·보관 중인 돈은 프록시에 있으므로 그대로 남습니다. 업그레이드 권한은 배포 지갑(ProxyAdmin의 주인)에만 있고, 새 버전에서 저장 변수의 순서를 바꾸면 데이터가 깨지므로 변수는 맨 뒤(`__gap` 자리)에만 추가합니다.

### 마루 실명 확인: PCL 컨트랙트 정책 + EAS

마루에서는 Market을 PCL 프록시(`IPcl.deployPclProxy`)로 배포하고, 컨트랙트 정책에 `EAS_POLICY(easContract, indexContract, schemaUid)`를 `createListing`·`buy` 선택자에 붙입니다([script/maroo/](../contracts/script/maroo)). 프록시가 호출 전후로 PCL의 `preCall`/`postCall`을 불러, 호출한 지갑(principal)에 그 스키마의 유효한 증명이 Indexer에 있는지 체인이 검사합니다. 없으면 `EasNoAttestationReceived`로 되돌려집니다. Market 코드는 바꾸지 않았습니다.

- 정책은 PCL 컨트랙트 관리자(= 프록시 배포 지갑)만 바꿀 수 있고, `set-kyc-schema.sh`로 테스트 스키마 ↔ 공식 KYC 스키마를 바꿉니다.
- 화면은 [`useKycStatus`](../web/src/shared/hooks/useKycStatus.ts)로 같은 검사(Indexer → EAS의 취소·만료 확인)를 미리 해서 배지와 안내를 보여 주고, 시뮬레이션 오류를 해석하려고 PCL 오류 ABI를 합칩니다([`marooAbi.ts`](../web/src/shared/lib/marooAbi.ts)).
- Anvil에는 PCL이 없어서 실명 확인 없이 동작합니다.

### v1 기록: Escrow + MockUSD

[Escrow.sol](../contracts/src/Escrow.sol)과 [MockUSD.sol](../contracts/src/MockUSD.sol)은 처음 만든 버전입니다. 구매자가 판매자 주소·금액·마감을 입력하고, ERC-20을 맡기기 위해 **approve(트랜잭션 2번)** 또는 **permit 서명(EIP-2612, 트랜잭션 1번)**을 썼습니다. Sepolia와 마루에 배포한 기록은 [`deployments/v1/`](../contracts/deployments/v1)에 있고, 테스트 41개는 그대로 통과합니다. 지금 웹 화면은 v2만 씁니다.

### 읽기 vs 쓰기

| | 읽기 (view) | 쓰기 (트랜잭션) |
|---|---|---|
| 예 | `getListing`, `getDeal`, 잔고 | `createListing`, `buy`, `release` |
| 가스 | 없음 | 있음 (마루는 tOKRW) |
| 서명 | 없음 | MetaMask 확인 창 |
| 블록·nonce | 그대로 | 늘어남 |

## 4. 웹 화면

### 컨트랙트 연결

[`web/scripts/sync-contracts.mjs`](../web/scripts/sync-contracts.mjs)(`npm run sync`)가 Foundry 컴파일 결과의 Market ABI와 `deployments/<chainId>.json`(31337=Anvil, 450815=마루)의 프록시 주소·배포 블록을 [`web/src/contracts/generated.ts`](../web/src/contracts/generated.ts)로 복사합니다. ABI를 `as const`로 저장해서 wagmi/viem이 함수 이름·인자 타입을 추론하고, 오타를 코드 작성 단계에서 잡아 줍니다.

[`wagmi.ts`](../web/src/config/wagmi.ts) 설정:
- 체인: 하나만. [`network.ts`](../web/src/config/network.ts)가 Vite mode로 고름 — `npm run dev` → `anvil`(31337), `npm run dev:maroo` → 마루(450815), `npm run dev:sepolia` → `sepolia`(11155111, v2 미배포)
- 지갑: `injected({ target: 'metaMask' })`만, `multiInjectedProviderDiscovery: false`
- 읽기 통로: Anvil `http://127.0.0.1:8545`(1초 주기) / Sepolia 공개 RPC(4초 주기, `VITE_SEPOLIA_RPC_URL`로 교체 가능)
- 화면 코드는 `anvil`·`31337`을 직접 쓰지 않고 `network.ts`의 `TARGET_CHAIN`, `IS_LOCAL`, 주소 상수만 씀. Sepolia에서는 tx 해시가 Etherscan 링크가 되고, Anvil 전용 nonce 안내는 나오지 않음. 자세한 배포 방법은 [SEPOLIA.md](SEPOLIA.md)

### 쓰기 흐름 — [`useTx`](../web/src/shared/hooks/useTx.ts)

모든 쓰기 버튼이 같은 훅을 씁니다.

```
⓪ MetaMask 네트워크가 대상 체인이 아니면 → 전환 요청
① simulateContract  [읽기]  실패할 tx면 여기서 걸러짐 → 서명 창 안 뜸, 가스 0
② MetaMask 서명 창  → 사용자가 확인 (거절하면 "서명을 거절했어요")
③ 서명된 tx 전송     → 해시 = 접수번호
④ waitForTransactionReceipt  블록에 담길 때까지 대기 (15초 넘으면 nonce 꼬임 안내)
⑤ 성공 → 영수증의 gasUsed × effectiveGasPrice로 수수료 표시, 읽기 값 새로고침
```

- 시뮬레이션에 `account`를 꼭 넘겨야 `msg.sender`가 "나"로 계산됩니다.
- 물건값을 보내는 `buy`는 `value`(= 판매 가격)를 함께 넘깁니다. 시뮬레이션도 같은 금액으로 해서, 가격이 바뀌었으면 서명 전에 `WrongPayment`로 걸러집니다.
- [`errors.ts`](../web/src/shared/lib/errors.ts)가 custom error 이름, 서명 거절(4001), 권한 없음(4100), 네트워크 불일치, 가스 부족, nonce 문제, 마루 PCL 오류(실명 증명 없음·한도 초과)를 한국어로 바꿉니다.

### 체인 시각 — [`useChainNow`](../web/src/shared/hooks/useChainNow.ts)

컨트랙트는 마감을 `block.timestamp`로 판정합니다. Anvil에서 `evm_increaseTime`으로 시간을 앞당기면 체인이 실제 시계보다 앞서므로, 화면은 **`max(마지막 블록 시각, 내 시계)`** 를 기준으로 확정 기한이 지났는지를 계산합니다.

### 목록과 새로고침

- 판매글 피드: `nextListingId`로 개수를 알고 1번부터 `getListing`을 multicall로 한꺼번에 읽습니다. 글이 많아지면 서버 인덱서가 대신합니다.
- 제목 검색: 블록체인에는 검색 기능이 없어서, 읽어 온 판매글을 브라우저에서 거릅니다([`searchByTitle`](../web/src/features/listings/searchByTitle.ts)). 띄어쓰기로 나눈 단어가 제목에 모두 들어 있으면 보여 줍니다. 설명은 검색하지 않습니다.
- 내 거래: `getDealIdsByBuyer/Seller` → `getDeal` → `getListing`(물건 제목·사진) 순서로 읽습니다.
- 새 블록이 생길 때마다(`useBlockNumber({ watch: true })`) 잔고·목록·거래 내역을 다시 읽습니다. 다른 계정에서 보낸 트랜잭션 결과도 자동으로 반영됩니다.
- 화면은 주소의 `#` 뒤로 바뀝니다(`#/`, `#/sell`, `#/my`, `#/wallet`, `#/listing/5`, `#/listing/5/edit`, `#/deal/3`). 새로고침·뒤로 가기가 그대로 되고, 상세 화면에서 MetaMask 계정을 바꾸면 역할과 버튼이 새 계정 기준으로 다시 계산됩니다.

### 거래 내역 — [`DealTimeline`](../web/src/features/deal-detail/DealTimeline.tsx)

`getContractEvents`로 이 거래(`args: { id }`)의 `DealCreated`/`DealReleased`/`DealRefunded`/`DisputeOpened`/`DisputeResolved` 로그를 컨트랙트 배포 블록(`startBlock`)부터 찾고, 각 로그의 블록(시각)과 영수증(서명자, 가스, 가스 가격)을 함께 읽어 시간순으로 표시합니다. 실제 서비스는 The Graph 같은 인덱서를 씁니다.

### 역할별 버튼

| 화면 | 누가 | 상태 | 보이는 버튼 |
|---|---|---|---|
| 판매글 | 판매자 | 판매중 | 구매 요청 목록(이 분께 판매), 수정, 판매 취소 |
| 판매글 | 판매자 | 예약중 | 결제 기한 카운트다운, 예약 취소, 판매 취소 (수정 불가) |
| 판매글 | 다른 사람 | 판매중 | 구매 요청하기 / 요청 취소 |
| 판매글 | 예약된 구매자 | 예약중 | 결제하기 (기한 안에만), 취소 |
| 판매글 | 다른 요청자 | 예약중 | 다른 분과 예약중 (요청 취소) |
| 판매글 | 누구든 | 거래중·거래완료 | 연결된 거래 보기 |
| 거래 | 구매자 | 보관 중 | 구매확정, 분쟁 신청 |
| 거래 | 판매자 | 보관 중 | 거래 취소, 기한 지나 받아 가기(기한 전 비활성), 분쟁 신청 |
| 거래 | 중재자 | 분쟁 중 | 구매자에게 환불 / 판매자에게 지급 |
| 거래 | 누구든 | 끝남 | 결과만 표시 |

**구매 요청 → 수락(예약) → 결제.** `requestPurchase`(돈 없음) → 판매자 `acceptRequest(id, buyer)`가 `payBy = 지금 + payWindow(기본 30분)`로 예약 → 그 구매자만 기한 안에 `buy` 가능(`NotReservedBuyer`/`ReservationExpired`). 기한이 지나면 별도 트랜잭션 없이 체인이 "예약 없음"으로 판정하고, 판매자는 다른 요청자를 고를 수 있습니다. 예약 중엔 `updateListing`이 막혀(`ReservationActive`) 결제 직전 가격을 바꿀 수 없습니다. 마루에서는 `requestPurchase`에도 KYC 정책(EAS_POLICY)이 붙습니다. 화면의 "예약중"은 이 예약이고, 컨트랙트 상태 `Reserved`(결제 완료, 거래 진행 중)는 "거래중"으로 보입니다.

버튼 숨기기는 **편의일 뿐 보안이 아닙니다.** 화면을 거치지 않고 `cast`로 직접 호출해도 컨트랙트가 `NotBuyer`/`NotSeller`/`NotArbiter`로 막습니다.

### 개발 보조 스크립트

| 명령 (web/) | 하는 일 |
|---|---|
| `npm run sync` | ABI·주소를 웹으로 복사 |
| `npm run fix-nonce` | 대기열에 걸린 tx를 찾아 `anvil_setNonce`로 체인 nonce를 MetaMask에 맞추고 재전송 |
| `npm run nonce-watch` | 위 작업을 2초마다 자동 실행 |

`anvil_setNonce`는 로컬 개발 노드에만 있는 기능이며, 실제 이더리움에서는 nonce를 바꿀 수 없습니다.

배포 스크립트([DeployMarket.s.sol](../contracts/script/DeployMarket.s.sol))는 `--private-key`나 `--account` 없이 실행하면 안내 후 중단하고, `--broadcast`로 실제 배포했을 때만 주소 파일을 씁니다.

---

## 4-1. 서버 (채팅) — [server/](../server)

Node.js + TypeScript([Fastify](https://fastify.dev)) + MySQL. **서버는 돈과 키를 갖지 않습니다.** 돈·거래 상태는 체인이 진실이고, 서버는 체인에 올리기 곤란한 것(로그인 세션, 채팅)만 맡습니다.

| 파일 | 하는 일 |
|---|---|
| [routes/auth.ts](../server/src/routes/auth.ts) | 지갑 서명 로그인(SIWE, EIP-4361): nonce 발급 → 서명 검증(viem `verifySiweMessage`) → httpOnly 세션 쿠키 |
| [routes/chat.ts](../server/src/routes/chat.ts) | 채팅방 열기(판매자 주소는 **체인의 판매글에서** 읽음), 목록, 메시지 조회·전송 |
| [realtime.ts](../server/src/realtime.ts) | WebSocket `/ws`: 방 구독 → 새 메시지를 바로 전달 |
| [lib/session.ts](../server/src/lib/session.ts) | 세션 토큰은 쿠키에만, DB에는 SHA-256 해시만 저장 |
| [indexer.ts](../server/src/indexer.ts) | 인덱서: Market 이벤트를 5,000블록씩 읽어, 바뀐 판매글·거래의 **현재 상태를 체인에서 다시 읽어** MySQL에 저장. 체인이 처음부터 다시 시작되면(Anvil 재시작) 사본을 지우고 다시 읽음 |
| [routes/listings.ts](../server/src/routes/listings.ts) | `GET /listings?q=&status=active&before=` 피드·제목 검색(단어 AND, `%`·`_`는 글자 그대로), `GET /users/:address/stats` 판매·구매 완료 횟수 |
| [routes/uploads.ts](../server/src/routes/uploads.ts) | 사진 업로드(로그인 필요, 5MB, JPEG·PNG·WebP·GIF를 **파일 앞부분 바이트로** 확인), 파일 이름 = SHA-256 |
| [db/schema.sql](../server/db/schema.sql) | `auth_nonces`, `sessions`, `chat_rooms`, `messages`, `indexer_state`, `listings`, `deals`, `uploads` |

배포: 설정은 모두 환경 변수로 받습니다(`DATABASE_URL`, `MARKET_ADDRESS`, `HOST`, `UPLOAD_DIR` 등, [.env.example](../server/.env.example)). 서버가 켜질 때 테이블을 자동으로 만들고, 로그인 토큰은 쿠키(같은 사이트)와 `Authorization: Bearer`(다른 사이트, 배포) 둘 다 받습니다. 단계별 방법은 [MAROO.md 6절](MAROO.md).

보안 포인트
- **nonce는 한 번만**: 검증할 때 DB에서 지우는 데 성공한 요청만 통과(같은 서명 재사용 차단), 10분 지나면 만료
- **도메인·체인 확인**: 다른 사이트에서 받은 서명이나 다른 체인용 서명은 거부
- **방 권한**: 구매 희망자와 판매자만 읽고 쓸 수 있음(그 외 404). 판매자가 자기 글에 방을 여는 것도 막음
- **MySQL 전용 계정**: 앱 DB에만 필요한 권한, 비밀번호는 `server/.env`(git 제외)

화면의 홈 피드는 서버가 켜져 있고 **같은 체인·같은 Market을 보는지**(`/health`) 확인한 뒤 서버에서 읽고, 아니면 체인을 직접 읽습니다(`⚡ 서버 인덱서` / `⛓ 체인 직접 조회` 표시). 서버는 빠르게 보여 주는 사본이고, 판매글 상세·결제는 항상 체인에서 다시 읽습니다.

화면 쪽은 [features/auth/](../web/src/features/auth)(`useServerSession`, `LoginGate`)와 [features/chat/](../web/src/features/chat)(목록·방·말풍선·입력, WebSocket 수신)입니다. 서버 테스트는 `npm run test:e2e`([test/e2e-anvil.ts](../server/test/e2e-anvil.ts)): 로그인·잘못된 도메인·nonce 재사용·방 권한·실시간 수신·인덱서 피드·거래 횟수·사진 업로드(통과/위장 파일 거부/비로그인 거부)·로그아웃.

## 5. 테스트

`cd contracts && forge test` — 81개 (Market 40 + v1 41).

| 파일 | 검사 내용 |
|---|---|
| [Market.t.sol](../contracts/test/Market.t.sol) | 프록시 뒤에서 실행. 초기화(두 번·로직 직접 호출 차단), 판매글 규칙(가격 0·빈 제목·글자 수), 판매글 수정(권한·판매중만·입력 규칙·수정 후 옛 가격 결제 실패), 판매 취소 권한·상태, 결제(정확한 금액만, 본인 구매 금지, 예약중 재구매 금지), 결말 3가지, 기한 경계값, 재처리 금지, 분쟁·중재 권한, **송금 실패 시 분쟁으로 회수**, **재진입 공격 차단**, 관리자 설정, **업그레이드 후 데이터 유지**·권한 없는 업그레이드 차단 |
| [MockUSD.t.sol](../contracts/test/MockUSD.t.sol) | 이름·심볼·소수점, faucet 지급·이벤트·반복 호출, permit 도메인 |
| [Escrow.t.sol](../contracts/test/Escrow.t.sol) | 정상 흐름(생성, 결말 3가지, 마감 후 구매확정, 여러 거래 독립), 입력 규칙 위반, 권한 위반, 시간 경계값, 끝난 거래 재처리, 없는 거래, **퍼즈**(무작위 금액 256회 — 돈이 새거나 생기지 않음), **재진입 공격**(악성 토큰이 이중 지급 시도 → `nonReentrant`가 차단) |
| [EscrowPermit.t.sol](../contracts/test/EscrowPermit.t.sol) | permit 정상, front-running 생존, 다른 키로 서명, 남의 서명 제출, 만료, 금액 불일치, 재사용, permit은 맞지만 규칙 위반, 가스 비교 |

테스트에서 쓴 Foundry 치트코드: `vm.prank`(특정 주소가 보낸 것으로), `vm.warp`(블록 시각 이동), `vm.expectRevert`/`vm.expectEmit`, `vm.sign`(개인키로 서명), `bound`(퍼즈 입력 범위).

---

## 6. 강의와의 연결

| 강의 | 이 프로젝트에서 |
|---|---|
| 01 Blockchain Overview | 블록체인 = 누구나 읽을 수 있는 공유 원장. 은행 원장 DB 대신 Anvil 노드가 장부를 보관 |
| 02 Cryptography | MetaMask가 개인키로 서명 → 서명에서 복원한 주소가 `msg.sender`. permit은 트랜잭션이 아닌 "메시지" 서명(EIP-712)을 컨트랙트가 `ecrecover`로 직접 검증. 서명은 해시에 대한 것이라 금액을 1만 바꿔도 무효. 화면은 키를 볼 수 없음. Foundry 설치 시 바이너리 해시·서명 검증 |
| 04 Bitcoin Transactions (UTXO) | 비트코인은 UTXO 조각을 모아 잔고 계산, ERC-20은 `주소 → 숫자` 표를 직접 수정(계정 모델) |
| 07 Bitcoin Consensus / 12 Ethereum Consensus | Anvil은 노드가 하나뿐이라 합의 없이 tx마다 즉시 블록 생성, 시간도 조작 가능. 실제 이더리움은 12초 슬롯·검증자 투표로 확정되어 `block.timestamp`를 며칠씩 당길 수 없음 |
| 09 Ethereum Introduction (EVM) | Solidity → EVM 바이트코드 컴파일. EVM에는 소수가 없어 `decimals`(6) 약속으로 금액 표시 (1 mUSD = 1,000,000) |
| 10 Accounts, Transactions, Blocks | EOA(구매자·판매자) vs 컨트랙트 계정(MockUSD·Escrow). 읽기는 tx가 아니라 블록·nonce 변화 없음. approve + createDeal = 서로 다른 컨트랙트에 보내는 2개의 tx. 실패하면 전체 revert(원자성)되지만 가스는 소모. 수수료 = gasUsed × effectiveGasPrice (EIP-1559 base fee가 한산한 블록에서 내려감), storage를 처음 채우는 첫 거래가 가장 비쌈. 이벤트 로그는 영수증에 남아 과거 기록 조회에 쓰임. nonce는 순서대로만 처리되어 Anvil 재시작 시 MetaMask와 어긋남. 배포도 트랜잭션, 배포 주소는 배포자 주소 + nonce로 결정 |
| 11 Smart Contracts & DApps | 중개 회사 대신 코드가 돈을 보관. 버튼 숨기기는 편의일 뿐, 권한 검사는 컨트랙트가 담당. 블록체인에는 타이머가 없어 "자동 지급"도 누군가 tx를 보내야 실행됨. 블록체인은 조건 검색을 못 해서 주소별 목록·indexed 이벤트로 해결 |
| 13 Blockchain Applications | 실제 USDC도 같은 ERC-20 + permit 구조(발행 권한만 Circle에 제한, v1). v2는 판매글·분쟁 중재·업그레이드 가능 구조를 더한 실서비스형 에스크로이고, 마루에서는 체인 기본 코인인 원화 OKRW로 결제 |
