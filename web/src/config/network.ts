// 어느 네트워크에서 돌릴지 한 곳에서 정한다.
//
//   npm run dev            → Anvil(로컬, chainId 31337)
//   npm run dev:sepolia    → Sepolia 테스트넷(chainId 11155111)
//   npm run dev:maroo      → 마루 테스트넷(chainId 450815)
//
// Vite의 "mode"로 고른다. (vite --mode maroo 로 실행하면 import.meta.env.MODE 가 'maroo')
// 화면 코드는 이 파일의 값만 쓰고, "anvil"이나 "31337"을 직접 적지 않는다.
// → 네트워크가 바뀌어도 화면 코드는 그대로 두고 이 파일만 보면 된다.
import { defineChain, type Chain } from 'viem'
import { anvil, sepolia } from 'wagmi/chains'
import { DEPLOYMENTS } from '../contracts/generated'

/**
 * 마루 테스트넷. wagmi에 미리 들어 있지 않아서 직접 정의한다. (값 출처: docs.maroo.io 테스트넷 접속 문서)
 * 기본 화폐는 tOKRW(테스트넷 원화, 18자리)이고, 가스도 tOKRW로 낸다.
 */
export const marooTestnet = defineChain({
  id: 450815,
  name: 'Maroo Testnet',
  nativeCurrency: { name: 'Testnet OKRW', symbol: 'tOKRW', decimals: 18 },
  rpcUrls: { default: { http: ['https://rpc-testnet.maroo.io'] } },
  blockExplorers: { default: { name: 'Maroo Explorer', url: 'https://explorer-testnet.maroo.io' } },
  testnet: true,
})

type NetworkInfo = {
  chain: Chain
  /** 화면에 보여줄 이름 */
  name: string
  /** [읽기]용 RPC 주소 */
  rpcUrl: string
  /** 블록 탐색기 이름과 주소 (Anvil에는 없음) */
  explorer?: { name: string; url: string }
  /** 가스를 받을 수 있는 faucet 주소 (Anvil은 계정에 이미 있음) */
  faucetUrl?: string
}

const NETWORKS: Record<'anvil' | 'sepolia' | 'maroo', NetworkInfo> = {
  anvil: { chain: anvil, name: 'Anvil', rpcUrl: 'http://127.0.0.1:8545' },
  sepolia: {
    chain: sepolia,
    name: 'Sepolia 테스트넷',
    // 무료 공개 노드. 느리거나 막히면 web/.env.sepolia.local 에 VITE_SEPOLIA_RPC_URL=<Alchemy/Infura 주소> (git에 안 올라감)
    rpcUrl: import.meta.env.VITE_SEPOLIA_RPC_URL ?? 'https://ethereum-sepolia-rpc.publicnode.com',
    explorer: { name: 'Etherscan', url: sepolia.blockExplorers.default.url },
    faucetUrl: 'Sepolia faucet',
  },
  maroo: {
    chain: marooTestnet,
    name: '마루 테스트넷',
    rpcUrl: marooTestnet.rpcUrls.default.http[0],
    explorer: { name: '마루 탐색기', url: marooTestnet.blockExplorers.default.url },
    faucetUrl: 'faucet.maroo.io',
  },
}

const mode = import.meta.env.MODE
const current = NETWORKS[mode === 'sepolia' || mode === 'maroo' ? mode : 'anvil']

/** 이 화면이 연결할 체인 하나 */
export const TARGET_CHAIN: Chain = current.chain

/** 로컬 Anvil인지 (시간 조작·nonce 복구 도구 같은 Anvil 전용 안내를 보여줄지 결정) */
export const IS_LOCAL = current.chain.id === anvil.id

export const NETWORK_NAME = current.name
export const RPC_URL = current.rpcUrl

/** 블록 탐색기 주소와 이름. Anvil에는 없다. */
export const EXPLORER_URL: string | undefined = current.explorer?.url
export const EXPLORER_NAME: string = current.explorer?.name ?? '블록 탐색기'

/** 체인 기본 코인 기호: Anvil·Sepolia는 ETH, 마루는 tOKRW. 가스도, 물건값도 이 코인으로 낸다 */
export const GAS_SYMBOL = current.chain.nativeCurrency.symbol
export const COIN_SYMBOL = GAS_SYMBOL
export const FAUCET_URL = current.faucetUrl

/**
 * 마루 당근 서버(Node.js) 주소: 지갑 서명 로그인·채팅·인덱서·사진. 돈과 거래 상태는 서버가 아니라 체인이 맡는다.
 *   개발(npm run dev): 기본 http://localhost:8787
 *   배포(npm run build): VITE_API_URL 을 넣었을 때만 서버를 쓴다. 없으면 서버 없이 체인 기능만으로 동작
 */
export const API_URL: string = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? 'http://localhost:8787' : '')

/** 서버가 연결된 화면인지. false면 채팅·사진 올리기를 숨기고 피드는 체인에서 직접 읽는다 */
export const SERVER_ENABLED = API_URL !== ''

// 배포 주소: contracts/deployments/<chainId>.json → npm run sync → generated.ts 의 DEPLOYMENTS
const deployment = DEPLOYMENTS[TARGET_CHAIN.id]

/** 이 네트워크에 아직 배포하지 않았으면 true → 화면(App.tsx)이 안내문만 보여준다 */
export const NOT_DEPLOYED = !deployment

const ZERO = '0x0000000000000000000000000000000000000000' as const
/** Market(판매글 + 안전결제) 프록시 주소. 화면은 항상 프록시 주소로 호출한다 */
export const MARKET_ADDRESS = deployment?.Market ?? ZERO
/**
 * 실명 확인(KYC) 정책. 마루 PCL 프록시로 배포했을 때만 있다.
 *   KYC_SCHEMA: 이 스키마의 EAS 증명이 있는 지갑만 판매글 올리기·결제 가능 (체인이 검사)
 *   KYC_MODE:   test = 우리가 만든 테스트 스키마(테스트 발급자), official = 마루 공식 KYC(카카오 본인 확인)
 */
export const KYC_SCHEMA = deployment?.kycSchema
export const KYC_MODE = deployment?.kycMode

/** 컨트랙트를 배포한 블록. 이벤트 로그를 이 블록부터 찾는다. (공개 체인은 블록 0부터 훑으면 너무 많아서 거부됨) */
export const DEPLOY_BLOCK = deployment?.startBlock ?? 0n
