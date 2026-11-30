import { useState } from 'react'
import { useChainNow } from '../../shared/hooks/useChainNow'
import { useDebounced } from '../../shared/hooks/useDebounced'
import { useServerHealth } from '../../shared/hooks/useServerHealth'
import { LISTING } from '../../shared/lib/dealStatus'
import { EmptyState } from '../../shared/ui/EmptyState'
import { Tag } from '../../shared/ui/Tag'
import { ListingCard } from './ListingCard'
import { SearchBar } from './SearchBar'
import { searchByTitle } from './searchByTitle'
import { useListings } from './useListings'
import { useServerListings } from './useServerListings'

/**
 * 홈: 판매글 피드. 판매자가 올린 물건을 보고 구매자가 고른다.
 *   서버가 켜져 있으면 → 서버 인덱서(MySQL)에서 목록·제목 검색 (글이 많아도 빠름)
 *   서버가 꺼져 있으면 → 체인을 직접 읽고 브라우저에서 거름 (느리지만 서버 없이도 동작)
 * 어느 쪽이든 원본은 체인이다. 판매글 상세·결제는 항상 체인에서 다시 읽는다.
 */
export function FeedScreen({ onOpen, onSell }: { onOpen: (id: bigint) => void; onSell: () => void }) {
  const { now } = useChainNow()
  const [onlyActive, setOnlyActive] = useState(true)
  const [query, setQuery] = useState('')
  const q = useDebounced(query)

  const health = useServerHealth()
  const server = useServerListings(onlyActive, q, health.usable)
  const useServer = health.usable && !server.isError
  const chain = useListings(!useServer) // 서버가 안 될 때만 체인에서 전부 읽는다

  const shown = useServer
    ? (server.data?.listings ?? [])
    : searchByTitle(onlyActive ? chain.listings.filter((l) => l.status === LISTING.Active) : chain.listings, query)
  const loading = health.loading || (useServer ? server.isLoading : chain.loading)

  return (
    <section className="card">
      <h2>
        우리 동네 판매글 <Tag kind="read" />
      </h2>
      <SearchBar value={query} onChange={setQuery} />
      <div className="chips">
        <button className={onlyActive ? 'chip active' : 'chip'} onClick={() => setOnlyActive(true)}>
          판매중만
        </button>
        <button className={!onlyActive ? 'chip active' : 'chip'} onClick={() => setOnlyActive(false)}>
          전체
        </button>
        <span className="source muted small" title={useServer ? '서버가 체인 이벤트를 모아 둔 사본에서 읽어요' : '서버 없이 체인에서 직접 읽어요'}>
          {useServer ? `⚡ 서버 인덱서${server.data?.indexedBlock ? ` · 블록 #${server.data.indexedBlock}` : ''}` : '⛓ 체인 직접 조회'}
        </span>
      </div>

      {loading ? (
        <p className="muted small">불러오는 중…</p>
      ) : shown.length === 0 ? (
        <EmptyState icon={query ? '🔍' : '🥕'}>
          {query ? `"${query.trim()}"이(가) 제목에 들어간 ${onlyActive ? '판매중인 ' : ''}글이 없어요.` : '판매중인 물건이 없어요. 첫 물건을 올려 보세요!'}
        </EmptyState>
      ) : (
        <ul className="feed">
          {shown.map((l) => (
            <ListingCard key={l.id.toString()} listing={l} now={now} onOpen={() => onOpen(l.id)} />
          ))}
        </ul>
      )}

      {/* 중고거래 앱의 "+ 글쓰기"처럼 오른쪽 아래에 떠 있는 버튼 */}
      <button className="fab" onClick={onSell}>
        + 글쓰기
      </button>
    </section>
  )
}
