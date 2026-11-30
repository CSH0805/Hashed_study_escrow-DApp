// 채팅 API. 모두 로그인(지갑 서명)이 필요하다.
//
//   POST /chats                  { listingId }  판매글에 대한 내 채팅방 열기 (이미 있으면 그 방)
//   GET  /chats                  내 채팅방 목록 (구매 희망자로서, 판매자로서)
//   GET  /chats/:id              채팅방 정보 + 메시지 (구성원만)
//   POST /chats/:id/messages     { body }       메시지 보내기 (구성원만) → 실시간으로 상대에게 전달
//
// 판매자 주소는 사용자가 보낸 값이 아니라 체인의 판매글에서 읽는다. (서버를 속여 남의 방에 끼어들 수 없게)
import type { FastifyInstance } from 'fastify'
import { config } from '../config.ts'
import { db } from '../db/pool.ts'
import { getListing } from '../lib/chain.ts'
import { addMessage, cleanBody, getRoom, isMember } from '../lib/rooms.ts'
import { requireAuth } from '../lib/session.ts'
import { broadcast } from '../realtime.ts'

export async function chatRoutes(app: FastifyInstance) {
  app.post<{ Body: { listingId?: number | string } }>('/chats', async (req, reply) => {
    const me = await requireAuth(req, reply)
    if (!me) return
    const raw = req.body?.listingId
    if (raw === undefined || !/^\d+$/.test(String(raw))) return reply.code(400).send({ error: 'listingId가 필요해요.' })

    const listing = await getListing(BigInt(raw))
    if (!listing) return reply.code(404).send({ error: '존재하지 않는 판매글이에요.' })
    if (listing.seller.toLowerCase() === me.toLowerCase())
      return reply.code(400).send({ error: '내 판매글에는 채팅을 시작할 수 없어요. 구매 희망자가 먼저 말을 걸어요.' })

    await db.execute(
      'INSERT IGNORE INTO chat_rooms (chain_id, market, listing_id, buyer, seller) VALUES (?, ?, ?, ?, ?)',
      [config.chain.id, config.market, String(raw), me, listing.seller],
    )
    const [rows] = await db.execute(
      'SELECT id FROM chat_rooms WHERE chain_id = ? AND market = ? AND listing_id = ? AND buyer = ?',
      [config.chain.id, config.market, String(raw), me],
    )
    return { roomId: (rows as { id: number }[])[0].id }
  })

  app.get('/chats', async (req, reply) => {
    const me = await requireAuth(req, reply)
    if (!me) return
    // 방마다 마지막 메시지를 함께 (목록에서 미리보기)
    const [rows] = await db.execute(
      `SELECT r.id, r.listing_id, r.buyer, r.seller, r.created_at,
              m.body AS last_body, m.sender AS last_sender, m.created_at AS last_at
         FROM chat_rooms r
         LEFT JOIN messages m ON m.id = (SELECT MAX(id) FROM messages WHERE room_id = r.id)
        WHERE r.chain_id = ? AND r.market = ? AND (r.buyer = ? OR r.seller = ?)
        ORDER BY COALESCE(m.created_at, r.created_at) DESC`,
      [config.chain.id, config.market, me, me],
    )
    return { rooms: rows }
  })

  app.get<{ Params: { id: string } }>('/chats/:id', async (req, reply) => {
    const me = await requireAuth(req, reply)
    if (!me) return
    const room = await getRoom(Number(req.params.id))
    if (!room || !isMember(room, me)) return reply.code(404).send({ error: '채팅방을 찾을 수 없어요.' })
    const [messages] = await db.execute(
      'SELECT id, room_id, sender, body, created_at FROM messages WHERE room_id = ? ORDER BY id ASC LIMIT 500',
      [room.id],
    )
    return { room, messages }
  })

  app.post<{ Params: { id: string }; Body: { body?: string } }>('/chats/:id/messages', async (req, reply) => {
    const me = await requireAuth(req, reply)
    if (!me) return
    const room = await getRoom(Number(req.params.id))
    if (!room || !isMember(room, me)) return reply.code(404).send({ error: '채팅방을 찾을 수 없어요.' })
    const body = cleanBody(req.body?.body)
    if (!body) return reply.code(400).send({ error: '메시지는 1~1000자로 입력해 주세요.' })

    const message = await addMessage(room.id, me, body)
    broadcast(room.id, message)
    return { message }
  })
}
