import { useReadContract } from 'wagmi'
import { MARKET_ADDRESS } from '../../config/network'
import { marketAbi } from '../../contracts/generated'

/** [읽기] getListing(id) — 판매글 하나 */
export function useListing(id: bigint) {
  const { data: listing, error } = useReadContract({ address: MARKET_ADDRESS, abi: marketAbi, functionName: 'getListing', args: [id] })
  return { listing, error }
}
