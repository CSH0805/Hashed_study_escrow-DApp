import { useMutation } from '@tanstack/react-query'
import { api } from '../../shared/lib/api'
import { useServerSession } from '../auth/useServerSession'

/**
 * 판매글에서 "채팅하기": 서버에 로그인돼 있지 않으면 지갑 서명 로그인부터 하고, 채팅방을 연다(이미 있으면 그 방).
 * 판매자 주소는 서버가 체인의 판매글에서 직접 읽는다. 화면이 보낸 값을 믿지 않는다.
 */
export function useOpenChat(onOpened: (roomId: number) => void) {
  const session = useServerSession()
  return useMutation({
    mutationFn: async (listingId: bigint) => {
      if (!session.loggedIn) await session.login.mutateAsync()
      return api<{ roomId: number }>('/chats', { method: 'POST', body: { listingId: listingId.toString() } })
    },
    onSuccess: ({ roomId }) => onOpened(roomId),
  })
}
