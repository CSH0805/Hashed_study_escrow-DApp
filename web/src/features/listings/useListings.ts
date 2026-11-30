import { useReadContract, useReadContracts } from 'wagmi'
import { MARKET_ADDRESS } from '../../config/network'
import { marketAbi } from '../../contracts/generated'

/**
 * [읽기] 전체 판매글 목록 (최신 글이 위로).
 *   ① nextListingId로 지금까지 만들어진 글 수를 알고
 *   ② 1번부터 그 번호까지 getListing을 한꺼번에(multicall) 읽는다
 * 글이 아주 많아지면 이렇게 전부 읽기 어렵다 → 6단계에서 서버 인덱서가 목록을 대신 모아 둔다.
 */
export function useListings(enabled = true) {
  const { data: nextId } = useReadContract({ address: MARKET_ADDRESS, abi: marketAbi, functionName: 'nextListingId', query: { enabled } })

  const count = nextId ? Number(nextId) - 1 : 0
  const ids = Array.from({ length: count }, (_, i) => BigInt(count - i)) // n, n-1, …, 1

  const { data, isLoading } = useReadContracts({
    contracts: ids.map((id) => ({ address: MARKET_ADDRESS, abi: marketAbi, functionName: 'getListing', args: [id] }) as const),
    query: { enabled: enabled && ids.length > 0 },
  })

  const listings = (data ?? []).flatMap((r) => (r.status === 'success' ? [r.result] : []))
  return { listings, loading: nextId === undefined || (ids.length > 0 && isLoading) }
}

export type Listing = ReturnType<typeof useListings>['listings'][number]
