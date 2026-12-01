# 실행 방법

> 로컬 Anvil에서 실행하는 방법입니다. 공개 테스트넷은 [SEPOLIA.md](SEPOLIA.md), [MAROO.md](MAROO.md)를 보세요.

이 디앱을 내 컴퓨터에서 띄우고 MetaMask로 시연하는 방법입니다.
소개는 [README.md](../README.md), 구조와 로직은 [TECHNICAL.md](TECHNICAL.md)를 보세요.

- [1. 처음 한 번: 설치](#1-처음-한-번-설치)
- [2. 매번: 띄우기 (터미널 3개)](#2-매번-띄우기-터미널-3개)
- [3. 처음 한 번: MetaMask 설정](#3-처음-한-번-metamask-설정)
- [4. 시연 순서](#4-시연-순서)
- [5. cast로 직접 해 보기](#5-cast로-직접-해-보기)
- [6. 자주 막히는 문제](#6-자주-막히는-문제)

> ⚠️ **Anvil 테스트 계정의 개인키는 전 세계에 공개된 키입니다.** 로컬에서만 쓰세요. 메인넷에서 이 주소로 보낸 돈은 즉시 도난당합니다.
> 반대로 **실제 자산이 든 지갑은 개발에 쓰지 마세요.** 크롬 개발용 프로필에 MetaMask를 새로 설치하는 것을 권장합니다.

---

## 1. 처음 한 번: 설치

필요한 것: macOS 기준 Node.js, git, Chrome + MetaMask 확장 프로그램

```bash
# Foundry 설치
curl -L https://foundry.paradigm.xyz | bash
echo 'export PATH="$PATH:$HOME/.foundry/bin"' >> ~/.zshrc   # 최신 설치기는 PATH를 자동 등록하지 않음
source ~/.zshrc
foundryup
forge --version   # 버전이 나오면 성공

# 저장소 받기 (OpenZeppelin, forge-std는 git submodule이라 --recurse-submodules 필요)
git clone --recurse-submodules https://github.com/CSH0805/Hashed_study_escrow-DApp.git
cd Hashed_study_escrow-DApp
# 이미 받았는데 contracts/lib 가 비어 있다면: git submodule update --init --recursive

# 웹 패키지 설치
cd web && npm install && cd ..

# (선택) 컨트랙트 테스트 — 81개 통과하면 정상
cd contracts && forge test && cd ..
```

---

## 2. 매번: 띄우기 (터미널 3개)

VS Code나 터미널을 껐다 켰다면 매번 이 순서로 띄웁니다.

**터미널 ① — 로컬 블록체인.** 시연 내내 켜 두세요. 끄면 체인이 통째로 사라집니다.
```bash
anvil
```

**터미널 ② — 배포 후 화면 실행**
```bash
cd contracts
forge script script/DeployMarket.s.sol --rpc-url anvil --broadcast \
  --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80

cd ../web
npm run dev
```
- `ONCHAIN EXECUTION COMPLETE & SUCCESSFUL`과 아래 주소가 나오면 배포 성공입니다.

  | 컨트랙트 | 주소 |
  |---|---|
  | Market (프록시, 화면이 쓰는 주소) | `0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512` |
  | Market 로직 | `0x5FbDB2315678afecb367f032d93F642f64180aa3` |

  배포한 Anvil 0번 계정(`0xf39F…2266`)이 관리자이자 **중재자**입니다. 구매확정 기한은 1일입니다.

- 배포는 **Anvil을 켤 때마다 한 번만** 합니다. 같은 Anvil에 여러 번 배포하면 주소가 바뀌는데, 그때는 `npm run sync`로 화면 주소를 맞춰 주세요.
- `npm run dev`는 반드시 **`web/` 폴더에서** 실행합니다.
- 브라우저에서 http://localhost:5173 을 엽니다.

**터미널 ③ — nonce 자동 해결 (권장)**
```bash
cd web
npm run nonce-watch
```
Anvil을 다시 켜면 MetaMask가 예전 nonce로 트랜잭션을 보내서 "블록에 담기기를 기다리는 중…"에서 멈출 수 있습니다. 이 터미널을 켜 두면 몇 초 안에 자동으로 풀어 줍니다.

**터미널 ④ — 채팅 서버 (채팅을 쓸 때만)**

채팅과 지갑 서명 로그인은 Node.js 서버 + MySQL이 맡습니다. 돈과 거래는 서버 없이도 동작합니다.

처음 한 번:
```bash
brew install mysql && brew services start mysql      # MySQL 설치·자동 실행 (Homebrew 필요)
cd server && npm install
cp .env.example .env                                  # DB 비밀번호 등을 채움 (git에 안 올라감)
# MySQL에 DB와 계정 만들기 (비밀번호는 .env의 DB_PASSWORD와 같게)
mysql -u root -e "CREATE DATABASE maroo_danggeun; CREATE USER 'maroo_app'@'localhost' IDENTIFIED BY '비밀번호'; GRANT SELECT,INSERT,UPDATE,DELETE,CREATE,INDEX,ALTER,REFERENCES ON maroo_danggeun.* TO 'maroo_app'@'localhost';"
npm run db:init                                       # 테이블 만들기
```

매번:
```bash
cd server
CHAIN=anvil npm run dev      # Anvil 화면과 함께 쓸 때 (마루 화면과 쓸 때는 그냥 npm run dev)
```
`🥕 마루 당근 서버: http://localhost:8787`이 나오면 됩니다. 화면은 반드시 `http://localhost:5173`으로 여세요(서버가 이 주소의 로그인만 받습니다).

**요약**
```
터미널 ① anvil
터미널 ② cd contracts → forge script script/DeployMarket.s.sol …(배포 한 번) → cd ../web → npm run dev
터미널 ③ cd web → npm run nonce-watch
터미널 ④ (채팅) cd server → CHAIN=anvil npm run dev
```

---

## 3. 처음 한 번: MetaMask 설정

**① Anvil 네트워크 추가**
1. MetaMask ☰ → 설정 → 네트워크 → **사용자 지정 네트워크 추가**
2. 이름 `Anvil` / RPC URL `http://127.0.0.1:8545` / 체인 ID `31337` / 통화 기호 `ETH` / 블록 탐색기 URL은 비움
- "GoChain Testnet" 이름·심볼 불일치 경고는 무시해도 됩니다. 공개 체인 목록에 31337이 그 이름으로 등록돼 있을 뿐입니다.
- "이 체인 ID는 현재 Anvil 네트워크에서 사용됩니다"가 뜨면 이미 추가된 것이니 닫으세요.
- 화면에서 지갑을 연결한 뒤 노란 **"Anvil로 전환"** 버튼을 눌러도 추가할 수 있습니다.

**② 테스트 계정 두 개 가져오기**

계정 이름 클릭 → **계정 또는 하드웨어 지갑 추가** → **개인 키 가져오기**

| 역할 | 주소 | 개인키 |
|---|---|---|
| 구매자 (Anvil #1) | `0x70997970C51812dc3A010C7d01b50e0d17dc79C8` | `0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d` |
| 판매자 (Anvil #2) | `0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC` | `0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a` |

계정 이름을 "구매자", "판매자"로 바꿔 두면 헷갈리지 않습니다. MetaMask가 처음 만든 `Account 1`은 Anvil에 ETH가 없어서 쓰지 않습니다.

**③ 사이트 연결**
1. 화면에서 **지갑 연결** → 구매자·판매자 **두 계정 모두 체크** → 연결
2. 나중에 바꾸려면 MetaMask 아래쪽 `localhost:5173` 줄의 ⚙ → **연결된 계정 관리**에서 체크 후 저장

**④ (선택) 중재자 계정도 가져오기**

분쟁 시연을 하려면 Anvil 0번 계정(`0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266`, 개인키는 위 배포 명령의 `0xac09…ff80`)도 가져와 "중재자"로 이름을 바꿔 두세요.

---

## 4. 시연 순서

역할을 바꿀 때는 **MetaMask 위쪽에서 계정을 선택**하고, 버튼을 누르기 전에 **화면 오른쪽 위 주소**로 지금 누구인지 확인하세요. 최신 MetaMask는 "지갑에서 보고 있는 계정"과 "사이트가 쓰는 계정"을 따로 관리하므로, 화면 주소가 기준입니다.

| 단계 | 누가 | 할 일 | 확인 |
|---|---|---|---|
| 판매글 올리기 | 판매자 | **판매하기** 탭 → 제목 `기계식 키보드`, 가격 `3`, 설명 → **판매글 올리기** | 판매글 화면으로 이동, 홈 피드에 보임 |
| 구매 요청 | 구매자 | **홈**에서 그 글 선택 → **구매 요청하기** (돈은 안 나감) | 버튼이 "요청 취소"로, **내 거래 → 구매 요청** 탭에 보임 |
| 판매자 수락 | 판매자 | 그 글을 열면 "구매 요청 N명" 목록 → **이 분께 판매** | "예약중" 배지, 결제 기한 30분 카운트다운 |
| 결제 | 구매자 | 그 글에서 **결제하기** (MetaMask에 3 ETH 보내는 확인 창) | 거래 화면으로 이동, "보관 중", 판매글은 "거래중" |
| 결말 ① 구매확정 | 구매자 | 거래 화면에서 **구매확정** | 판매자 잔고 +3 ETH, "지급완료", 판매글 "거래완료" |
| 결말 ② 거래 취소 | 판매자 | 새 글로 결제까지 한 뒤 (판매자) **거래 취소** | 구매자 잔고 복구, "환불완료" |
| 결말 ③ 기한 후 받아 가기 | 판매자 | 결제 후 (판매자) 버튼이 꺼져 있는 것 확인 → 아래 명령으로 시간 앞당기기 → **기한 지나 받아 가기** | 판매자 잔고 증가 |
| 결말 ④ 분쟁 | 구매자 → 중재자 | 결제 후 (구매자) **분쟁 신청** → (중재자) **구매자에게 환불** 또는 **판매자에게 지급** | 거래 내역에 "분쟁 신청", "중재자 결정" |

**결말 ③의 시간 앞당기기** (새 터미널에서)
```bash
cast rpc evm_increaseTime 90000 && cast rpc evm_mine   # 체인 시간 +25시간, 새 블록 생성
```
화면 위쪽 "블록 시각"이 하루 뒤로 바뀌면 버튼이 켜집니다.

**더 해 볼 것**
- MetaMask 창에서 **거부**를 눌러 보기 → "서명을 거절했어요"
- 판매자 계정으로 자기 글의 구매 버튼 찾아보기 → 대신 "판매 취소"만 보임 (`cast`로 직접 사도 `SellerCannotBuy`)
- 판매글을 올린 뒤 **내 거래 → 내 판매글**에서 상태 확인
- (판매자) 판매글 화면에서 **수정** → 가격을 바꾸고 저장. 결제된 글은 수정 버튼이 사라짐
- **홈 검색창**에 제목 일부를 입력 (예: `키보드`, 여러 단어면 모두 들어간 글만)
- 거래 상세 아래 **거래 내역**에서 단계별 가스비 비교
- (서버 켠 상태) 홈 위쪽이 **⚡ 서버 인덱서**로 바뀌고, 판매하기에서 **📷 사진 올리기**, 판매글 판매자 아래에 **판매 완료 N회**가 보임
- (서버 켠 상태) 구매자로 판매글에서 **💬 판매자와 채팅하기** → MetaMask "서명 요청"(가스 없음) → 메시지 보내기 → 판매자 계정으로 바꿔 **채팅** 탭에서 확인

---

## 5. cast로 직접 해 보기

화면 없이 터미널에서 컨트랙트를 읽고 써 봅니다.

```bash
export ETH_RPC_URL=http://127.0.0.1:8545
M=0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512      # Market (프록시)
SELLER_KEY=0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a   # 판매자 (Anvil #2)
BUYER_KEY=0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d    # 구매자 (Anvil #1)

cast send $M "createListing(string,string,string,uint256)" "책상" "" "" 1ether --private-key $SELLER_KEY   # 쓰기: 판매글
cast call $M "nextListingId()(uint256)"                                  # 읽기: 다음 글 번호
cast send $M "buy(uint256)" 1 --value 1ether --private-key $BUYER_KEY    # 쓰기: 정확히 가격만큼 보내야 성공
cast send $M "buy(uint256)" 1 --value 1ether --private-key $BUYER_KEY    # 다시 사면 ListingNotActive로 실패
cast balance $M --ether                                                   # 컨트랙트가 1 ETH 보관 중
```

---

## 6. 자주 막히는 문제

| 증상 | 원인 / 해결 |
|---|---|
| `forge: command not found` | PATH 미등록. `~/.zshrc`에 `export PATH="$PATH:$HOME/.foundry/bin"` 추가 후 터미널 재시작 |
| `npm run dev`에서 `Could not read package.json` | `contracts/` 폴더에서 실행함. `cd ../web` 후 실행 |
| "블록에 담기기를 기다리는 중"에서 멈춤, 15초 후 빨간 오류, `nonce too high` | Anvil을 재시작하면 체인 nonce는 0으로 돌아가는데 MetaMask는 예전 nonce로 보냄 → 터미널 ③에서 **`npm run nonce-watch`**(또는 한 번만 `npm run fix-nonce`). MetaMask 쪽에서 고치려면 설정에서 "논스"를 검색해 **활동 및 논스 데이터 지우기**(최신 버전은 "고급" 메뉴가 없음) |
| 판매글이 안 보이거나 "불러오는 중"에서 멈춤 | 화면이 보는 주소에 컨트랙트가 없음. 배포를 안 했거나, Anvil을 재시작한 뒤 배포를 다시 안 함. 여러 번 배포해 주소가 바뀌었다면 `npm run sync` |
| "The requested method and/or account has not been authorized" | 사이트에 계정·네트워크 권한이 없음 → `localhost:5173` 연결 설정에서 계정 체크, 네트워크를 Anvil로 |
| 화면 주소와 MetaMask 위쪽 계정이 다름 | 화면 주소가 기준. MetaMask 아래쪽에 "연결되지 않음"이 보이면 "연결" 클릭 |
| 가스비(ETH) 부족 | MetaMask 기본 계정(Account 1)은 Anvil에 ETH가 없음 → 가져온 Anvil 계정 사용 |
| "Anvil 노드에 연결할 수 없어요", MetaMask "Anvil에 연결할 수 없습니다" | 터미널 ①의 `anvil`이 꺼짐. 다시 켜고 배포부터 다시 |
| 결제했는데 확정 기한이 이상함 | `evm_increaseTime`으로 체인 시각이 실제 시각보다 앞서 있음. 기한은 체인 시각 + 1일 |
| "보낸 금액이 판매 가격과 달라요" | 판매글 가격이 바뀌었거나 `cast`로 다른 금액을 보냄. 화면 버튼은 항상 정확한 가격을 보냄 |
| 배포 스크립트가 "--private-key 또는 --account 를 붙여 실행하세요"로 멈춤 | 키 없이 실행함. 위 배포 명령을 그대로 복사해 실행 |
