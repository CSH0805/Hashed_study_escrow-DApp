import { useAccount } from 'wagmi'
import { SERVER_ENABLED } from '../../config/network'
import { LISTING, sameAddress } from '../../shared/lib/dealStatus'
import { toKoreanError } from '../../shared/lib/errors'
import type { Listing } from '../listings/useListings'
import { useOpenChat } from './useOpenChat'

/** 판매글 상세의 "판매자와 채팅하기". 판매자 본인이거나 판매가 끝난 글에는 안 보인다 */
export function ChatButton({ listing, onOpened }: { listing: Listing; onOpened: (roomId: number) => void }) {
  const { address } = useAccount()
  const open = useOpenChat(onOpened)
  const ended = listing.status === LISTING.Sold || listing.status === LISTING.Cancelled
  if (!SERVER_ENABLED || !address || sameAddress(address, listing.seller) || ended) return null

  return (
    <>
      <button className="block chat-button" disabled={open.isPending} onClick={() => open.mutate(listing.id)}>
        {open.isPending ? '여는 중… (처음이면 MetaMask 서명)' : '💬 판매자와 채팅하기'}
      </button>
      {open.error && <p className="error small">{toKoreanError(open.error)}</p>}
    </>
  )
}
