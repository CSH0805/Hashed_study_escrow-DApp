import { useReadContracts } from 'wagmi'
import { MARKET_ADDRESS } from '../../config/network'
import { marketAbi } from '../../contracts/generated'

/** [읽기] Market 설정값: 구매확정 기한(초)과 중재자 주소 */
export function useMarketConfig() {
  const { data } = useReadContracts({
    contracts: [
      { address: MARKET_ADDRESS, abi: marketAbi, functionName: 'confirmPeriod' },
      { address: MARKET_ADDRESS, abi: marketAbi, functionName: 'arbiter' },
    ],
  })
  return { confirmPeriod: data?.[0]?.result, arbiter: data?.[1]?.result }
}
