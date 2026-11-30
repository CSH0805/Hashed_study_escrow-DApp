import { parseEventLogs } from 'viem'
import { MARKET_ADDRESS } from '../../config/network'
import { marketAbi } from '../../contracts/generated'
import { useTx } from '../../shared/hooks/useTx'

/**
 * [쓰기] buy(판매글 번호) + 판매 가격만큼 코인 전송(value).
 * 코인이 컨트랙트에 보관되고 거래(Deal)가 생긴다. 영수증의 DealCreated 이벤트에서 거래 번호를 꺼낸다.
 * 체인 기본 코인이라 approve 단계가 없다 → 서명 한 번으로 끝.
 */
export function useBuy(onBought: (dealId: bigint) => void) {
  const tx = useTx()

  async function buy(listingId: bigint, price: bigint) {
    const receipt = await tx.send({ address: MARKET_ADDRESS, abi: marketAbi, functionName: 'buy', args: [listingId], value: price })
    if (!receipt) return
    const [created] = parseEventLogs({ abi: marketAbi, eventName: 'DealCreated', logs: receipt.logs })
    if (created) onBought(created.args.id)
  }

  return { tx, buy }
}
