// 마루 당근 서버 진입점: npm run dev  (http://localhost:8787)
//
// 원칙: 서버는 돈과 키를 절대 갖지 않는다. 돈·거래 상태는 체인이 진실이고,
//       서버는 체인에 올리기 곤란한 것(로그인 세션, 채팅)만 맡는다. 서버가 멈춰도 맡긴 돈은 컨트랙트에 그대로 있다.
import Fastify from 'fastify'
import cookie from '@fastify/cookie'
import cors from '@fastify/cors'
import websocket from '@fastify/websocket'
import multipart from '@fastify/multipart'
import fastifyStatic from '@fastify/static'
import { config } from './config.ts'
import { migrate } from './db/migrate.ts'
import { startIndexer } from './indexer.ts'
import { realtime } from './realtime.ts'
import { authRoutes } from './routes/auth.ts'
import { chatRoutes } from './routes/chat.ts'
import { listingRoutes } from './routes/listings.ts'
import { MAX_UPLOAD_BYTES, UPLOAD_DIR, uploadRoutes } from './routes/uploads.ts'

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

// 허용한 웹 주소에서만 부를 수 있게. Authorization 헤더(로그인 토큰)도 허용
await app.register(cors, { origin: config.webOrigins, credentials: true, allowedHeaders: ['content-type', 'authorization'] })
await app.register(cookie)
await app.register(websocket)
await app.register(multipart, { limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 } })
// 올린 사진을 그대로 내려준다. 파일 이름이 내용 해시라 한 번 받으면 바뀌지 않으므로 오래 캐시해도 된다
await app.register(fastifyStatic, { root: UPLOAD_DIR, prefix: '/uploads/', maxAge: '365d', immutable: true })

// 웹은 이걸로 "같은 체인·같은 Market을 보는 서버인지" 확인한다 (다르면 서버 데이터를 쓰지 않음)
app.get('/health', async () => ({ ok: true, chain: config.chain.name, chainId: config.chain.id, market: config.market }))
await app.register(authRoutes)
await app.register(chatRoutes)
await app.register(listingRoutes)
await app.register(uploadRoutes)
await app.register(realtime)

await migrate((m) => app.log.info(m)) // 테이블이 없으면 만든다 (클라우드에 처음 올렸을 때)
await app.listen({ port: config.port, host: config.host })
startIndexer((msg) => app.log.info(msg))
console.log(`🥕 마루 당근 서버: http://localhost:${config.port} (${config.chain.name}, Market ${config.market})`)
