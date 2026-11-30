import { formatEther } from 'viem'
import { TxStatus } from '../../shared/ui/TxStatus'
import type { Listing } from '../listings/useListings'
import { ListingFormFields } from '../sell/ListingFormFields'
import { useListingForm } from '../sell/useListingForm'
import { useUpdateListing } from './useUpdateListing'

/** 기존 판매글 값을 채운 입력칸 + 저장 버튼. 판매하기 화면과 같은 입력칸을 그대로 쓴다 */
export function EditListingForm({ listing, onDone }: { listing: Listing; onDone: () => void }) {
  const form = useListingForm({
    title: listing.title,
    description: listing.description,
    imageURI: listing.imageURI,
    priceText: formatEther(listing.price),
  })
  const { tx, submit } = useUpdateListing(listing.id, form, onDone)

  const unchanged =
    form.values.title === listing.title &&
    form.values.description === listing.description &&
    form.values.imageURI === listing.imageURI &&
    form.values.price === listing.price

  return (
    <>
      <ListingFormFields form={form} disabled={tx.busy} />
      {form.problem && <p className="warn small">⚠️ {form.problem}</p>}
      <button className="primary block" disabled={!!form.problem || unchanged || tx.busy} onClick={submit}>
        {unchanged ? '바뀐 내용이 없어요' : '수정 저장'}
      </button>
      <TxStatus state={tx.state} />
    </>
  )
}
