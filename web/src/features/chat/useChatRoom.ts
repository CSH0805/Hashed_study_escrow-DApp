import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { API_URL } from '../../config/network'
import { api, authToken } from '../../shared/lib/api'
import type { ChatMessage, ChatRoom } from './types'

type RoomData = { room: ChatRoom; messages: ChatMessage[] }

/** 메시지를 목록 끝에 붙인다 (같은 메시지가 HTTP 응답과 WebSocket으로 두 번 와도 한 번만) */
export function appendMessage(data: RoomData | undefined, m: ChatMessage): RoomData | undefined {
  if (!data || data.messages.some((x) => x.id === m.id)) return data
  return { ...data, messages: [...data.messages, m] }
}

/**
 * 채팅방 하나: 처음에는 HTTP로 지난 메시지를 읽고, 이후 새 메시지는 WebSocket으로 바로 받는다.
 * (HTTP는 물어볼 때만 답하니까, 상대 메시지를 바로 받으려면 연결을 열어 두는 WebSocket이 필요하다)
 */
export function useChatRoom(id: number) {
  const qc = useQueryClient()
  const key = ['server', 'chat', id]
  const query = useQuery({ queryKey: key, queryFn: () => api<RoomData>(`/chats/${id}`) })
  const [live, setLive] = useState(false)

  useEffect(() => {
    // WebSocket은 헤더를 못 붙여서 로그인 토큰을 주소 뒤에 붙인다 (로컬에서는 쿠키도 함께 간다)
    const t = authToken.get()
    const ws = new WebSocket(API_URL.replace(/^http/, 'ws') + '/ws' + (t ? `?token=${encodeURIComponent(t)}` : ''))
    ws.onopen = () => ws.send(JSON.stringify({ type: 'join', roomId: id }))
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data)
      if (msg.type === 'joined') setLive(true)
      if (msg.type === 'message') qc.setQueryData<RoomData>(['server', 'chat', id], (d) => appendMessage(d, msg.message))
    }
    ws.onclose = () => setLive(false)
    return () => ws.close()
  }, [id, qc])

  return { ...query, live }
}
