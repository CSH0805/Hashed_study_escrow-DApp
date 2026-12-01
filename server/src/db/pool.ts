// MySQL 연결 풀. 요청마다 새로 연결하지 않고 몇 개를 열어 두고 돌려쓴다.
import mysql from 'mysql2/promise'
import { config } from '../config.ts'

export const db = mysql.createPool({
  ...(config.db as mysql.PoolOptions),
  // 소켓 없이 TCP로 붙을 때(클라우드) MySQL 8+ 기본 로그인 방식이 서버 공개키를 받아야 한다.
  // 같은 사설망 안의 DB라는 전제에서 허용 (DB_ALLOW_PUBLIC_KEY_RETRIEVAL=false 로 끌 수 있음)
  allowPublicKeyRetrieval: process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL !== 'false',
  connectionLimit: 10,
  // TIMESTAMP를 문자열 대신 Date로 받는다
  dateStrings: false,
  timezone: 'Z',
})

// 시각은 모두 UTC로 다룬다. MySQL 기본 시간대(맥의 한국 시간)로 돌려주면 위의 timezone: 'Z' 해석과 9시간 어긋난다
db.on('connection', (conn) => {
  conn.query("SET time_zone = '+00:00'")
})
