import { parseEventLogs } from 'viem'
import { MARKET_ADDRESS } from '../../config/network'
import { marketAbi } from '../../contracts/generated'
import { useTx } from '../../shared/hooks/useTx'
import type { ListingForm } from './useListingForm'

/** [쓰기] createListing 트랜잭션을 보내고, 영수증의 ListingCreated 이벤트에서 새 판매글 번호를 꺼낸다 */
export function useCreateListing(form: ListingForm, onCreated: (id: bigint) => void) {
  const tx = useTx()

  async function submit() {
    const { title, description, imageURI, price } = form.values
    if (price === undefined || form.problem) return
    const receipt = await tx.send({
      address: MARKET_ADDRESS,
      abi: marketAbi,
      functionName: 'createListing',
      args: [title, description, imageURI, price],
    })
    if (!receipt) return
    const [created] = parseEventLogs({ abi: marketAbi, eventName: 'ListingCreated', logs: receipt.logs })
    if (created) {
      form.reset()
      onCreated(created.args.id)
    }
  }

  return { tx, submit }
}
