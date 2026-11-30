import { EmptyState } from '../../shared/ui/EmptyState'
import { LoginGate } from '../auth/LoginGate'
import { useServerSession } from '../auth/useServerSession'
import { ChatListItem } from './ChatListItem'
import { useChatRooms } from './useChatRooms'

/** "채팅" 탭: 내 채팅방 목록. 채팅은 서버(Node.js + MySQL)에 저장된다. 체인에 올리지 않는다 */
export function ChatListScreen({ onOpen }: { onOpen: (roomId: number) => void }) {
  return (
    <section className="card">
      <h2>채팅</h2>
      <LoginGate>
        <ChatList onOpen={onOpen} />
      </LoginGate>
    </section>
  )
}

function ChatList({ onOpen }: { onOpen: (roomId: number) => void }) {
  const { loggedIn, logout } = useServerSession()
  const { data: rooms, isLoading, error } = useChatRooms(loggedIn)

  if (isLoading) return <p className="muted small">불러오는 중…</p>
  if (error) return <p className="error small">{error.message}</p>
  return (
    <>
      {!rooms?.length ? (
        <EmptyState icon="💬">아직 채팅이 없어요. 판매글에서 "판매자와 채팅하기"를 눌러 보세요.</EmptyState>
      ) : (
        <ul className="feed">
          {rooms.map((r) => (
            <ChatListItem key={r.id} room={r} onOpen={() => onOpen(r.id)} />
          ))}
        </ul>
      )}
      <button className="ghost" onClick={() => logout.mutate()}>
        채팅 로그아웃
      </button>
    </>
  )
}
