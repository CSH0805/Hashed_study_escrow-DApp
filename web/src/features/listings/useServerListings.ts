import { useQuery } from '@tanstack/react-query'
import type { Address } from 'viem'
import { api } from '../../shared/lib/api'
import type { FeedListing } from './ListingCard'

type Row = {
  id: number
  seller: string
  price: string
  title: string
  description: string
  image_uri: string
  status: number
  deal_id: number
  created_at: number
  reserved_until: number | null
}

/** 서버 행(DB) → 화면이 쓰는 판매글 모양(체인에서 읽은 것과 같게) */
const toListing = (r: Row): FeedListing => ({
  id: BigInt(r.id),
  seller: r.seller as Address,
  price: BigInt(r.price),
  title: r.title,
  description: r.description,
  imageURI: r.image_uri,
  status: r.status,
  dealId: BigInt(r.deal_id),
  createdAt: BigInt(r.created_at),
  reservedUntil: r.reserved_until,
})

/**
 * 서버 인덱서가 모아 둔 판매글 (검색은 서버 DB에서).
 * 서버가 꺼져 있으면 error가 나고, 화면은 체인을 직접 읽는 방식으로 바꾼다.
 */
export function useServerListings(onlyActive: boolean, query: string, enabled = true) {
  const params = new URLSearchParams({ limit: '100' })
  if (onlyActive) params.set('status', 'active')
  if (query.trim()) params.set('q', query.trim())
  return useQuery({
    queryKey: ['server', 'listings', onlyActive, query.trim()],
    queryFn: () =>
      api<{ listings: Row[]; indexedBlock: number | null }>(`/listings?${params}`).then((d) => ({
        listings: d.listings.map(toListing),
        indexedBlock: d.indexedBlock,
      })),
    retry: false,
    enabled,
    refetchInterval: 5_000, // 새 판매글·상태 변화를 몇 초 안에 반영
    placeholderData: (prev) => prev, // 검색어를 바꾸는 동안 목록이 깜빡이지 않게
  })
}
