import { useAccount, useReadContract } from 'wagmi'
import { zeroAddress } from 'viem'
import { MARKET_ADDRESS } from '../../config/network'
import { marketAbi } from '../../contracts/generated'

/**
 * [읽기] 판매글의 구매 요청·예약 상태.
 *   requesters  구매 요청한 사람들 (판매자 화면에서 "이 분께 판매" 목록)
 *   reservation 판매자가 수락한 구매자와 결제 기한(payBy). 기한이 지나면 active=false (체인이 판정)
 *   requested   내가 이 글에 구매 요청을 했는지
 */
export function useReservation(id: bigint) {
  const { address } = useAccount()
  const base = { address: MARKET_ADDRESS, abi: marketAbi } as const
  const { data: res } = useReadContract({ ...base, functionName: 'getReservation', args: [id] })
  const { data: requesters } = useReadContract({ ...base, functionName: 'getRequesters', args: [id] })
  const { data: requested } = useReadContract({
    ...base,
    functionName: 'hasRequested',
    args: [id, address ?? zeroAddress],
    query: { enabled: !!address },
  })
  const [buyer, payBy, active] = res ?? [zeroAddress, 0n, false]
  return {
    reservation: active ? { buyer, payBy } : undefined,
    requesters: requesters ?? [],
    requested: !!requested,
  }
}
