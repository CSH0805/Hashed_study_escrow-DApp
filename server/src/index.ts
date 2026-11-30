// 마루 당근 서버 진입점: npm run dev  (http://localhost:8787)
//
// 원칙: 서버는 돈과 키를 절대 갖지 않는다. 돈·거래 상태는 체인이 진실이고,
//       서버는 체인에 올리기 곤란한 것(로그인 세션, 채팅)만 맡는다. 서버가 멈춰도 맡긴 돈은 컨트랙트에 그대로 있다.
import Fastify from 'fastify'
import cookie from '@fastify/cookie'
import cors from '@fastify/cors'
import websocket from '@fastify/websocket'
import { config } from './config.ts'
import { realtime } from './realtime.ts'
import { authRoutes } from './routes/auth.ts'
import { chatRoutes } from './routes/chat.ts'

const app = Fastify({ logger: { level: 'info' } })

// 본문이 빈 JSON 요청(예: 로그아웃)도 받아 준다. Fastify 기본값은 빈 본문을 오류로 본다
app.removeContentTypeParser('application/json')
app.addContentTypeParser('application/json', { parseAs: 'string' }, (_req, body, done) => {
  try {
    done(null, body ? JSON.parse(body as string) : {})
  } catch (err) {
    ;(err as { statusCode?: number }).statusCode = 400
    done(err as Error, undefined)
  }
})

await app.register(cors, { origin: config.webOrigins, credentials: true }) // 웹(5173)에서 쿠키를 실어 부를 수 있게
await app.register(cookie)
await app.register(websocket)

app.get('/health', async () => ({ ok: true, chain: config.chain.name, market: config.market }))
await app.register(authRoutes)
await app.register(chatRoutes)
await app.register(realtime)

await app.listen({ port: config.port, host: '127.0.0.1' })
console.log(`🥕 마루 당근 서버: http://localhost:${config.port} (${config.chain.name}, Market ${config.market})`)
