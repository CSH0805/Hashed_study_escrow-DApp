/** 서버가 돌려주는 채팅 데이터 모양 (server/src/routes/chat.ts) */
export type ChatRoom = {
  id: number
  listing_id: number
  buyer: string
  seller: string
  created_at: string
  last_body?: string | null
  last_sender?: string | null
  last_at?: string | null
}

export type ChatMessage = { id: number; room_id: number; sender: string; body: string; created_at: string }
