import { useAccount } from 'wagmi'
import { KYC_MODE } from '../../config/network'
import { useKycStatus } from '../../shared/hooks/useKycStatus'
import { shortAddress } from '../../shared/lib/format'
import { KycBadge } from '../../shared/ui/KycBadge'
import { Tag } from '../../shared/ui/Tag'

/**
 * 내 지갑의 실명 확인 상태와 받는 방법.
 * 마루에서는 실명 확인(EAS 증명)이 없는 지갑은 판매글 올리기·결제를 체인(PCL)이 막는다.
 */
export function KycCard() {
  const { address } = useAccount()
  const kyc = useKycStatus(address)
  if (!kyc.required || !address) return null

  return (
    <section className="card">
      <h2>
        실명 확인 <Tag kind="read" text="읽기 · EAS 증명" /> <KycBadge status={kyc} />
      </h2>
      {kyc.verified ? (
        <p className="small">
          이 지갑에는 유효한 실명 확인 증명이 있어요. 판매글 올리기와 결제를 할 수 있어요.
          {kyc.attester && <span className="muted"> 발급자 {shortAddress(kyc.attester)}</span>}
        </p>
      ) : KYC_MODE === 'test' ? (
        <div className="banner">
          <span className="banner-icon" aria-hidden>
            🧪
          </span>
          <div className="banner-body">
            <strong>지금은 테스트용 실명 확인을 써요</strong>
            <p className="muted small">
              개발 단계라 실제 카카오 본인 확인 대신 "테스트 발급자"가 증명을 줘요. 배포한 사람에게 이 주소를 알려 주고 테스트 증명을
              받으세요. 실제 실명 확인이 아니에요.
            </p>
            <p className="mono small break">{address}</p>
          </div>
        </div>
      ) : (
        <div className="banner">
          <span className="banner-icon" aria-hidden>
            🪪
          </span>
          <div className="banner-body">
            <strong>kyc-testnet.maroo.io에서 본인 확인을 해 주세요</strong>
            <p className="muted small">
              카카오로 본인 확인을 하면 이 지갑 주소에 증명이 기록돼요. 한국 휴대폰 번호가 필요하고, 한 사람당 지갑 하나만 연결돼요.
            </p>
            <a className="button-link" href="https://kyc-testnet.maroo.io" target="_blank" rel="noreferrer">
              본인 확인하러 가기 ↗
            </a>
          </div>
        </div>
      )}
    </section>
  )
}
