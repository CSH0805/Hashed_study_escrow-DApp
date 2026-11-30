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

## 4. 웹 화면 연결

```bash
cd web
npm run sync        # 450815.json 주소를 화면 코드로 복사
npm run dev:maroo   # http://localhost:5173
```

화면에서 "지갑 연결" → 네트워크가 다르면 "마루 테스트넷로 전환"을 누릅니다. 물건값과 수수료 모두 tOKRW로 표시되고, tx 해시를 누르면 마루 탐색기로 이동합니다.

## 마루가 이더리움과 다른 점

- **가스 한도의 최소 50%는 무조건 청구**됩니다. 한도를 넉넉히 잡으면 손해라서, 화면은 시뮬레이션으로 추정한 값을 씁니다.
- 단순 송금도 21,000이 아니라 약 22,300 가스가 듭니다.
- **실명 확인(EAS 증명)이 없는 주소는 1회 200만, 하루(UTC) 1,000만 OKRW까지만** 보낼 수 있습니다(PCL 전역 정책).
- 실명 확인은 [kyc-testnet.maroo.io](https://kyc-testnet.maroo.io)에서 카카오 본인 확인으로 받습니다. 한국 휴대폰 번호가 필요하고, **한 사람당 지갑 하나**만 연결됩니다.

다음 단계(OKRW 네이티브 결제, 실명 확인 강제)는 [구상도](concept/maru-danggeun.html)의 로드맵을 참고하세요.
