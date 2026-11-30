import { useQuery } from '@tanstack/react-query'
import { api } from '../../shared/lib/api'
import type { ChatRoom } from './types'

/** 내 채팅방 목록 (구매 희망자로서·판매자로서). 새 방이 생겼는지 10초마다 다시 확인 */
export function useChatRooms(enabled: boolean) {
  return useQuery({
    queryKey: ['server', 'chats'],
    queryFn: () => api<{ rooms: ChatRoom[] }>('/chats').then((r) => r.rooms),
    enabled,
    refetchInterval: 10_000,
  })
}
