import { useAccount } from 'wagmi'
import { LISTING, sameAddress } from '../../shared/lib/dealStatus'
import { formatCoin, formatCountdown, formatDuration, shortAddress } from '../../shared/lib/format'
import { useMarketConfig } from '../../shared/hooks/useMarketConfig'
import { useKycStatus } from '../../shared/hooks/useKycStatus'
import { KycNotice } from '../../shared/ui/KycNotice'
import { TxStatus } from '../../shared/ui/TxStatus'
import type { Listing } from '../listings/useListings'
import { RequestList } from './RequestList'
import { useBuy } from './useBuy'
import { useCancelListing } from './useCancelListing'
import { useRequestActions } from './useRequestActions'
import type { useReservation } from './useReservation'

type Props = {
  listing: Listing
  reserve: ReturnType<typeof useReservation>
  /** 체인 기준 현재 시각(초) — 결제 기한 카운트다운 */
  now: number
  onOpenDeal: (dealId: bigint) => void
  onEdit: () => void
}

/**
 * 화면 아래 고정 바: [가격 | 버튼]. 누가 보느냐와 판매글·예약 상태에 따라 버튼이 달라진다.
 *
 *   ① 구매자: "구매 요청" (돈은 안 움직임)
 *   ② 판매자: 요청한 사람 중 한 명에게 "이 분께 판매" → 정해진 시간(기본 30분) 동안 예약
 *   ③ 예약된 구매자만: "결제하기" → 돈이 컨트랙트에 보관되고 거래(안전결제)가 시작
 *   기한이 지나면 예약은 저절로 풀리고(체인이 판정), 판매자는 다른 분을 고를 수 있다.
 */
export function ListingActions({ listing, reserve, now, onOpenDeal, onEdit }: Props) {
  const { address } = useAccount()
  const { confirmPeriod } = useMarketConfig()
  const { tx: buyTx, buy } = useBuy(onOpenDeal)
  const { tx: cancelTx, cancel } = useCancelListing()
  const req = useRequestActions()

  const kyc = useKycStatus(address)
  const isSeller = sameAddress(address, listing.seller)
  const active = listing.status === LISTING.Active
  const busy = buyTx.busy || cancelTx.busy || req.tx.busy
  const kycBlocked = kyc.required && !kyc.verified

  const { reservation, requesters, requested } = reserve
  // 체인이 "아직 기한 안"이라고 했어도, 화면 시계로 지났으면 지난 것으로 본다 (다음 블록에서 풀림)
  const left = reservation ? Number(reservation.payBy) - now : 0
  const reserved = !!reservation && left > 0
  const reservedForMe = reserved && sameAddress(address, reservation.buyer)

  let button
  let note = null
  if (listing.dealId > 0n) {
    button = (
      <button className="primary" onClick={() => onOpenDeal(listing.dealId)}>
        거래 #{listing.dealId.toString()} 보기
      </button>
    )
  } else if (!active) {
    button = <button disabled>판매가 끝났어요</button>
  } else if (isSeller) {
    if (reserved) {
      note = (
        <p className="reserve-note small">
          🤝 <span className="mono">{shortAddress(reservation.buyer)}</span> 님과 예약 중 — 결제 기한까지 <b>{formatCountdown(left)}</b>
          <br />
          <span className="muted">기한 안에 결제하지 않으면 예약이 저절로 풀려요. 예약 중에는 글을 수정할 수 없어요.</span>
        </p>
      )
      button = (
        <span className="buy-bar-buttons">
          <button disabled={busy} onClick={() => req.cancelReservation(listing.id)}>
            예약 취소
          </button>
          <button disabled={busy} onClick={() => cancel(listing.id)}>
            판매 취소
          </button>
        </span>
      )
    } else {
      note = <RequestList requesters={requesters} disabled={busy} onAccept={(buyer) => req.accept(listing.id, buyer)} />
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
    }
  } else if (!address) {
    button = <button disabled>지갑을 연결해 주세요</button>
  } else if (reservedForMe) {
    note = (
      <p className="reserve-note small">
        🎉 판매자가 나를 골랐어요! <b>{formatCountdown(left)}</b> 안에 결제해 주세요. 지나면 예약이 풀려요.
      </p>
    )
    button = (
      <span className="buy-bar-buttons">
        <button disabled={busy} onClick={() => req.cancelRequest(listing.id)}>
          취소
        </button>
        <button className="primary" disabled={busy || kycBlocked} onClick={() => buy(listing.id, listing.price)}>
          결제하기
        </button>
      </span>
    )
  } else if (reserved) {
    note = <p className="muted small">판매자가 다른 분과 예약 중이에요. 예약이 풀리면 다시 기회가 생겨요{requested && ' (내 요청은 그대로 남아 있어요)'}.</p>
    button = requested ? (
      <button disabled={busy} onClick={() => req.cancelRequest(listing.id)}>
        요청 취소
      </button>
    ) : (
      <button disabled>다른 분과 예약중</button>
    )
  } else if (requested) {
    note = <p className="muted small">구매 요청을 보냈어요. 판매자가 나를 고르면 이 화면에 "결제하기"가 나타나요. 채팅으로 판매자와 이야기해 보세요.</p>
    button = (
      <button disabled={busy} onClick={() => req.cancelRequest(listing.id)}>
        요청 취소
      </button>
    )
  } else {
    button = (
      <button className="primary" disabled={busy || kycBlocked} onClick={() => req.request(listing.id)}>
        구매 요청하기
      </button>
    )
  }

  return (
    <>
      {note}
      {active && !isSeller && (
        <p className="muted small">
          구매 요청은 돈이 나가지 않아요. 판매자가 나를 고르면 결제하고, 돈은 판매자가 아니라 <b>컨트랙트에 보관</b>돼요. 물건을 받고
          "구매확정"을 누르면 판매자에게 가요.
          {confirmPeriod !== undefined && ` ${formatDuration(Number(confirmPeriod))} 안에 확정하지 않으면 판매자가 받아 갈 수 있어요.`}
        </p>
      )}
      {active && !isSeller && address && <KycNotice status={kyc} action="구매 요청·결제할" />}
      <TxStatus state={req.tx.state} />
      <TxStatus state={buyTx.state} />
      <TxStatus state={cancelTx.state} />
      <div className="buy-bar">
        <div className="buy-price">{formatCoin(listing.price)}</div>
        {button}
      </div>
    </>
  )
}
