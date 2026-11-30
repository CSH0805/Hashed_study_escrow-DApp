// 서버 설정: .env 값을 읽고, 어느 체인의 어느 Market을 볼지 정한다.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineChain, type Address, type Chain } from 'viem'
import { anvil } from 'viem/chains'

function need(name: string): string {
  const v = process.env[name]
  if (!v) throw new Error(`.env 에 ${name} 이(가) 없어요. server/.env.example 을 참고해 주세요.`)
  return v
}

const marooTestnet = defineChain({
  id: 450815,
  name: 'Maroo Testnet',
  nativeCurrency: { name: 'Testnet OKRW', symbol: 'tOKRW', decimals: 18 },
  rpcUrls: { default: { http: ['https://rpc-testnet.maroo.io'] } },
})

const CHAINS: Record<string, { chain: Chain; rpcUrl: string }> = {
  maroo: { chain: marooTestnet, rpcUrl: 'https://rpc-testnet.maroo.io' },
  anvil: { chain: anvil, rpcUrl: 'http://127.0.0.1:8545' },
}

const chainName = process.env.CHAIN ?? 'maroo'
const picked = CHAINS[chainName]
if (!picked) throw new Error(`CHAIN=${chainName} 은(는) 지원하지 않아요. maroo 또는 anvil`)

// 컨트랙트 배포 기록(contracts/deployments/<chainId>.json)에서 Market(프록시) 주소를 읽는다. 웹과 같은 출처를 쓴다
const deploymentPath = resolve(import.meta.dirname, '../../contracts/deployments', `${picked.chain.id}.json`)
const deployment = JSON.parse(readFileSync(deploymentPath, 'utf8')) as { Market: Address; startBlock?: number }

export const config = {
  port: Number(process.env.PORT ?? 8787),
  webOrigins: need('WEB_ORIGIN').split(',').map((s) => s.trim()),
  db: {
    // 같은 컴퓨터의 MySQL이면 소켓 파일로 연결 (MySQL 8+의 기본 로그인 방식은 TLS 없는 TCP에서 추가 설정이 필요해서)
    socketPath: process.env.DB_SOCKET || undefined,
    host: need('DB_HOST'),
    port: Number(process.env.DB_PORT ?? 3306),
    database: need('DB_NAME'),
    user: need('DB_USER'),
    password: need('DB_PASSWORD'),
  },
  chain: picked.chain,
  rpcUrl: picked.rpcUrl,
  market: deployment.Market,
  /** 인덱서가 처음 읽기 시작할 블록 (컨트랙트 배포 블록) */
  startBlock: BigInt(deployment.startBlock ?? 0),
  /** 사진 업로드를 보여 줄 때 쓰는 이 서버의 공개 주소 */
  publicUrl: process.env.PUBLIC_URL ?? `http://localhost:${Number(process.env.PORT ?? 8787)}`,
}

/** SIWE 메시지의 domain으로 허용할 값 (웹 주소의 호스트:포트) */
export const allowedDomains = config.webOrigins.map((o) => new URL(o).host)
