import { useReadContract } from 'wagmi'
import { MARKET_ADDRESS } from '../../config/network'
import { marketAbi } from '../../contracts/generated'

/** [읽기] getDeal(id) — 거래 하나의 "지금 상태"와, 그 거래의 판매글 */
export function useDeal(id: bigint) {
  const { data: deal, error } = useReadContract({ address: MARKET_ADDRESS, abi: marketAbi, functionName: 'getDeal', args: [id] })
  const { data: listing } = useReadContract({
    address: MARKET_ADDRESS,
    abi: marketAbi,
    functionName: 'getListing',
    args: [deal?.listingId ?? 0n],
    query: { enabled: !!deal },
  })
  return { deal, listing, error }
}

export type Deal = NonNullable<ReturnType<typeof useDeal>['deal']>
