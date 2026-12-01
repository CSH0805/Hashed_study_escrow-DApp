// DB 테이블 만들기: npm run db:init  (서버도 켜질 때 자동으로 같은 일을 한다)
import { migrate } from './migrate.ts'
import { db } from './pool.ts'

await migrate()
await db.end()
