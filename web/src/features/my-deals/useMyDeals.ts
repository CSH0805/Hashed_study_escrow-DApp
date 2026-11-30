import { useAccount, useReadContract, useReadContracts } from 'wagmi'
import { MARKET_ADDRESS } from '../../config/network'
import { marketAbi } from '../../contracts/generated'

export type DealSide = 'buyer' | 'seller'

/**
 * 내가 구매자(또는 판매자)인 거래 목록. 전부 [읽기](view 함수)라 가스도 서명도 필요 없다.
 *   ① getDealIdsByBuyer / getDealIdsBySeller 로 거래 번호 목록
 *   ② 번호마다 getDeal(id)            (multicall로 한꺼번에)
 *   ③ 거래마다 getListing(listingId)  → 물건 제목·사진
 * 블록체인에는 "WHERE buyer = 나" 같은 검색이 없어서, 컨트랙트가 미리 만들어 둔 주소별 번호 목록을 이용한다.
 */
export function useMyDeals(side: DealSide) {
  const { address } = useAccount()

  const { data: ids } = useReadContract({
    address: MARKET_ADDRESS,
    abi: marketAbi,
    functionName: side === 'buyer' ? 'getDealIdsByBuyer' : 'getDealIdsBySeller',
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  })
  const sortedIds = [...(ids ?? [])].reverse() // 최신 거래가 위로

  const { data: dealResults } = useReadContracts({
    contracts: sortedIds.map((id) => ({ address: MARKET_ADDRESS, abi: marketAbi, functionName: 'getDeal', args: [id] }) as const),
    query: { enabled: sortedIds.length > 0 },
  })
  const deals = sortedIds.map((id, i) => ({ id, deal: dealResults?.[i]?.result }))

  const { data: listingResults } = useReadContracts({
    contracts: deals.map(
      ({ deal }) => ({ address: MARKET_ADDRESS, abi: marketAbi, functionName: 'getListing', args: [deal?.listingId ?? 0n] }) as const,
    ),
    query: { enabled: deals.length > 0 && deals.every((d) => d.deal) },
  })

  return {
    connected: !!address,
    items: deals.map((d, i) => ({ ...d, listing: listingResults?.[i]?.result })),
  }
}

export type MyDealItem = ReturnType<typeof useMyDeals>['items'][number]
