import type { Address } from 'viem'
import { MARKET_ADDRESS } from '../../config/network'
import { marketAbi } from '../../contracts/generated'
import { useTx } from '../../shared/hooks/useTx'

/**
 * [쓰기] 구매 요청 흐름 (돈은 아직 안 움직임 — 결제는 예약된 뒤 buy로)
 *   구매자: requestPurchase(요청) · cancelRequest(요청 취소)
 *   판매자: acceptRequest(이 분께 판매 = 결제 기한 동안 예약) · cancelReservation(예약 취소)
 */
export function useRequestActions() {
  const tx = useTx()
  const call = (functionName: string, args: readonly unknown[]) => tx.send({ address: MARKET_ADDRESS, abi: marketAbi, functionName, args })
  return {
    tx,
    request: (id: bigint) => call('requestPurchase', [id]),
    cancelRequest: (id: bigint) => call('cancelRequest', [id]),
    accept: (id: bigint, buyer: Address) => call('acceptRequest', [id, buyer]),
    cancelReservation: (id: bigint) => call('cancelReservation', [id]),
  }
}
