// 서버 E2E 테스트: SIWE 로그인 → 채팅방 → 메시지 → WebSocket 실시간 수신 → 권한·로그아웃
//
// 준비 (각각 다른 터미널):
//   1) anvil
//   2) contracts/ 에서 Market 배포 + 판매글 1개 (판매자 = Anvil #1)
//        forge script script/DeployMarket.s.sol --rpc-url anvil --broadcast --private-key <Anvil 0번 키>
//        cast send <Market> "createListing(string,string,string,uint256)" "키보드" "" "" 1ether --private-key <Anvil 1번 키> --rpc-url anvil
//   3) server/ 에서 CHAIN=anvil npm run dev
// 실행: server/ 에서 npm run test:e2e
import { privateKeyToAccount } from 'viem/accounts'
import { createSiweMessage } from 'viem/siwe'
import { WebSocket } from 'ws'

const API = process.env.API_URL ?? 'http://127.0.0.1:8787' // 다른 포트면 API_URL=http://127.0.0.1:8788 npm run test:e2e
// Anvil 공개 테스트 키 (로컬 전용)
const buyer = privateKeyToAccount('0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a') // #2
const seller = privateKeyToAccount('0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d') // #1
const stranger = privateKeyToAccount('0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6') // #3

async function login(acct: typeof buyer, opts: { domain?: string; reuseNonce?: string } = {}) {
  const { nonce } = await (await fetch(`${API}/auth/nonce`)).json()
  const message = createSiweMessage({
    domain: opts.domain ?? 'localhost:5173', address: acct.address, uri: 'http://localhost:5173', version: '1',
    chainId: 31337, nonce: opts.reuseNonce ?? nonce, statement: '마루 당근에 로그인합니다.',
  })
  const signature = await acct.signMessage({ message })
  const res = await fetch(`${API}/auth/verify`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message, signature }) })
  const cookie = res.headers.get('set-cookie')?.split(';')[0] ?? ''
  return { status: res.status, body: await res.json(), cookie, nonce }
}
const api = (cookie: string, path: string, init: RequestInit = {}) =>
  fetch(`${API}${path}`, { ...init, headers: { 'content-type': 'application/json', cookie, ...(init.headers ?? {}) } }).then(async (r) => ({ status: r.status, body: await r.json() }))

const b = await login(buyer); console.log('buyer login', b.status, b.body)
const s = await login(seller); console.log('seller login', s.status, s.body)
const x = await login(stranger); console.log('stranger login', x.status)
console.log('wrong domain', (await login(buyer, { domain: 'evil.example' })).status)
console.log('nonce reuse', (await login(buyer, { reuseNonce: b.nonce })).status)
console.log('me (buyer)', (await api(b.cookie, '/auth/me')).body)
console.log('me (no cookie)', (await api('', '/auth/me')).body)
console.log('chat no auth', (await api('', '/chats', { method: 'POST', body: JSON.stringify({ listingId: 1 }) })).status)
console.log('seller opens own listing', (await api(s.cookie, '/chats', { method: 'POST', body: JSON.stringify({ listingId: 1 }) })))
console.log('missing listing', (await api(b.cookie, '/chats', { method: 'POST', body: JSON.stringify({ listingId: 99 }) })).status)
const room = await api(b.cookie, '/chats', { method: 'POST', body: JSON.stringify({ listingId: 1 }) }); console.log('buyer opens room', room.body)
const again = await api(b.cookie, '/chats', { method: 'POST', body: JSON.stringify({ listingId: 1 }) }); console.log('same room again', again.body)
const roomId = room.body.roomId

