import { useAccount } from 'wagmi'
import { ScreenHeader } from '../../layout/ScreenHeader'
import { sameAddress } from '../../shared/lib/dealStatus'
import { formatCoin, shortAddress } from '../../shared/lib/format'
import { ListingBadge } from '../../shared/ui/StatusBadge'
import { Thumb } from '../../shared/ui/Thumb'
import { LoginGate } from '../auth/LoginGate'
import { useListing } from '../listing-detail/useListing'
import { MessageInput } from './MessageInput'
import { MessageList } from './MessageList'
import { useChatRoom } from './useChatRoom'
import { useSendMessage } from './useSendMessage'

type Props = { id: number; onBack: () => void; onOpenListing: (id: bigint) => void }

/** 채팅방: 위 [물건 요약 → 판매글], 가운데 말풍선, 아래 입력칸 */
export function ChatRoomScreen({ id, onBack, onOpenListing }: Props) {
  return (
    <section className="card screen chat-screen">
      <ScreenHeader title="채팅" onBack={onBack} />
      <LoginGate>
        <Room id={id} onOpenListing={onOpenListing} />
      </LoginGate>
    </section>
  )
}

function Room({ id, onOpenListing }: { id: number; onOpenListing: (id: bigint) => void }) {
  const { address } = useAccount()
  const { data, error, isLoading, live } = useChatRoom(id)
  const send = useSendMessage(id)
  const { listing } = useListing(BigInt(data?.room.listing_id ?? 0))

  if (isLoading) return <p className="muted small">불러오는 중…</p>
  if (error || !data) return <p className="error small">{error?.message ?? '채팅방을 찾을 수 없어요.'}</p>

  const iAmSeller = sameAddress(address, data.room.seller)
  const other = iAmSeller ? data.room.buyer : data.room.seller

  return (
    <>
      <div className="chat-with muted small">
        {iAmSeller ? '구매 희망자' : '판매자'} <span className="mono">{shortAddress(other)}</span>
        <span className={`live ${live ? 'on' : ''}`}>{live ? '● 실시간 연결' : '○ 연결 중…'}</span>
      </div>
      <button className="item-link" onClick={() => onOpenListing(BigInt(data.room.listing_id))}>
        <Thumb uri={listing?.imageURI} />
        <span>
          <span className="detail-title">
            {listing && <ListingBadge status={listing.status} />} {listing?.title ?? `판매글 #${data.room.listing_id}`}
          </span>
          <span className="small">{listing ? formatCoin(listing.price) : ''} · 판매글 보기 ›</span>
        </span>
      </button>
      <MessageList messages={data.messages} />
      {send.error && <p className="error small">{send.error.message}</p>}
      <MessageInput onSend={(b) => send.mutateAsync(b)} busy={send.isPending} />
    </>
  )
}
