import type { Address } from 'viem'
import { KYC_MODE, KYC_SCHEMA } from '../../config/network'
import { useAttestation } from '../hooks/useAttestation'
import type { KycStatus } from '../hooks/useKycStatus'
import { OFFICIAL_KYC_SCHEMA } from '../lib/marooAbi'

/** "본인 확인" 배지. 실명 확인을 요구하지 않는 네트워크(Anvil)에서는 아무것도 안 그린다 */
export function KycBadge({ status }: { status: KycStatus }) {
  if (!status.required || status.loading) return null
  if (status.verified)
    return <span className="kyc ok">✔ 본인 확인{KYC_MODE === 'test' ? ' (테스트)' : ''}</span>
  return <span className="kyc no">본인 확인 전</span>
}

/**
 * 마루 공식 실명 확인(카카오 본인 확인) 배지. 이 앱 정책과 별개로, 공식 KYC 증명이 있을 때만 보인다.
 * 마루 네트워크(실명 확인 정책이 있는 배포)에서만 조회한다.
 */
export function OfficialKycBadge({ address }: { address?: Address }) {
  const official = useAttestation(KYC_SCHEMA ? address : undefined, OFFICIAL_KYC_SCHEMA)
  if (!official.valid || KYC_MODE === 'official') return null // 앱 정책이 이미 공식이면 위 배지와 같으니 생략
  return <span className="kyc ok">✔ 마루 공식 실명</span>
}
