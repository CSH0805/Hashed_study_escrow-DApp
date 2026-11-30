import { KYC_MODE } from '../../config/network'
import type { KycStatus } from '../hooks/useKycStatus'

/** "본인 확인" 배지. 실명 확인을 요구하지 않는 네트워크(Anvil)에서는 아무것도 안 그린다 */
export function KycBadge({ status }: { status: KycStatus }) {
  if (!status.required || status.loading) return null
  if (status.verified)
    return <span className="kyc ok">✔ 본인 확인{KYC_MODE === 'test' ? ' (테스트)' : ''}</span>
  return <span className="kyc no">본인 확인 전</span>
}
