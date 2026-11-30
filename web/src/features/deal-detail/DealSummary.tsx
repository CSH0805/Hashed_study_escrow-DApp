import { DEAL, type DealRole } from '../../shared/lib/dealStatus'
import { formatCoin, formatDuration, formatTime } from '../../shared/lib/format'
import { DealBadge } from '../../shared/ui/StatusBadge'
import { Thumb } from '../../shared/ui/Thumb'
import type { Deal } from './useDeal'

const ROLE_ICON: Record<DealRole, string> = { 구매자: '🛒', 판매자: '🏷️', 제3자: '👀' }

type Props = { deal: Deal; title?: string; imageURI?: string; role: DealRole; now: number; onOpenListing: () => void }

/** 거래 요약: 내 역할 → 물건(판매글로 가는 링크) → 금액 → 구매자/판매자/확정 기한 */
export function DealSummary({ deal, title, imageURI, role, now, onOpenListing }: Props) {
  const deadlinePassed = now > Number(deal.deadline)
  const holding = deal.status === DEAL.Funded || deal.status === DEAL.Disputed

  return (
    <>
      <div className="profile">
        <span className="avatar" aria-hidden>
          {ROLE_ICON[role]}
        </span>
        <div className="profile-body">
          <strong>나는 {role}</strong>
          <div className="muted small">{holding ? '에스크로 컨트랙트가 돈을 보관 중이에요' : '거래가 끝났어요'}</div>
        </div>
      </div>

      <button className="item-link" onClick={onOpenListing}>
        <Thumb uri={imageURI} />
        <span>
          <span className="detail-title">
            <DealBadge status={deal.status} /> {title ?? `판매글 #${deal.listingId}`}
          </span>
          <span className="muted small">판매글 #{deal.listingId.toString()} 보기 ›</span>
        </span>
      </button>
      <p className="detail-price">{formatCoin(deal.amount)}</p>

      <dl className="detail">
        <dt>구매자</dt>
        <dd className="mono">{deal.buyer}</dd>
        <dt>판매자</dt>
        <dd className="mono">{deal.seller}</dd>
        <dt>확정 기한</dt>
        <dd>
          {formatTime(deal.deadline)}{' '}
          {holding && (
            <span className="muted small">
              {deadlinePassed ? '(기한 지남)' : `(${formatDuration(Number(deal.deadline) - now)} 남음)`}
            </span>
          )}
        </dd>
      </dl>
    </>
  )
}
