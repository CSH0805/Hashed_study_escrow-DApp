import { DEAL, type DealRole } from '../../shared/lib/dealStatus'
import { formatCoin } from '../../shared/lib/format'
import type { Deal } from './useDeal'

export type DealAction = 'release' | 'refund' | 'claimAfterDeadline' | 'openDispute'

type Props = {
  deal: Deal
  role: DealRole
  isArbiter: boolean
  deadlinePassed: boolean
  busy: boolean
  onAction: (a: DealAction) => void
  onResolve: (toSeller: boolean) => void
}

/**
 * "내 역할 × 거래 상태"에 맞는 버튼만 보여준다.
 *   구매자 + 보관 중 → 구매확정, 분쟁 신청
 *   판매자 + 보관 중 → 거래 취소(환불), 기한 지나면 받아 가기, 분쟁 신청
 *   분쟁 중         → 중재자만 판매자/구매자 중 한쪽으로 보냄
 *
 * 주의: 버튼을 숨기는 건 "편의"일 뿐 보안이 아니다.
 *       누가 직접 cast로 호출해도 컨트랙트가 NotBuyer/NotSeller/NotArbiter로 막아 준다. (진짜 보안은 컨트랙트에 있다)
 */
export function DealActions({ deal, role, isArbiter, deadlinePassed, busy, onAction, onResolve }: Props) {
  if (deal.status === DEAL.Released || deal.status === DEAL.Refunded) {
    return (
      <p className="result ok">
        {deal.status === DEAL.Released
          ? `✅ 판매자에게 지급 완료 (${formatCoin(deal.amount)})`
          : `↩️ 구매자에게 환불 완료 (${formatCoin(deal.amount)})`}
      </p>
    )
  }

  if (deal.status === DEAL.Disputed) {
    if (isArbiter) {
      return (
        <div className="actions">
          <button disabled={busy} onClick={() => onResolve(false)}>
            구매자에게 환불
          </button>
          <button className="primary" disabled={busy} onClick={() => onResolve(true)}>
            판매자에게 지급
          </button>
          <p className="muted small">나는 중재자예요. 양쪽 이야기를 듣고 한쪽으로 보내 주세요. 되돌릴 수 없어요.</p>
        </div>
      )
    }
    return <p className="result warn-box">⚖️ 분쟁 중이에요. 중재자가 판매자 또는 구매자에게 보낼 때까지 돈은 컨트랙트에 보관돼요.</p>
  }

  const dispute = (
    <button className="ghost" disabled={busy} onClick={() => onAction('openDispute')}>
      문제가 있나요? 분쟁 신청
    </button>
  )

  if (role === '구매자') {
    return (
      <div className="actions">
        <button className="primary block" disabled={busy} onClick={() => onAction('release')}>
          구매확정 (판매자에게 지급)
        </button>
        <p className="muted small">물건을 잘 받았다면 눌러 주세요. 되돌릴 수 없어요.</p>
        {dispute}
      </div>
    )
  }

  if (role === '판매자') {
    return (
      <div className="actions">
        <button disabled={busy} onClick={() => onAction('refund')}>
          거래 취소 (구매자에게 환불)
        </button>
        <button className="primary" disabled={busy || !deadlinePassed} onClick={() => onAction('claimAfterDeadline')}>
          기한 지나 받아 가기
        </button>
        {!deadlinePassed && <p className="muted small">확정 기한이 지나야 누를 수 있어요. 구매자가 먼저 구매확정을 하면 바로 지급돼요.</p>}
        {dispute}
      </div>
    )
  }

  return <p className="muted">이 거래의 당사자가 아니라 조회만 할 수 있어요.</p>
}
