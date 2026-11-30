// 실시간 채팅: WebSocket(/ws)
//
// HTTP는 "물어볼 때만 답하는" 방식이라, 상대가 보낸 메시지를 바로 받으려면 연결을 열어 두는 WebSocket을 쓴다.
//   ① 웹이 /ws 에 연결 (로그인 쿠키가 함께 감 → 누구인지 서버가 앎)
//   ② { type: 'join', roomId } 를 보내면, 그 방의 구성원인지 확인하고 구독
//   ③ 누군가 메시지를 보내면(POST /chats/:id/messages) 그 방을 구독 중인 연결에 바로 보내 준다
import type { FastifyInstance } from 'fastify'
import type { WebSocket } from 'ws'
import { getSessionAddress } from './lib/session.ts'
import { getRoom, isMember, type Message } from './lib/rooms.ts'

const subscribers = new Map<number, Set<WebSocket>>() // roomId → 연결들

export function broadcast(roomId: number, message: Message) {
  const payload = JSON.stringify({ type: 'message', message })
  for (const ws of subscribers.get(roomId) ?? []) {
    if (ws.readyState === ws.OPEN) ws.send(payload)
  }
}

export async function realtime(app: FastifyInstance) {
  app.get('/ws', { websocket: true }, async (socket, req) => {
    const address = await getSessionAddress(req)
    if (!address) {
      socket.send(JSON.stringify({ type: 'error', error: '로그인이 필요해요.' }))
      socket.close(4401, 'unauthorized')
      return
    }
    const joined = new Set<number>()

    socket.on('message', async (raw) => {
      let msg: { type?: string; roomId?: number }
      try {
        msg = JSON.parse(String(raw))
      } catch {
        return
      }
      if (msg.type === 'join' && typeof msg.roomId === 'number') {
        const room = await getRoom(msg.roomId)
        if (!room || !isMember(room, address)) {
          socket.send(JSON.stringify({ type: 'error', error: '이 채팅방에 들어갈 수 없어요.' }))
          return
        }
        if (!subscribers.has(room.id)) subscribers.set(room.id, new Set())
        subscribers.get(room.id)!.add(socket)
        joined.add(room.id)
        socket.send(JSON.stringify({ type: 'joined', roomId: room.id }))
      }
    })

    socket.on('close', () => {
      for (const id of joined) subscribers.get(id)?.delete(socket)
    })
  })
}
