import { useAccount, useReadContract, useReadContracts } from 'wagmi'
import { MARKET_ADDRESS } from '../../config/network'
import { marketAbi } from '../../contracts/generated'

/** [읽기] 내가 올린 판매글 목록 (getListingIdsBySeller → getListing) */
export function useMyListings() {
  const { address } = useAccount()
  const { data: ids } = useReadContract({
    address: MARKET_ADDRESS,
    abi: marketAbi,
    functionName: 'getListingIdsBySeller',
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  })
  const sortedIds = [...(ids ?? [])].reverse()
  const { data } = useReadContracts({
    contracts: sortedIds.map((id) => ({ address: MARKET_ADDRESS, abi: marketAbi, functionName: 'getListing', args: [id] }) as const),
    query: { enabled: sortedIds.length > 0 },
  })
  return { connected: !!address, listings: (data ?? []).flatMap((r) => (r.status === 'success' ? [r.result] : [])), count: sortedIds.length }
}
