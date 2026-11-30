import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../shared/lib/api'
import type { ChatMessage } from './types'
import { appendMessage } from './useChatRoom'

/** 메시지 보내기. 서버가 저장한 뒤 상대에게는 WebSocket으로 바로 전달된다 */
export function useSendMessage(roomId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: string) => api<{ message: ChatMessage }>(`/chats/${roomId}/messages`, { method: 'POST', body: { body } }),
    onSuccess: ({ message }) => {
      qc.setQueryData(['server', 'chat', roomId], (d: Parameters<typeof appendMessage>[0]) => appendMessage(d, message))
      void qc.invalidateQueries({ queryKey: ['server', 'chats'] }) // 목록의 마지막 메시지 갱신
    },
  })
}
