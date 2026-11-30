import { formatCoin, formatTime, shortAddress } from '../../shared/lib/format'
import { DealBadge } from '../../shared/ui/StatusBadge'
import { Thumb } from '../../shared/ui/Thumb'
import type { DealSide, MyDealItem } from './useMyDeals'

/** 내 거래 한 줄: [사진 | 물건 제목 · 상대방 · 확정 기한 · 상태 · 금액] */
export function DealListItem({ item, side, onOpen }: { item: MyDealItem; side: DealSide; onOpen: () => void }) {
  const { id, deal, listing } = item
  const counterpart = deal ? (side === 'buyer' ? deal.seller : deal.buyer) : undefined
  return (
    <li>
      <button className="feed-item" onClick={onOpen}>
        <Thumb uri={listing?.imageURI} />
        <div className="feed-body">
          <div className="feed-title">{listing?.title ?? `거래 #${id}`}</div>
          <div className="feed-meta">
            거래 #{id.toString()} · {side === 'buyer' ? '판매자' : '구매자'} <span className="mono">{shortAddress(counterpart)}</span>
          </div>
          <div className="feed-meta">확정 기한 {deal ? formatTime(deal.deadline) : '…'}</div>
          <div className="feed-price">
            {deal && <DealBadge status={deal.status} />}
            {deal ? formatCoin(deal.amount) : '…'}
          </div>
        </div>
      </button>
    </li>
  )
}
