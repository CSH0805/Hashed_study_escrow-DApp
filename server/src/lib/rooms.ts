// 채팅방 조회와 권한 확인 (구매 희망자와 판매자, 두 사람만 들어올 수 있다)
import type { Address } from 'viem'
import { db } from '../db/pool.ts'

export type Room = {
  id: number
  listing_id: number
  buyer: string
  seller: string
  created_at: Date
}

export async function getRoom(id: number): Promise<Room | null> {
  const [rows] = await db.execute('SELECT id, listing_id, buyer, seller, created_at FROM chat_rooms WHERE id = ?', [id])
  return (rows as Room[])[0] ?? null
}

export const isMember = (room: Room, address: Address) =>
  room.buyer.toLowerCase() === address.toLowerCase() || room.seller.toLowerCase() === address.toLowerCase()

export type Message = { id: number; room_id: number; sender: string; body: string; created_at: Date }

export async function addMessage(roomId: number, sender: Address, body: string): Promise<Message> {
  const [res] = await db.execute('INSERT INTO messages (room_id, sender, body) VALUES (?, ?, ?)', [roomId, sender, body])
  const id = (res as { insertId: number }).insertId
  const [rows] = await db.execute('SELECT id, room_id, sender, body, created_at FROM messages WHERE id = ?', [id])
  return (rows as Message[])[0]
}

/** 메시지 내용 검사: 앞뒤 공백 제거 후 1~1000자 */
export function cleanBody(body: unknown): string | null {
  if (typeof body !== 'string') return null
  const t = body.trim()
  return t.length >= 1 && t.length <= 1000 ? t : null
}
