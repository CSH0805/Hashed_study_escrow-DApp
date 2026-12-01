import { formatAgo, formatCoin } from '../../shared/lib/format'
import { ListingBadge } from '../../shared/ui/StatusBadge'
import { Thumb } from '../../shared/ui/Thumb'
import type { Listing } from './useListings'

/** 피드의 판매글 한 줄: [사진 | 제목 · 시각 · 상태 · 가격] (중고거래 앱의 상품 카드) */
/** reservedUntil: 서버가 알려 준 예약 결제 기한(초). 체인에서 바로 읽은 목록엔 없다 */
export type FeedListing = Listing & { reservedUntil?: number | null }

export function ListingCard({ listing, now, onOpen }: { listing: FeedListing; now: number; onOpen: () => void }) {
  const done = listing.status >= 2 // 거래완료·판매취소는 흐리게
  return (
    <li>
      <button className={`feed-item ${done ? 'dim' : ''}`} onClick={onOpen}>
        <Thumb uri={listing.imageURI} />
        <div className="feed-body">
          <div className="feed-title">{listing.title}</div>
          <div className="feed-meta">
            #{listing.id.toString()} · {formatAgo(listing.createdAt, now)}
          </div>
          <div className="feed-price">
            <ListingBadge status={listing.status} reserved={!!listing.reservedUntil && listing.reservedUntil >= now} />
            {formatCoin(listing.price)}
          </div>
        </div>
      </button>
    </li>
  )
}
