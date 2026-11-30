import { MARKET_ADDRESS } from '../../config/network'
import { marketAbi } from '../../contracts/generated'
import { useTx } from '../../shared/hooks/useTx'

/** [쓰기] cancelListing(id) — 판매자가 아직 결제되지 않은 글을 내린다 */
export function useCancelListing() {
  const tx = useTx()
  const cancel = (id: bigint) => tx.send({ address: MARKET_ADDRESS, abi: marketAbi, functionName: 'cancelListing', args: [id] })
  return { tx, cancel }
}
