// 인덱서: Market의 이벤트를 따라가며 판매글·거래를 MySQL에 복사해 둔다.
//
// 왜 필요한가?
//   블록체인에는 "제목에 '키보드'가 들어간 판매중인 글" 같은 검색이 없다. 화면이 글을 전부 읽어서 거르면
//   글이 많아질수록 느려진다. 그래서 이벤트를 미리 DB에 모아 두고 DB에서 찾는다. (The Graph 같은 인덱서의 작은 버전)
//
// 방식
//   ① 마지막으로 읽은 블록 다음부터 최신 블록까지, 몇천 블록씩 나눠 이벤트를 가져온다 (공개 RPC의 범위 제한 때문)
//   ② 이벤트가 가리키는 판매글·거래 번호를 모은 뒤, 그 "현재 상태"를 체인에서 다시 읽어 DB에 덮어쓴다
//      (이벤트 내용으로 상태를 계산하지 않고 체인을 다시 읽는다 → 이벤트 순서·누락에 강하다)
//   ③ 어디까지 읽었는지 저장하고, 몇 초마다 반복한다
//
// 체인이 원본이다. DB가 틀리거나 지워져도 처음부터 다시 읽으면 된다.
import { parseEventLogs } from 'viem'
import { config } from './config.ts'
import { db } from './db/pool.ts'
import { publicClient } from './lib/chain.ts'
import { marketAbi } from './lib/marketAbi.ts'

const CHUNK = 5_000n // 한 번에 읽을 블록 수
const POLL_MS = Number(process.env.INDEXER_POLL_MS ?? 4_000)
const LISTING_EVENTS = new Set([
  'ListingCreated',
  'ListingUpdated',
  'ListingCancelled',
  'PurchaseRequested',
  'PurchaseRequestCancelled',
  'RequestAccepted',
  'ReservationCancelled',
])
const C = config.chain.id
const M = config.market

async function loadCursor(): Promise<bigint> {
  const [rows] = await db.execute('SELECT last_block FROM indexer_state WHERE chain_id = ? AND market = ?', [C, M])
  const row = (rows as { last_block: string | number }[])[0]
  return row ? BigInt(row.last_block) : config.startBlock - 1n
}

async function saveCursor(block: bigint) {
  await db.execute(
    'INSERT INTO indexer_state (chain_id, market, last_block) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE last_block = VALUES(last_block)',
    [C, M, block.toString()],
  )
}

async function refreshListing(id: bigint) {
  const l = await publicClient.readContract({ address: M, abi: marketAbi, functionName: 'getListing', args: [id] })
  await db.execute(
    `INSERT INTO listings (chain_id, market, id, seller, price, title, description, image_uri, status, deal_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE price = VALUES(price), title = VALUES(title), description = VALUES(description),
       image_uri = VALUES(image_uri), status = VALUES(status), deal_id = VALUES(deal_id)`,
    [C, M, id.toString(), l.seller, l.price.toString(), l.title, l.description, l.imageURI, l.status, l.dealId.toString(), l.createdAt.toString()],
  )
  // 예약(판매자가 수락한 구매자와 결제 기한). 기한이 지나면 체인에서 저절로 풀리므로, 화면은 pay_by와 지금 시각을 비교한다
  const [buyer, payBy] = await publicClient.readContract({ address: M, abi: marketAbi, functionName: 'getReservation', args: [id] })
  if (buyer === '0x0000000000000000000000000000000000000000') {
    await db.execute('DELETE FROM listing_reservations WHERE chain_id = ? AND market = ? AND listing_id = ?', [C, M, id.toString()])
  } else {
    await db.execute(
      `INSERT INTO listing_reservations (chain_id, market, listing_id, buyer, pay_by) VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE buyer = VALUES(buyer), pay_by = VALUES(pay_by)`,
      [C, M, id.toString(), buyer, payBy.toString()],
    )
  }
}

async function refreshDeal(id: bigint) {
  const d = await publicClient.readContract({ address: M, abi: marketAbi, functionName: 'getDeal', args: [id] })
  await db.execute(
    `INSERT INTO deals (chain_id, market, id, listing_id, buyer, seller, amount, deadline, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE status = VALUES(status)`,
    [C, M, id.toString(), d.listingId.toString(), d.buyer, d.seller, d.amount.toString(), d.deadline.toString(), d.status],
  )
  await refreshListing(d.listingId) // 거래가 바뀌면 판매글 상태(예약중·거래완료)도 바뀐다
}

/** 밀린 블록을 따라잡는다. 반환: 처리한 이벤트 수 */
export async function syncOnce(): Promise<number> {
  const latest = await publicClient.getBlockNumber({ cacheTime: 0 }) // 캐시하지 않고 매번 최신 블록 확인
  let cursor = await loadCursor()
  if (cursor > latest) {
    // 체인이 처음부터 다시 시작됨 (Anvil을 껐다 켬). 예전 사본을 지우고 배포 블록부터 다시 읽는다
    await db.execute('DELETE FROM listings WHERE chain_id = ? AND market = ?', [C, M])
    await db.execute('DELETE FROM deals WHERE chain_id = ? AND market = ?', [C, M])
    await db.execute('DELETE FROM listing_reservations WHERE chain_id = ? AND market = ?', [C, M])
    cursor = config.startBlock - 1n
    await saveCursor(cursor)
  }
  let from = cursor + 1n
  let count = 0
  while (from <= latest) {
    const to = from + CHUNK - 1n > latest ? latest : from + CHUNK - 1n
    const logs = await publicClient.getLogs({ address: M, fromBlock: from, toBlock: to })
    const events = parseEventLogs({ abi: marketAbi, logs })
    const listingIds = new Set<bigint>()
    const dealIds = new Set<bigint>()
    for (const e of events) {
      const id = (e.args as { id: bigint }).id
      if (LISTING_EVENTS.has(e.eventName)) listingIds.add(id)
      else dealIds.add(id)
    }
    for (const id of listingIds) await refreshListing(id)
    for (const id of dealIds) await refreshDeal(id)
    count += events.length
    await saveCursor(to)
    from = to + 1n
  }
  return count
}

let running = false
export function startIndexer(log: (msg: string) => void) {
  const tick = async () => {
    if (running) return
    running = true
    try {
      const n = await syncOnce()
      if (n > 0) log(`인덱서: 이벤트 ${n}개 반영`)
    } catch (err) {
      log(`인덱서 오류(다음에 다시 시도): ${(err as Error).message.split('\n')[0]}`)
    } finally {
      running = false
    }
  }
  void tick()
  return setInterval(tick, POLL_MS)
}
