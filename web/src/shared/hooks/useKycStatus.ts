import { useReadContract } from 'wagmi'
import type { Address } from 'viem'
import { KYC_SCHEMA } from '../../config/network'
import { EAS_ADDRESS, INDEXER_ADDRESS, easAbi, indexerAbi } from '../lib/marooAbi'
import { useChainNow } from './useChainNow'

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
 * [읽기] 지갑 주소의 실명 확인(EAS 증명) 상태.
 *   ① Indexer에 "이 주소가 받은 이 스키마의 증명"을 최신순으로 1개 물어보고
 *   ② EAS에서 그 증명을 읽어 취소·만료되지 않았는지 확인한다.
 * PCL의 EAS_POLICY도 같은 순서로 검사한다. 화면은 미리 보여 주는 것뿐이고, 진짜로 막는 건 체인이다.
 */
export function useKycStatus(address: Address | undefined): KycStatus {
  const { now } = useChainNow()
  const enabled = !!address && !!KYC_SCHEMA

  const { data: uids, isLoading: l1 } = useReadContract({
    address: INDEXER_ADDRESS,
    abi: indexerAbi,
    functionName: 'getReceivedAttestationUIDs',
    args: address && KYC_SCHEMA ? [address, KYC_SCHEMA, 0n, 1n, true] : undefined,
    query: { enabled },
  })
  const latest = uids?.[0]
  const { data: att, isLoading: l2 } = useReadContract({
    address: EAS_ADDRESS,
    abi: easAbi,
    functionName: 'getAttestation',
    args: latest ? [latest] : undefined,
    query: { enabled: !!latest },
  })

  if (!KYC_SCHEMA) return { required: false, verified: true, loading: false }
  if (!address) return { required: true, verified: false, loading: false }
  const valid = !!att && att.revocationTime === 0n && (att.expirationTime === 0n || Number(att.expirationTime) > now)
  return { required: true, verified: valid, loading: l1 || (!!latest && l2), attester: att?.attester }
}
