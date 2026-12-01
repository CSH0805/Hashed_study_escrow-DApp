import { useChainNow } from '../../shared/hooks/useChainNow'
import { EmptyState } from '../../shared/ui/EmptyState'
import { ListingCard } from '../listings/ListingCard'
import { useMyRequests } from './useMyRequests'

/** 내가 구매 요청을 보낸 판매글. 판매자가 나를 고른 글은 맨 위에 "결제 기다리는 중"으로 */
export function MyRequests({ onOpen }: { onOpen: (id: bigint) => void }) {
  const { connected, items, count } = useMyRequests()
  const { now } = useChainNow()

  if (!connected) return <EmptyState icon="👛">지갑을 연결하면 목록이 보여요.</EmptyState>
  if (count === 0) return <EmptyState icon="🙋">아직 구매 요청한 글이 없어요. 마음에 드는 글에서 "구매 요청하기"를 눌러 보세요.</EmptyState>
  const sorted = [...items].sort((a, b) => Number(b.reservedForMe) - Number(a.reservedForMe))
  return (
    <>
      {sorted.some((i) => i.reservedForMe && (i.reservedUntil ?? 0) > now) && (
        <p className="reserve-note small">🎉 판매자가 나를 고른 글이 있어요. 기한 안에 들어가서 "결제하기"를 눌러 주세요.</p>
      )}
      <ul className="feed">
        {sorted.map((l) => (
          <ListingCard key={l.id.toString()} listing={l} now={now} onOpen={() => onOpen(l.id)} />
        ))}
      </ul>
    </>
  )
}
