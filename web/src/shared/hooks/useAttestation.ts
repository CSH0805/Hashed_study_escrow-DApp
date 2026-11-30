import { useReadContract } from 'wagmi'
import type { Address, Hex } from 'viem'
import { EAS_ADDRESS, INDEXER_ADDRESS, easAbi, indexerAbi } from '../lib/marooAbi'
import { useChainNow } from './useChainNow'

/**
 * [읽기] 주소가 받은 특정 스키마의 최신 EAS 증명과 그 유효성.
 *   ① Indexer: (주소, 스키마)로 받은 증명 번호(UID)를 최신순으로 1개
 *   ② EAS: 그 번호의 증명 내용 → 취소(revocationTime)·만료(expirationTime) 확인
 * 마루 PCL의 EAS_POLICY도 같은 순서로 검사한다.
 */
export function useAttestation(address: Address | undefined, schema: Hex | undefined) {
  const { now } = useChainNow()
  const enabled = !!address && !!schema

  const { data: uids, isLoading: l1, refetch: r1 } = useReadContract({
    address: INDEXER_ADDRESS,
    abi: indexerAbi,
    functionName: 'getReceivedAttestationUIDs',
    args: address && schema ? [address, schema, 0n, 1n, true] : undefined,
    query: { enabled },
  })
  const uid = uids?.[0]
  const { data: attestation, isLoading: l2, refetch: r2 } = useReadContract({
    address: EAS_ADDRESS,
    abi: easAbi,
    functionName: 'getAttestation',
    args: uid ? [uid] : undefined,
    query: { enabled: !!uid },
  })

  const revoked = !!attestation && attestation.revocationTime !== 0n
  const expired = !!attestation && attestation.expirationTime !== 0n && Number(attestation.expirationTime) <= now
  return {
    attestation,
    valid: !!attestation && !revoked && !expired,
    revoked,
    expired,
    loading: enabled && (l1 || (!!uid && l2)),
    /** KYC를 마치고 돌아왔을 때 다시 읽기 */
    refetch: () => {
      void r1().then(() => r2())
    },
  }
}

export type AttestationInfo = ReturnType<typeof useAttestation>
