import { parseEther } from 'viem'

/** 체인 기본 코인(OKRW·ETH) 소수점 자릿수. 둘 다 18자리라 viem의 parseEther/formatEther를 그대로 쓴다 */
export const COIN_DECIMALS = 18

/** 사용자가 입력한 금액 문자열("30000") → 체인 정수 금액(wei). 형식이 틀리면 undefined */
export function parseCoin(text: string): bigint | undefined {
  try {
    const t = text.trim().replaceAll(',', '')
    return t ? parseEther(t) : undefined
  } catch {
    return undefined
  }
}
