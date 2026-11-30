// MySQL 연결 풀. 요청마다 새로 연결하지 않고 몇 개를 열어 두고 돌려쓴다.
import mysql from 'mysql2/promise'
import { config } from '../config.ts'

export const db = mysql.createPool({
  ...config.db,
  connectionLimit: 10,
  // TIMESTAMP를 문자열 대신 Date로 받는다
  dateStrings: false,
  timezone: 'Z',
})

// 시각은 모두 UTC로 다룬다. MySQL 기본 시간대(맥의 한국 시간)로 돌려주면 위의 timezone: 'Z' 해석과 9시간 어긋난다
db.on('connection', (conn) => {
  conn.query("SET time_zone = '+00:00'")
})
