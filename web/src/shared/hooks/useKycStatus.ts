import type { Address } from 'viem'
import { KYC_SCHEMA } from '../../config/network'
import { useAttestation } from './useAttestation'

export type KycStatus = {
  /** 이 네트워크가 실명 확인을 요구하는지 (마루 PCL 배포일 때만) */
  required: boolean
  /** 유효한 증명이 있는지. required가 false면 항상 true로 취급 */
  verified: boolean
  loading: boolean
  /** 증명을 발급한 주소 (화면 표시용) */
  attester?: Address
}

/**
 * [읽기] 이 앱의 실명 확인 정책(KYC_SCHEMA)을 통과하는지.
 * 화면은 미리 보여 주는 것뿐이고, 진짜로 막는 건 체인(PCL)이다.
 */
export function useKycStatus(address: Address | undefined): KycStatus {
  const a = useAttestation(address, KYC_SCHEMA)
  if (!KYC_SCHEMA) return { required: false, verified: true, loading: false }
  if (!address) return { required: true, verified: false, loading: false }
  return { required: true, verified: a.valid, loading: a.loading, attester: a.attestation?.attester }
}
