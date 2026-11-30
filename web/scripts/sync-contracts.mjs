// 컨트랙트(Foundry) → 웹 화면 연결 스크립트
//
// 실행: npm run sync   (web/ 폴더에서)
//
// 하는 일:
//   1) contracts/out/ 의 컴파일 결과에서 Market ABI(함수 메뉴판)만 꺼낸다
//   2) contracts/deployments/*.json (체인별: 31337=Anvil, 450815=마루) 에서 Market 주소를 읽는다
//   3) web/src/contracts/generated.ts 로 저장한다
//
// 왜 복사하나?
//   - 웹 코드가 contracts/ 폴더를 직접 import하면 Vite가 프로젝트 밖 파일이라며 막는다.
//   - ABI를 `as const`로 저장하면 wagmi/viem이 "함수 이름, 인자 타입, 반환 타입"을 자동 추론해서
//     오타(functionName: 'relese')나 잘못된 인자를 코드 작성 단계에서 잡아 준다.
//   - 컨트랙트를 수정·재배포하면 이 스크립트만 다시 실행하면 된다.

import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const contractsDir = resolve(here, '../../contracts')
const outFile = resolve(here, '../src/contracts/generated.ts')

function readJson(path, hint) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    console.error(`❌ ${path} 를 읽을 수 없어요. ${hint}`)
    process.exit(1)
  }
}

const abiOf = (name) =>
  readJson(
    resolve(contractsDir, `out/${name}.sol/${name}.json`),
    'contracts/ 에서 forge build 를 먼저 실행해 주세요.',
  ).abi

// deployments 폴더의 <chainId>.json 을 전부 읽는다. 네트워크마다 주소가 다르기 때문.
// (deployments/v1/ 은 이전 버전 MockUSD·Escrow 기록이라 읽지 않는다)
const deploymentsDir = resolve(contractsDir, 'deployments')
const deployments = readdirSync(deploymentsDir)
  .filter((f) => /^\d+\.json$/.test(f))
  .map((f) => readJson(resolve(deploymentsDir, f), ''))
  .filter((d) => d.Market)

if (deployments.length === 0) {
  console.warn('⚠️  contracts/deployments/ 에 Market 배포 파일이 없어요. 화면은 "아직 배포되지 않았어요"를 보여 줍니다.')
  console.warn('   배포: contracts/ 에서 forge script script/DeployMarket.s.sol ... --broadcast')
}

const entries = deployments
  .map((d) => {
    // 마루 PCL 배포면 실명 확인 스키마도 함께 (kycMode: test = 우리 테스트 스키마, official = 마루 공식 KYC)
    const kyc = d.kycSchema ? `, kycSchema: '${d.kycSchema}', kycMode: '${d.kycMode}'` : ''
    return `  ${d.chainId}: { Market: '${d.Market}', startBlock: ${d.startBlock ?? 0}n${kyc} },`
  })
  .join('\n')

const code = `// ⚠️ 자동 생성 파일입니다. 직접 고치지 말고 \`npm run sync\` 로 다시 만드세요.
// 출처: contracts/out/Market.sol/Market.json (ABI), contracts/deployments/<chainId>.json (주소)

type Deployment = {
  Market: \`0x\${string}\`
  startBlock: bigint
  /** 이 스키마의 EAS 증명이 있어야 판매글 올리기·결제가 된다 (마루 PCL 정책). 없으면 실명 확인 없음 */
  kycSchema?: \`0x\${string}\`
  kycMode?: 'test' | 'official'
}

/** chainId → Market(프록시) 주소. 어느 체인을 쓸지는 src/config/network.ts 가 정한다. */
export const DEPLOYMENTS: Partial<Record<number, Deployment>> = {
${entries}
}

export const marketAbi = ${JSON.stringify(abiOf('Market'), null, 2)} as const
`

writeFileSync(outFile, code)
console.log(`✅ ${outFile} 생성 완료`)
for (const d of deployments) {
  console.log(`   [chainId ${d.chainId}] Market ${d.Market} · 배포 블록 ${d.startBlock ?? 0}${d.kycSchema ? ` · 실명 확인 ${d.kycMode}` : ''}`)
}
