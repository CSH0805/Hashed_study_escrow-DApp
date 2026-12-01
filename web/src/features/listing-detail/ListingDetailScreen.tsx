import { ScreenHeader } from '../../layout/ScreenHeader'
import { useChainNow } from '../../shared/hooks/useChainNow'
import { toKoreanError } from '../../shared/lib/errors'
import { formatAgo, shortAddress } from '../../shared/lib/format'
import { ListingBadge } from '../../shared/ui/StatusBadge'
import { Tag } from '../../shared/ui/Tag'
import { Thumb } from '../../shared/ui/Thumb'
import { KycBadge, OfficialKycBadge } from '../../shared/ui/KycBadge'
import { useKycStatus } from '../../shared/hooks/useKycStatus'
import { ChatButton } from '../chat/ChatButton'
import { ListingActions } from './ListingActions'
import { SellerStats } from './SellerStats'
import { useListing } from './useListing'
import { useReservation } from './useReservation'

/** 판매글 상세: 사진 → 판매자 → 제목·설명 → 아래 고정 [가격 | 구매] 바 */
type Props = { id: bigint; onBack: () => void; onOpenDeal: (dealId: bigint) => void; onEdit: () => void; onOpenChat: (roomId: number) => void }

export function ListingDetailScreen({ id, onBack, onOpenDeal, onEdit, onOpenChat }: Props) {
  const { listing, error } = useListing(id)
  const { now } = useChainNow()
  const sellerKyc = useKycStatus(listing?.seller)
  const reserve = useReservation(id)

  return (
    <section className="card screen">
      <ScreenHeader title={`판매글 #${id}`} onBack={onBack} />
      {error ? (
        <p className="error">{toKoreanError(error)}</p>
      ) : !listing ? (
        <p className="muted">불러오는 중…</p>
      ) : (
        <>
          <Thumb uri={listing.imageURI} size="lg" />
          <div className="profile">
            <span className="avatar" aria-hidden>
              🏷️
            </span>
            <div className="profile-body">
              <strong>
                판매자 <KycBadge status={sellerKyc} /> <OfficialKycBadge address={listing.seller} />
              </strong>
              <div className="muted small mono" title={listing.seller}>
                {shortAddress(listing.seller)}
              </div>
              <SellerStats address={listing.seller} />
            </div>
          </div>
          <p className="detail-title">
            <ListingBadge status={listing.status} reserved={!!reserve.reservation} /> {listing.title}
          </p>
          <p className="muted small">
            {formatAgo(listing.createdAt, now)} · <Tag kind="read" text="체인에 저장된 판매글" />
          </p>
          {listing.description && <p className="detail-desc">{listing.description}</p>}
          <ChatButton listing={listing} onOpened={onOpenChat} />
          <ListingActions listing={listing} reserve={reserve} now={now} onOpenDeal={onOpenDeal} onEdit={onEdit} />
        </>
      )}
    </section>
  )
}
