// 인덱서가 모아 둔 판매글을 빠르게 찾아 주는 API (로그인 불필요, 읽기만)
//
//   GET /listings?q=키보드&status=active&limit=30&before=12   피드·검색 (최신순, before로 다음 페이지)
//   GET /users/:address/stats                                  거래 기록 (판매 완료·구매 완료 횟수) → 매너 정보의 근거
//
// 화면은 서버가 꺼져 있으면 체인을 직접 읽는다. 서버는 "빠르게 보여 주기"용이고, 원본은 체인이다.
import type { FastifyInstance } from 'fastify'
import { isAddress } from 'viem'
import { config } from '../config.ts'
import { db } from '../db/pool.ts'

type Row = {
  id: number
  seller: string
  price: string
  title: string
  description: string
  image_uri: string
  status: number
  deal_id: number
  created_at: number
  reserved_buyer: string | null
  reserved_until: number | null
}

export async function listingRoutes(app: FastifyInstance) {
  app.get<{ Querystring: { q?: string; status?: string; limit?: string; before?: string } }>('/listings', async (req) => {
    const where = ['chain_id = ?', 'market = ?']
    const args: (string | number)[] = [config.chain.id, config.market]
    if (req.query.status === 'active') where.push('status = 0')
    // 제목 검색: 띄어쓰기로 나눈 단어가 모두 들어 있어야 (설명은 검색하지 않음)
    for (const word of (req.query.q ?? '').trim().split(/\s+/).filter(Boolean).slice(0, 5)) {
      where.push("title LIKE CONCAT('%', ?, '%')")
      args.push(word.replace(/[\\%_]/g, (c) => `\\${c}`)) // LIKE의 특수문자는 글자 그대로 찾게
    }
    if (req.query.before && /^\d+$/.test(req.query.before)) {
      where.push('id < ?')
      args.push(req.query.before)
    }
    const limit = Math.min(Math.max(Number(req.query.limit) || 30, 1), 100)
    // 예약 정보(수락된 구매자, 결제 기한)를 함께. 기한이 지난 예약은 빼고 돌려준다
    const [rows] = await db.query(
      `SELECT l.id, l.seller, l.price, l.title, l.description, l.image_uri, l.status, l.deal_id, l.created_at,
              IF(r.pay_by >= UNIX_TIMESTAMP(), r.buyer, NULL) AS reserved_buyer,
              IF(r.pay_by >= UNIX_TIMESTAMP(), r.pay_by, NULL) AS reserved_until
         FROM listings l
         LEFT JOIN listing_reservations r ON r.chain_id = l.chain_id AND r.market = l.market AND r.listing_id = l.id
        WHERE ${where.map((w) => w.replace(/^(chain_id|market|status|title|id) /, 'l.$1 ')).join(' AND ')}
        ORDER BY l.id DESC LIMIT ${limit}`,
      args,
    )
    const [state] = await db.execute('SELECT last_block FROM indexer_state WHERE chain_id = ? AND market = ?', [config.chain.id, config.market])
    return {
      listings: (rows as Row[]).map((r) => ({ ...r, price: String(r.price) })),
      indexedBlock: (state as { last_block: number }[])[0]?.last_block ?? null,
    }
  })

  app.get<{ Params: { address: string } }>('/users/:address/stats', async (req, reply) => {
    if (!isAddress(req.params.address)) return reply.code(400).send({ error: '주소 형식이 아니에요.' })
    const a = req.params.address
    const [rows] = await db.execute(
      `SELECT
         SUM(seller = ? AND status = 1) AS sold,
         SUM(buyer = ? AND status = 1) AS bought,
         SUM(seller = ? AND status = 2) AS refunded_as_seller
       FROM deals WHERE chain_id = ? AND market = ?`,
      [a, a, a, config.chain.id, config.market],
    )
    const r = (rows as { sold: string | null; bought: string | null; refunded_as_seller: string | null }[])[0]
    return { sold: Number(r?.sold ?? 0), bought: Number(r?.bought ?? 0), refundedAsSeller: Number(r?.refunded_as_seller ?? 0) }
  })
}
