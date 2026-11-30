/** 컨트랙트 enum과 같은 순서. Market.sol의 enum을 바꾸면 여기도 바꿔야 한다. */

/** 거래(Deal) 상태: Funded · Released · Refunded · Disputed */
export const DEAL = { Funded: 0, Released: 1, Refunded: 2, Disputed: 3 } as const
export const DEAL_LABEL = ['보관 중', '지급완료', '환불완료', '분쟁 중'] as const

/** 판매글(Listing) 상태: Active · Reserved · Sold · Cancelled */
export const LISTING = { Active: 0, Reserved: 1, Sold: 2, Cancelled: 3 } as const
export const LISTING_LABEL = ['판매중', '예약중', '거래완료', '판매취소'] as const

/** 거래에서 "나"의 역할. 버튼을 무엇을 보여줄지 정하는 기준 */
export type DealRole = '구매자' | '판매자' | '제3자'

export function getRole(me: string | undefined, deal: { buyer: string; seller: string }): DealRole {
  const m = me?.toLowerCase()
  if (m === deal.buyer.toLowerCase()) return '구매자'
  if (m === deal.seller.toLowerCase()) return '판매자'
  return '제3자'
}

export const sameAddress = (a?: string, b?: string) => !!a && !!b && a.toLowerCase() === b.toLowerCase()
