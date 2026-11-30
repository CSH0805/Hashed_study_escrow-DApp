import { useState } from 'react'
import { useChainNow } from '../../shared/hooks/useChainNow'
import { LISTING } from '../../shared/lib/dealStatus'
import { EmptyState } from '../../shared/ui/EmptyState'
import { Tag } from '../../shared/ui/Tag'
import { ListingCard } from './ListingCard'
import { SearchBar } from './SearchBar'
import { searchByTitle } from './searchByTitle'
import { useListings } from './useListings'

/** 홈: 판매글 피드. 판매자가 올린 물건을 보고 구매자가 고른다 */
export function FeedScreen({ onOpen, onSell }: { onOpen: (id: bigint) => void; onSell: () => void }) {
  const { listings, loading } = useListings()
  const { now } = useChainNow()
  const [onlyActive, setOnlyActive] = useState(true)
  const [query, setQuery] = useState('')

  const byStatus = onlyActive ? listings.filter((l) => l.status === LISTING.Active) : listings
  const shown = searchByTitle(byStatus, query)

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
      </div>

      {loading ? (
        <p className="muted small">불러오는 중…</p>
      ) : shown.length === 0 ? (
        <EmptyState icon={query ? '🔍' : '🥕'}>
          {listings.length === 0
            ? '아직 판매글이 없어요. 첫 물건을 올려 보세요!'
            : query
              ? `"${query.trim()}"이(가) 제목에 들어간 ${onlyActive ? '판매중인 ' : ''}글이 없어요.`
              : '판매중인 물건이 없어요.'}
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
