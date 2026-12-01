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

// Market(프록시) 주소: 환경 변수 MARKET_ADDRESS가 있으면 그걸, 없으면 저장소의 배포 기록(contracts/deployments/<chainId>.json)
// (클라우드에서는 server/ 폴더만 올라가서 contracts/ 파일을 못 읽을 수 있어 환경 변수로도 받는다)
function loadDeployment(): { Market: Address; startBlock?: number } {
  if (process.env.MARKET_ADDRESS) {
    return { Market: process.env.MARKET_ADDRESS as Address, startBlock: Number(process.env.START_BLOCK ?? 0) }
  }
  const path = resolve(import.meta.dirname, '../../contracts/deployments', `${picked.chain.id}.json`)
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    throw new Error(`${path} 를 읽을 수 없어요. 환경 변수 MARKET_ADDRESS, START_BLOCK 을 넣어 주세요.`)
  }
}
const deployment = loadDeployment()

/**
 * DB 접속 정보. 세 가지 방식 중 있는 것을 쓴다.
 *   ① DATABASE_URL 또는 MYSQL_URL (mysql://사용자:비밀번호@호스트:포트/DB) — 클라우드 MySQL이 주는 형식
 *   ② DB_HOST · DB_PORT · DB_NAME · DB_USER · DB_PASSWORD (+ 로컬이면 DB_SOCKET)
 *   ③ Railway MySQL 변수 이름(MYSQLHOST 등)
 */
function dbConfig() {
  const url = process.env.DATABASE_URL || process.env.MYSQL_URL
  if (url) return { uri: url }
  const env = (a: string, b: string) => process.env[a] || process.env[b]
  const host = env('DB_HOST', 'MYSQLHOST')
  if (!host) throw new Error('.env 에 DB 접속 정보(DATABASE_URL 또는 DB_HOST 등)가 없어요. server/.env.example 을 참고해 주세요.')
  return {
    // 같은 컴퓨터의 MySQL이면 소켓 파일로 연결 (MySQL 8+의 기본 로그인 방식은 TLS 없는 TCP에서 추가 설정이 필요해서)
    socketPath: process.env.DB_SOCKET || undefined,
    host,
    port: Number(env('DB_PORT', 'MYSQLPORT') ?? 3306),
    database: env('DB_NAME', 'MYSQLDATABASE'),
    user: env('DB_USER', 'MYSQLUSER'),
    password: env('DB_PASSWORD', 'MYSQLPASSWORD'),
  }
}

export const config = {
  port: Number(process.env.PORT ?? 8787),
  /** 로컬은 127.0.0.1(내 컴퓨터만), 클라우드는 HOST=0.0.0.0(밖에서 접속 가능) */
  host: process.env.HOST ?? '127.0.0.1',
  webOrigins: need('WEB_ORIGIN').split(',').map((s) => s.trim()),
  db: dbConfig(),
  chain: picked.chain,
  rpcUrl: picked.rpcUrl,
  market: deployment.Market,
  /** 인덱서가 처음 읽기 시작할 블록 (컨트랙트 배포 블록) */
  startBlock: BigInt(deployment.startBlock ?? 0),
  /** 사진 업로드를 보여 줄 때 쓰는 이 서버의 공개 주소 */
  publicUrl: process.env.PUBLIC_URL ?? `http://localhost:${Number(process.env.PORT ?? 8787)}`,
  /** 올린 사진을 저장할 폴더. 클라우드에서는 재시작해도 남는 디스크(볼륨) 경로로 */
  uploadDir: process.env.UPLOAD_DIR ?? resolve(import.meta.dirname, '../uploads'),
}

/** SIWE 메시지의 domain으로 허용할 값 (웹 주소의 호스트:포트) */
export const allowedDomains = config.webOrigins.map((o) => new URL(o).host)