// 판매자가 WebSocket으로 구독 → 구매자가 보낸 메시지를 실시간 수신하는지
const got = new Promise<string>((resolve) => {
  const ws = new WebSocket(API.replace(/^http/, "ws") + "/ws", { headers: { cookie: s.cookie, origin: 'http://localhost:5173' } })
  ws.on('open', () => ws.send(JSON.stringify({ type: 'join', roomId })))
  ws.on('message', (d) => { const m = JSON.parse(String(d)); if (m.type === 'joined') console.log('seller ws joined', m.roomId); if (m.type === 'message') { resolve(m.message.body); ws.close() } })
})
await new Promise((r) => setTimeout(r, 300))
console.log('buyer sends', (await api(b.cookie, `/chats/${roomId}/messages`, { method: 'POST', body: JSON.stringify({ body: '안녕하세요, 키보드 아직 있나요?' }) })).status)
console.log('seller received via ws:', await got)
console.log('seller replies', (await api(s.cookie, `/chats/${roomId}/messages`, { method: 'POST', body: JSON.stringify({ body: '네 있어요!' }) })).status)
console.log('empty message', (await api(b.cookie, `/chats/${roomId}/messages`, { method: 'POST', body: JSON.stringify({ body: '   ' }) })).status)
console.log('stranger reads room', (await api(x.cookie, `/chats/${roomId}`)).status)
console.log('stranger posts', (await api(x.cookie, `/chats/${roomId}/messages`, { method: 'POST', body: JSON.stringify({ body: 'hi' }) })).status)
const view = await api(s.cookie, `/chats/${roomId}`); console.log('seller reads room', view.status, view.body.messages.map((m: any) => `${m.sender.slice(0, 6)}: ${m.body}`))
console.log('seller list', (await api(s.cookie, '/chats')).body.rooms.map((r: any) => ({ id: r.id, listing: r.listing_id, last: r.last_body })))
// ── 인덱서 API (판매글 1번이 있어야 함)
const feed = await api('', '/listings')
console.log('indexed listings', feed.status, feed.body.listings.map((l: any) => `#${l.id} ${l.title} (상태 ${l.status})`), 'block', feed.body.indexedBlock)
console.log('seller stats', (await api('', `/users/${seller.address}/stats`)).body)

// ── 사진 업로드: 진짜 PNG(1x1)는 통과, 이미지가 아닌 파일·로그인 안 한 요청은 거부
const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082', 'hex')
const upload = async (cookie: string, bytes: Buffer, name: string, type: string) => {
  const form = new FormData()
  form.append('file', new Blob([new Uint8Array(bytes)], { type }), name)
  const r = await fetch(`${API}/uploads`, { method: 'POST', headers: { cookie }, body: form })
  return { status: r.status, body: await r.json() }
}
const up = await upload(s.cookie, png, 'dot.png', 'image/png'); console.log('upload png', up.status, up.body.url)
console.log('uploaded file served', (await fetch(up.body.url)).status)
console.log('upload same png again (same url)', (await upload(s.cookie, png, 'again.png', 'image/png')).body.url === up.body.url)
console.log('upload text disguised as png', (await upload(s.cookie, Buffer.from('hello'), 'fake.png', 'image/png')).status)
console.log('upload without login', (await upload('', png, 'dot.png', 'image/png')).status)

// ── 배포 환경처럼 쿠키 없이 토큰만 (웹과 서버가 다른 사이트일 때)
const t = b.body.token as string
const bearer = (path: string, init: RequestInit = {}) =>
  fetch(`${API}${path}`, { ...init, headers: { 'content-type': 'application/json', authorization: `Bearer ${t}`, ...(init.headers ?? {}) } }).then(async (r) => ({ status: r.status, body: await r.json() }))
console.log('bearer me', (await bearer('/auth/me')).body)
console.log('bearer chats', (await bearer('/chats')).status)
const wsTok = await new Promise<string>((resolve) => {
  const ws = new WebSocket(API.replace(/^http/, 'ws') + '/ws?token=' + encodeURIComponent(t))
  ws.on('open', () => ws.send(JSON.stringify({ type: 'join', roomId })))
  ws.on('message', (d) => { const m = JSON.parse(String(d)); resolve(m.type); ws.close() })
})
console.log('ws with ?token=', wsTok)
console.log('bad bearer', (await fetch(`${API}/auth/me`, { headers: { authorization: 'Bearer nope' } }).then((r) => r.json())))

console.log('logout', (await api(b.cookie, '/auth/logout', { method: 'POST' })).status, 'me after', (await api(b.cookie, '/auth/me')).body)
process.exit(0)
