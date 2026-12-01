import { DEAL_LABEL, LISTING_LABEL } from '../lib/dealStatus'

/** 거래 상태 배지: 보관 중(주황) · 지급완료(초록) · 환불완료(회색) · 분쟁 중(빨강) */
export function DealBadge({ status }: { status: number }) {
  return <span className={`badge d${status}`}>{DEAL_LABEL[status]}</span>
}

/** 판매글 상태 배지: 판매중은 표시 안 함(기본), 예약중(판매자가 구매자를 고름)·거래중(초록) · 거래완료·판매취소(회색) */
export function ListingBadge({ status, reserved = false }: { status: number; reserved?: boolean }) {
  if (status === 0) return reserved ? <span className="badge l1">예약중</span> : null
  return <span className={`badge l${status}`}>{LISTING_LABEL[status]}</span>
}
