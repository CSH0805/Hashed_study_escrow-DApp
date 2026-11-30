import { useAccount } from 'wagmi'
import { ScreenHeader } from '../../layout/ScreenHeader'
import { LISTING, sameAddress } from '../../shared/lib/dealStatus'
import { toKoreanError } from '../../shared/lib/errors'
import { Tag } from '../../shared/ui/Tag'
import { useListing } from '../listing-detail/useListing'
import { EditListingForm } from './EditListingForm'

/**
 * 판매글 수정 화면. 판매자 본인 + 판매중일 때만 입력칸을 보여준다.
 * (화면에서 막는 건 편의일 뿐, 컨트랙트도 NotSeller·ListingNotActive로 막는다)
 */
export function EditListingScreen({ id, onBack, onDone }: { id: bigint; onBack: () => void; onDone: () => void }) {
  const { address } = useAccount()
  const { listing, error } = useListing(id)

  let body
  if (error) body = <p className="error">{toKoreanError(error)}</p>
  else if (!listing) body = <p className="muted">불러오는 중…</p>
  else if (!sameAddress(address, listing.seller)) body = <p className="muted">내가 올린 판매글만 수정할 수 있어요.</p>
  else if (listing.status !== LISTING.Active)
    body = <p className="muted">판매중인 글만 수정할 수 있어요. 이미 결제됐거나 판매가 끝났어요.</p>
  else
    body = (
      <>
        <p className="muted small lead">
          결제되기 전까지만 수정할 수 있어요. 가격을 바꾸면 그 전 가격으로는 아무도 결제할 수 없어요. <Tag kind="write" />
        </p>
        {/* key: 다른 글로 바뀌면 입력칸을 새 값으로 다시 채운다 */}
        <EditListingForm key={listing.id.toString()} listing={listing} onDone={onDone} />
      </>
    )

  return (
    <section className="card screen">
      <ScreenHeader title={`판매글 #${id} 수정`} onBack={onBack} />
      {body}
    </section>
  )
}
