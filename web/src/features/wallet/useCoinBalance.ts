import { useBalance } from 'wagmi'
import type { Address } from 'viem'

/** [읽기] 주소의 체인 기본 코인 잔고(OKRW·ETH, wei). 물건값과 가스를 모두 이 코인으로 낸다 */
export function useCoinBalance(address: Address | undefined) {
  const { data } = useBalance({ address, query: { enabled: !!address } })
  return data?.value
}
