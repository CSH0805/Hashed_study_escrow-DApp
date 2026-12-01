// 지갑 서명 로그인 (Sign-In with Ethereum, EIP-4361)
//
//   ① GET  /auth/nonce   서버가 일회용 숫자(nonce)를 준다
//   ② 웹이 "localhost:5173 에 0x… 로 로그인합니다 / Nonce: …" 문장을 만들어 MetaMask로 서명 (가스 없음, 트랜잭션 아님)
//   ③ POST /auth/verify  서버가 서명에서 주소를 계산해 문장의 주소와 같은지, nonce가 진짜인지, 도메인·체인이 맞는지 확인
//   ④ 통과하면 세션 쿠키 발급 → 이후 채팅 API에서 "이 사람이 정말 그 지갑 주인"으로 믿는다
//
// 비밀번호가 없다. 개인키를 가진 사람만 서명할 수 있다는 점이 로그인의 근거다. (permit 서명과 같은 원리)
import type { FastifyInstance } from 'fastify'
import { getAddress, type Hex } from 'viem'
import { generateSiweNonce, parseSiweMessage } from 'viem/siwe'
import { allowedDomains, config } from '../config.ts'
import { db } from '../db/pool.ts'
import { publicClient } from '../lib/chain.ts'
import { createSession, destroySession, getSessionAddress } from '../lib/session.ts'

const NONCE_TTL_MIN = 10

export async function authRoutes(app: FastifyInstance) {
  app.get('/auth/nonce', async () => {
    const nonce = generateSiweNonce()
    await db.execute('INSERT INTO auth_nonces (nonce) VALUES (?)', [nonce])
    return { nonce }
  })

  app.post<{ Body: { message?: string; signature?: string } }>('/auth/verify', async (req, reply) => {
    const { message, signature } = req.body ?? {}
    if (!message || !signature) return reply.code(400).send({ error: 'message와 signature가 필요해요.' })

    const parsed = parseSiweMessage(message)
    if (!parsed.address || !parsed.nonce) return reply.code(400).send({ error: '로그인 문장 형식이 올바르지 않아요.' })
    if (!parsed.domain || !allowedDomains.includes(parsed.domain))
      return reply.code(400).send({ error: `허용되지 않은 사이트(${parsed.domain})에서 만든 서명이에요.` })
    if (parsed.chainId !== config.chain.id) return reply.code(400).send({ error: `체인이 달라요. ${config.chain.name}에서 서명해 주세요.` })

    // nonce는 한 번만 쓸 수 있다: 지우는 데 성공한 요청만 통과 (동시에 두 번 보내도 하나만 성공)
    const [del] = await db.execute(
      `DELETE FROM auth_nonces WHERE nonce = ? AND created_at > (NOW() - INTERVAL ${NONCE_TTL_MIN} MINUTE)`,
      [parsed.nonce],
    )
    if ((del as { affectedRows: number }).affectedRows !== 1)
      return reply.code(400).send({ error: '만료됐거나 이미 쓴 로그인 요청이에요. 다시 시도해 주세요.' })

    // 서명 검증: 일반 지갑(EOA)은 ecrecover, 스마트 지갑은 ERC-1271까지 viem이 처리
    const ok = await publicClient.verifySiweMessage({ message, signature: signature as Hex })
    if (!ok) return reply.code(401).send({ error: '서명이 올바르지 않아요.' })

    const address = getAddress(parsed.address)
    const token = await createSession(reply, address)
    return { address, token } // 쿠키와 함께, 다른 사이트에서 쓰는 화면을 위해 토큰도 돌려준다
  })

  app.get('/auth/me', async (req) => ({ address: await getSessionAddress(req) }))

  app.post('/auth/logout', async (req, reply) => {
    await destroySession(req, reply)
    return { ok: true }
  })
}
