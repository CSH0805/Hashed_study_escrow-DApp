import { useAccount, useReadContract, useReadContracts } from 'wagmi'
import { MARKET_ADDRESS } from '../../config/network'
import { marketAbi } from '../../contracts/generated'

/** [읽기] 내가 구매 요청을 보낸 판매글 (getRequestedListingIds → 글마다 getListing + getReservation) */
export function useMyRequests() {
  const { address } = useAccount()
  const base = { address: MARKET_ADDRESS, abi: marketAbi } as const
  const { data: ids } = useReadContract({
    ...base,
    functionName: 'getRequestedListingIds',
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  })
  const sortedIds = [...(ids ?? [])].reverse()
  const { data } = useReadContracts({
    contracts: sortedIds.flatMap(
      (id) =>
        [
          { ...base, functionName: 'getListing', args: [id] },
          { ...base, functionName: 'getReservation', args: [id] },
        ] as const,
    ),
    query: { enabled: sortedIds.length > 0 },
  })
  const items = sortedIds.flatMap((_, i) => {
    const l = data?.[i * 2]
    const r = data?.[i * 2 + 1]
    if (l?.status !== 'success') return []
    const listing = l.result as Extract<typeof l.result, { seller: string }>
    const [buyer, payBy, active] = r?.status === 'success' ? (r.result as readonly [string, bigint, boolean]) : ['', 0n, false]
    return [{ ...listing, reservedUntil: active ? Number(payBy) : null, reservedForMe: active && buyer.toLowerCase() === address?.toLowerCase() }]
  })
  return { connected: !!address, items, count: sortedIds.length }
}
