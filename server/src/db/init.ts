// DB 테이블 만들기: npm run db:init
// db/schema.sql 을 순서대로 실행한다. CREATE TABLE IF NOT EXISTS 라 여러 번 실행해도 안전하다.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { db } from './pool.ts'

const sql = readFileSync(resolve(import.meta.dirname, '../../db/schema.sql'), 'utf8')
const statements = sql
  .split(';')
  .map((s) => s.replace(/^\s*--.*$/gm, '').trim())
  .filter(Boolean)

for (const s of statements) {
  await db.query(s)
  console.log('✓', s.split('\n')[0].slice(0, 70))
}
console.log('✅ 테이블 준비 완료')
await db.end()
