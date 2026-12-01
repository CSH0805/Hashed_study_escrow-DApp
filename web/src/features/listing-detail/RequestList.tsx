import type { Address } from 'viem'
import { useKycStatus } from '../../shared/hooks/useKycStatus'
import { shortAddress } from '../../shared/lib/format'
import { KycBadge, OfficialKycBadge } from '../../shared/ui/KycBadge'

type Props = { requesters: readonly Address[]; disabled: boolean; onAccept: (buyer: Address) => void }

/** 판매자 화면: 구매 요청한 사람 목록. "이 분께 판매"를 누르면 그 사람만 결제할 수 있게 예약된다 */
export function RequestList({ requesters, disabled, onAccept }: Props) {
  if (requesters.length === 0) return <p className="muted small">아직 구매 요청이 없어요. 요청이 오면 여기서 살 사람을 고를 수 있어요.</p>
  return (
    <div className="request-list">
      <p className="small">
        <b>구매 요청 {requesters.length}명</b> — 한 분을 고르면 그분만 정해진 시간 안에 결제할 수 있어요.
      </p>
      <ul>
        {requesters.map((a) => (
          <RequestRow key={a} buyer={a} disabled={disabled} onAccept={() => onAccept(a)} />
        ))}
      </ul>
    </div>
  )
}

function RequestRow({ buyer, disabled, onAccept }: { buyer: Address; disabled: boolean; onAccept: () => void }) {
  const kyc = useKycStatus(buyer)
  return (
    <li className="request-row">
      <span className="mono small" title={buyer}>
        {shortAddress(buyer)} <KycBadge status={kyc} /> <OfficialKycBadge address={buyer} />
      </span>
      <button className="primary small-btn" disabled={disabled} onClick={onAccept}>
        이 분께 판매
      </button>
    </li>
  )
}
