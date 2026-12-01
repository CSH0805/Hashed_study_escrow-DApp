# 마루 테스트넷에서 실행하기

해시드 오픈 파이낸스의 **마루 테스트넷**(chainId `450815`)에 배포한 버전을 같은 웹 화면으로 사용하는 방법입니다. 공개된 [Maroo Docs](https://docs.maroo.io/)만 근거로 했습니다.

| | Sepolia | 마루 테스트넷 |
|---|---|---|
| 실행 | `npm run dev:sepolia` | `npm run dev:maroo` |
| 주소 파일 | `deployments/v1/11155111.json` | `deployments/450815.json` (v2), `deployments/v1/450815.json` (v1) |
| 가스 화폐 | SepoliaETH | **tOKRW** (테스트넷 원화, 18자리) |
| 탐색기 | sepolia.etherscan.io | [explorer-testnet.maroo.io](https://explorer-testnet.maroo.io) |
| faucet | 여러 곳 | [faucet.maroo.io](https://faucet.maroo.io) (지갑 연결 방식) |

## 배포된 주소

**v2 Market** (지금 웹이 쓰는 컨트랙트): 프록시 [`0xDb26653bd2e20C1F02b57377f89f0D184E4C9E3b`](https://explorer-testnet.maroo.io/address/0xDb26653bd2e20C1F02b57377f89f0D184E4C9E3b) · 배포 블록 `24622281`. 화면과 `cast`는 항상 이 프록시 주소를 씁니다.

**v1 기록** (구매자가 판매자·금액을 입력하던 첫 버전):

| 컨트랙트 | 주소 |
|---|---|
| MockUSD | [`0xe7E19390D9F56010B20a8A2cDb0254FdeB86e144`](https://explorer-testnet.maroo.io/address/0xe7E19390D9F56010B20a8A2cDb0254FdeB86e144) |
| Escrow | [`0xe535341775C425Bac0D400B6b2de17d64D39f65d`](https://explorer-testnet.maroo.io/address/0xe535341775C425Bac0D400B6b2de17d64D39f65d) |

배포 블록 `24619504`. Sepolia와 주소가 같은 이유는 같은 배포 지갑의 첫 배포(nonce 0, 1)라서입니다. 컨트랙트 주소는 배포자 주소와 nonce로 정해집니다.

> ⚠️ Anvil 테스트 키로 만든 계정(예: `0x7099…79C8`)은 절대 쓰지 마세요. 공개된 키라 토큰을 넣으면 봇이 가져갑니다. 실제 자산이 든 지갑도 쓰지 마세요.

## 1. MetaMask에 마루 테스트넷 추가

MetaMask → 네트워크 선택 → **네트워크 추가** → **수동으로 추가**

| 항목 | 값 |
|---|---|
| 네트워크 이름 | `Maroo Testnet` |
| 새 RPC URL | `https://rpc-testnet.maroo.io` |
| 체인 ID | `450815` |
| 통화 기호 | `tOKRW` |
| 블록 탐색기 URL | `https://explorer-testnet.maroo.io` |

## 2. tOKRW 받기

[faucet.maroo.io](https://faucet.maroo.io)는 주소를 입력하는 칸이 없고, **지갑을 연결한 계정**으로 보내 줍니다. 요청당 5,000 tOKRW, 10분에 최대 5회, 10,000 tOKRW 이상 가진 계정은 요청할 수 없습니다.

- 구매자·판매자 MetaMask 계정은 faucet에 연결해서 받습니다.
- MetaMask에 없는 배포 지갑(Foundry 키스토어)은 MetaMask 계정에서 **전송**으로 보내 줍니다.

## 3. 배포 (처음 한 번)

```bash
cd contracts
forge script script/DeployMarket.s.sol --rpc-url maroo --account dev --broadcast --with-gas-price 10000gwei
```

- `--rpc-url maroo`: `foundry.toml`의 `[rpc_endpoints]`에 등록한 `https://rpc-testnet.maroo.io`
- `--with-gas-price 10000gwei`: 가스 가격 상한. 지갑에 미리 있어야 하는 양을 줄입니다.
- v2 예상: 로직 + 프록시 + 프록시 관리자 3개, 약 428만 가스 → 가스 가격 9,000 gwei 기준 **약 39 tOKRW** (지갑에 약 56 tOKRW 필요). v1은 약 32.6 tOKRW였습니다.
- 배포 지갑이 관리자이자 **중재자**가 됩니다. 구매확정 기한은 기본 10분입니다(시연에서 기다릴 수 있게). 바꾸려면 앞에 `CONFIRM_PERIOD=초 ARBITER=주소`를 붙입니다.
- 끝나면 `deployments/450815.json`에 Market(프록시) 주소와 배포 블록이 기록됩니다.

## 3-1. 새 기능을 넣었을 때: 업그레이드

컨트랙트를 고친 뒤(예: 판매글 수정 기능 추가) 다시 배포하지 않고 **업그레이드**합니다. 주소와 기존 판매글·거래가 그대로 남습니다. 배포한 지갑만 할 수 있습니다.

```bash
cd contracts
forge script script/UpgradeMarket.s.sol --rpc-url maroo --account dev --broadcast --with-gas-price 10000gwei
```

- 비용: 새 로직 배포 약 339만 가스 → **약 31 tOKRW** (지갑에 약 45 tOKRW 필요)
- 끝나면 `deployments/450815.json`의 `MarketLogic`만 새 주소로 바뀝니다. 웹은 프록시 주소를 쓰므로 `npm run sync`만 다시 하면 됩니다(ABI에 새 함수 반영).

## 3-2. 실명 확인 강제: PCL 프록시 + EAS 정책 (4단계)

마루의 규제 레이어(PCL)에 "이 컨트랙트의 판매글 올리기·결제는 **실명 확인 증명(EAS)이 있는 지갑만**"이라는 정책을 붙입니다. 화면이 막는 게 아니라 **체인이 막습니다.**

PCL 정책은 마루의 PCL 프록시(`deployPclProxy`)로 배포한 컨트랙트에만 붙으므로, Market을 PCL 프록시로 **새로 배포**합니다(새 주소, 판매글은 처음부터). 로직은 지금 것을 그대로 씁니다. PCL·EAS는 체인 내장 기능(precompile)이라 `forge script`로는 미리 실행해 볼 수 없어서 `cast`로 만든 셸 스크립트를 씁니다.

```bash
cd contracts
bash script/maroo/deploy-pcl-market.sh                       # ① PCL 프록시 배포 ② 테스트 KYC 스키마 등록 ③ 정책 연결
bash script/maroo/attest-test-kyc.sh <구매자 주소> <판매자 주소>   # 테스트 증명 발급 (테스트 발급자 = 배포 지갑)
```

- 키스토어 비밀번호는 시작할 때 한 번만 묻습니다(끝나면 지워지는 임시 파일에 보관).
- 비용(가스 9,000 gwei 기준): PCL 프록시 약 130만 가스(≈12 tOKRW), 스키마 등록·정책 연결 각 수 tOKRW, 증명 1개당 약 4 tOKRW
- 정책이 걸리는 함수: `createListing`, `buy`. 구매확정·환불·분쟁은 이미 거래 당사자라 막지 않습니다.

**스키마 두 가지**

| | 테스트 스키마 (4단계) | 마루 공식 KYC 스키마 (**지금**, 5단계) |
|---|---|---|
| UID | `0xbb63…777a` (`bool testKycVerified, string note`) | `0x3e44…527d` (`bytes32 kakaoIdHash, uint8 version`) |
| 증명 발급 | `attest-test-kyc.sh` (배포 지갑이 테스트 발급자) | [kyc-testnet.maroo.io](https://kyc-testnet.maroo.io) 카카오 본인 확인 |
| 의미 | 흐름 확인용. **실제 실명 확인 아님** | 실제 본인 확인 |
| 바꾸기 | `bash script/maroo/set-kyc-schema.sh test` | `bash script/maroo/set-kyc-schema.sh official` |

지갑들의 상태는 키 없이 확인할 수 있습니다: `bash script/maroo/kyc-status.sh <주소…>` (테스트 증명·공식 KYC·지금 앱 정책을 한 번에 출력)

공식 스키마는 마루 전역 정책에도 쓰입니다. 이 증명이 없는 지갑은 1회 200만, 하루 1,000만 OKRW로 제한됩니다(전역 정책을 체인에서 직접 읽어 확인).

> ⚠️ 확인한 점: 공식 KYC 스키마에 **아무 지갑이나 증명을 쓸 수 있는 것처럼 보입니다**(시뮬레이션만 해 봤고 실제로 쓰지는 않았습니다). EAS_POLICY는 "누가 발급했는지"를 검사하지 않는다고 문서에 적혀 있어, 테스트넷에서는 실명 확인을 우회할 수 있을 수 있습니다. 우리는 공식 스키마에 직접 쓰지 않습니다. 마루 팀에 알릴 만한 내용입니다.

## 4. 웹 화면 연결

```bash
cd web
npm run sync        # 450815.json 주소를 화면 코드로 복사
npm run dev:maroo   # http://localhost:5173
```

PCL 배포 후에는 화면에 **본인 확인 배지**(판매자 프로필, 내 지갑)가 보이고, 실명 확인이 안 된 지갑은 판매글 올리기·결제 버튼이 꺼지며 안내가 나옵니다. 그래도 직접 호출하면 체인이 `EasNoAttestationReceived`로 막습니다.

화면에서 "지갑 연결" → 네트워크가 다르면 "마루 테스트넷로 전환"을 누릅니다. 물건값과 수수료 모두 tOKRW로 표시되고, tx 해시를 누르면 마루 탐색기로 이동합니다.

## 5. 웹을 인터넷에 배포하기 (Vercel)

웹은 빌드하면 정적 파일(`web/dist/`)이라 Vercel 같은 곳에 그대로 올릴 수 있습니다. 설정은 [web/vercel.json](../web/vercel.json)에 있습니다(`npm run build:maroo`, 결과 폴더 `dist`).

1. [vercel.com](https://vercel.com)에 GitHub 계정으로 로그인
2. **Add New → Project** → 이 저장소 **Import**
3. **Root Directory**를 `web`으로 바꾸고 **Deploy** (나머지는 vercel.json이 채움)
4. 이후 `main`에 push할 때마다 자동으로 다시 배포됩니다

배포된 사이트는 **서버 없이 체인 기능만으로** 동작합니다: 피드(체인 직접 조회)·판매·결제·수정·실명 확인. 채팅·사진 올리기·서버 인덱서는 서버를 따로 올리고 Vercel 환경 변수 `VITE_API_URL`에 서버 주소를 넣어야 켜집니다. 로컬 서버(`localhost`)에 올린 사진은 다른 사람에게 보이지 않으므로, 공개 시연에는 인터넷에 있는 이미지 주소를 쓰세요.

## 6. 서버도 인터넷에 올리기 (Railway, 선택)

배포된 웹에서 채팅·사진 올리기·서버 인덱서를 쓰려면 서버와 MySQL을 클라우드에 올립니다. Vercel은 WebSocket을 계속 열어 두는 서버를 돌릴 수 없어서 [Railway](https://railway.com)를 씁니다(서버 + MySQL + 디스크를 한 곳에서). 무료 체험 크레딧 이후에는 유료입니다.

1. railway.com → **Login with GitHub**
2. **New Project → Deploy from GitHub repo** → 이 저장소 선택
3. 만들어진 서비스 **Settings → Source → Root Directory** = `server`
4. 프로젝트 화면에서 **Create → Database → MySQL** 추가
5. 서버 서비스 **Variables**에 추가

   | 이름 | 값 |
   |---|---|
   | `DATABASE_URL` | `${{MySQL.MYSQL_URL}}` (Railway가 MySQL 주소로 바꿔 줌) |
   | `HOST` | `0.0.0.0` |
   | `CHAIN` | `maroo` |
   | `WEB_ORIGIN` | `https://hashed-study-escrow-d-app.vercel.app` |
   | `MARKET_ADDRESS` | `deployments/450815.json`의 `Market` |
   | `START_BLOCK` | `deployments/450815.json`의 `startBlock` |
   | `UPLOAD_DIR` | `/data/uploads` |

6. 서버 서비스에 **Volume** 추가, 마운트 경로 `/data` (사진이 재시작해도 남게)
7. **Settings → Networking → Generate Domain** → 받은 `https://…up.railway.app`을 변수 `PUBLIC_URL`에 넣고 다시 배포
8. `https://…up.railway.app/health`에서 `"chainId":450815`가 보이면 성공. 테이블은 서버가 켜질 때 자동으로 만듭니다
9. Vercel 프로젝트 **Settings → Environment Variables**에 `VITE_API_URL` = 서버 주소 → **Deployments → Redeploy**

배포 환경에서는 웹(vercel.app)과 서버가 다른 사이트라 로그인 쿠키 대신 **토큰을 Authorization 헤더**로 보냅니다(WebSocket은 `?token=`).

## 마루가 이더리움과 다른 점

- **가스 한도의 최소 50%는 무조건 청구**됩니다. 한도를 넉넉히 잡으면 손해라서, 화면은 시뮬레이션으로 추정한 값을 씁니다.
- 단순 송금도 21,000이 아니라 약 22,300 가스가 듭니다.
- **실명 확인(EAS 증명)이 없는 주소는 1회 200만, 하루(UTC) 1,000만 OKRW까지만** 보낼 수 있습니다(PCL 전역 정책).
- 실명 확인은 [kyc-testnet.maroo.io](https://kyc-testnet.maroo.io)에서 카카오 본인 확인으로 받습니다. 한국 휴대폰 번호가 필요하고, **한 사람당 지갑 하나**만 연결됩니다.

다음 단계(OKRW 네이티브 결제, 실명 확인 강제)는 [구상도](concept/maru-danggeun.html)의 로드맵을 참고하세요.
