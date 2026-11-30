import { useAccount } from 'wagmi'
import { sameAddress } from '../../shared/lib/dealStatus'
import { shortAddress } from '../../shared/lib/format'
import { Thumb } from '../../shared/ui/Thumb'
import { useListing } from '../listing-detail/useListing'
import type { ChatRoom } from './types'

/** 채팅 목록 한 줄: [물건 사진 | 상대방 · 물건 제목 · 마지막 메시지] */
export function ChatListItem({ room, onOpen }: { room: ChatRoom; onOpen: () => void }) {
  const { address } = useAccount()
  const { listing } = useListing(BigInt(room.listing_id)) // 물건 제목·사진은 체인에서
  const iAmSeller = sameAddress(address, room.seller)
  const other = iAmSeller ? room.buyer : room.seller

  return (
    <li>
      <button className="feed-item" onClick={onOpen}>
        <Thumb uri={listing?.imageURI} />
        <div className="feed-body">
          <div className="feed-title">
            {iAmSeller ? '구매 희망자' : '판매자'} <span className="mono small">{shortAddress(other)}</span>
          </div>
          <div className="feed-meta">{listing?.title ?? `판매글 #${room.listing_id}`}</div>
          <div className="chat-preview">{room.last_body ?? '아직 메시지가 없어요'}</div>
        </div>
      </button>
    </li>
  )
}
