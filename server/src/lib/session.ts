// 로그인 세션: 지갑 서명으로 로그인하면 무작위 토큰을 주고, DB에는 그 해시만 저장한다.
//
// 토큰을 전달하는 길은 두 가지:
//   ① Authorization: Bearer <토큰> 헤더 — 웹(vercel.app)과 서버가 다른 사이트일 때. 브라우저가 다른 사이트 쿠키를
//      막는 추세라, 배포 환경에서는 이 방식을 쓴다. 웹은 토큰을 localStorage에 보관한다
//      (주의: 화면에 악성 스크립트가 들어오면 읽힐 수 있다 → 남의 글을 HTML로 그리지 않는 등 XSS를 막아야 함)
//   ② httpOnly 쿠키 — 같은 사이트(localhost)에서 개발할 때. 자바스크립트가 못 읽어 더 안전하다
// WebSocket은 헤더를 붙일 수 없어서 주소 뒤 ?token= 으로 받는다.
import { createHash, randomBytes } from 'node:crypto'
import type { FastifyReply, FastifyRequest } from 'fastify'
import { getAddress, type Address } from 'viem'
import { db } from '../db/pool.ts'

export const SESSION_COOKIE = 'md_session'
const SESSION_DAYS = 7

const hash = (token: string) => createHash('sha256').update(token).digest('hex')

export async function createSession(reply: FastifyReply, address: Address): Promise<string> {
  const token = randomBytes(32).toString('base64url')
  const expires = new Date(Date.now() + SESSION_DAYS * 86400_000)
  await db.execute('INSERT INTO sessions (token_hash, address, expires_at) VALUES (?, ?, ?)', [hash(token), address, expires])
  reply.setCookie(SESSION_COOKIE, token, {
    httpOnly: true, // 화면의 자바스크립트가 읽지 못하게 (토큰 탈취 방지)
    sameSite: 'lax', // 다른 사이트에서 보낸 요청에는 안 붙게
    secure: false, // localhost 개발용. 배포할 때는 https + true
    path: '/',
    expires,
  })
  return token
}

/** 요청에서 토큰 꺼내기: 헤더 → 주소의 ?token= (WebSocket) → 쿠키 순서 */
function tokenOf(req: FastifyRequest): string | undefined {
  const auth = req.headers.authorization
  if (auth?.startsWith('Bearer ')) return auth.slice(7)
  const q = (req.query as { token?: string } | undefined)?.token
  if (q) return q
  return req.cookies[SESSION_COOKIE]
}

/** 토큰으로 로그인한 지갑 주소를 찾는다. 없거나 만료면 null */
export async function getSessionAddress(req: FastifyRequest): Promise<Address | null> {
  const token = tokenOf(req)
  if (!token) return null
  const [rows] = await db.execute('SELECT address FROM sessions WHERE token_hash = ? AND expires_at > NOW()', [hash(token)])
  const row = (rows as { address: string }[])[0]
  return row ? getAddress(row.address) : null
}

export async function destroySession(req: FastifyRequest, reply: FastifyReply) {
  const token = tokenOf(req)
  if (token) await db.execute('DELETE FROM sessions WHERE token_hash = ?', [hash(token)])
  reply.clearCookie(SESSION_COOKIE, { path: '/' })
}

/** 로그인이 필요한 API 앞에 쓴다. 로그인 안 했으면 401로 끝낸다 */
export async function requireAuth(req: FastifyRequest, reply: FastifyReply): Promise<Address | undefined> {
  const address = await getSessionAddress(req)
  if (!address) {
    await reply.code(401).send({ error: '로그인이 필요해요. 지갑 서명으로 로그인해 주세요.' })
    return
  }
  return address
}
