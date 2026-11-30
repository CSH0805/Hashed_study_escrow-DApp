import { MARKET_ADDRESS } from '../../config/network'
import { marketAbi } from '../../contracts/generated'
import { useTx } from '../../shared/hooks/useTx'
import type { ListingForm } from '../sell/useListingForm'

/** [쓰기] updateListing 트랜잭션. 성공하면 판매글 화면으로 돌아간다 */
export function useUpdateListing(id: bigint, form: ListingForm, onDone: () => void) {
  const tx = useTx()

  async function submit() {
    const { title, description, imageURI, price } = form.values
    if (price === undefined || form.problem) return
    const receipt = await tx.send({
      address: MARKET_ADDRESS,
      abi: marketAbi,
      functionName: 'updateListing',
      args: [id, title, description, imageURI, price],
    })
    if (receipt) onDone()
  }

  return { tx, submit }
}
