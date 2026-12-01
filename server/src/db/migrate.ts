// DB 테이블 만들기: db/schema.sql 을 순서대로 실행한다.
// 모두 CREATE TABLE IF NOT EXISTS 라 여러 번 실행해도 안전하다 → 서버가 켜질 때마다 자동으로 실행한다.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { db } from './pool.ts'

export async function migrate(log: (msg: string) => void = console.log) {
  const sql = readFileSync(resolve(import.meta.dirname, '../../db/schema.sql'), 'utf8')
  const statements = sql
    .split(';')
    .map((s) => s.replace(/^\s*--.*$/gm, '').trim())
    .filter(Boolean)
  for (const s of statements) await db.query(s)
  log(`DB 테이블 준비 완료 (${statements.length}개)`)
}
