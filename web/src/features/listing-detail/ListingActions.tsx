import { useAccount } from 'wagmi'
import { LISTING, sameAddress } from '../../shared/lib/dealStatus'
import { formatCoin, formatDuration } from '../../shared/lib/format'
import { useMarketConfig } from '../../shared/hooks/useMarketConfig'
import { useKycStatus } from '../../shared/hooks/useKycStatus'
import { KycNotice } from '../../shared/ui/KycNotice'
import { TxStatus } from '../../shared/ui/TxStatus'
import type { Listing } from '../listings/useListings'
import { useBuy } from './useBuy'
import { useCancelListing } from './useCancelListing'

type Props = { listing: Listing; onOpenDeal: (dealId: bigint) => void; onEdit: () => void }

/**
 * 화면 아래 고정 바: [가격 | 버튼]. 누가 보느냐와 판매글 상태에 따라 버튼이 달라진다.
 *   판매자 + 판매중   → 수정, 판매 취소
 *   다른 사람 + 판매중 → 안전결제로 구매
 *   예약중·거래완료    → 연결된 거래 보기
 */
export function ListingActions({ listing, onOpenDeal, onEdit }: Props) {
  const { address } = useAccount()
  const { confirmPeriod } = useMarketConfig()
  const { tx: buyTx, buy } = useBuy(onOpenDeal)
  const { tx: cancelTx, cancel } = useCancelListing()

  const kyc = useKycStatus(address)
  const isSeller = sameAddress(address, listing.seller)
  const active = listing.status === LISTING.Active
  const busy = buyTx.busy || cancelTx.busy

  let button
  if (listing.dealId > 0n) {
    button = (
      <button className="primary" onClick={() => onOpenDeal(listing.dealId)}>
        거래 #{listing.dealId.toString()} 보기
      </button>
    )
  } else if (!active) {
    button = <button disabled>판매가 끝났어요</button>
  } else if (isSeller) {
    button = (
      <span className="buy-bar-buttons">
        <button disabled={busy} onClick={() => cancel(listing.id)}>
          판매 취소
        </button>
        <button className="primary" disabled={busy} onClick={onEdit}>
          수정
        </button>
      </span>
    )
  } else {
    button = (
      <button className="primary" disabled={!address || busy || (kyc.required && !kyc.verified)} onClick={() => buy(listing.id, listing.price)}>
        {address ? '안전결제로 구매' : '지갑을 연결해 주세요'}
      </button>
    )
  }

  return (
    <>
      {active && !isSeller && (
        <p className="muted small">
          결제하면 돈은 판매자가 아니라 <b>컨트랙트에 보관</b>돼요. 물건을 받고 "구매확정"을 누르면 판매자에게 가요.
          {confirmPeriod !== undefined && ` ${formatDuration(Number(confirmPeriod))} 안에 확정하지 않으면 판매자가 받아 갈 수 있어요.`}
        </p>
      )}
      {active && !isSeller && address && <KycNotice status={kyc} action="결제할" />}
      <TxStatus state={buyTx.state} />
      <TxStatus state={cancelTx.state} />
      <div className="buy-bar">
        <div className="buy-price">{formatCoin(listing.price)}</div>
        {button}
      </div>
    </>
  )
}
