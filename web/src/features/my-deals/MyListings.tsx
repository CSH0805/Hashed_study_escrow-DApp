import { useChainNow } from '../../shared/hooks/useChainNow'
import { EmptyState } from '../../shared/ui/EmptyState'
import { ListingCard } from '../listings/ListingCard'
import { useMyListings } from './useMyListings'

/** 내가 올린 판매글 목록 */
export function MyListings({ onOpen }: { onOpen: (id: bigint) => void }) {
  const { connected, listings, count } = useMyListings()
  const { now } = useChainNow()

  if (!connected) return <EmptyState icon="👛">지갑을 연결하면 목록이 보여요.</EmptyState>
  if (count === 0) return <EmptyState icon="🥕">아직 올린 판매글이 없어요.</EmptyState>
  return (
    <ul className="feed">
      {listings.map((l) => (
        <ListingCard key={l.id.toString()} listing={l} now={now} onOpen={() => onOpen(l.id)} />
      ))}
    </ul>
  )
}
