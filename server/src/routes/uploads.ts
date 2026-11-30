// 사진 업로드: POST /uploads (로그인 필요, multipart 'file' 하나)
//
//   - JPEG·PNG·WebP·GIF, 5MB까지. 확장자가 아니라 파일 앞부분(매직 넘버)으로 진짜 이미지인지 확인한다
//   - 파일 이름 = 내용의 SHA-256 해시 → 같은 사진은 한 번만 저장, 이름만 보고 내용이 바뀌지 않았는지 확인 가능
//   - 돌려준 주소(http://localhost:8787/uploads/<해시>.jpg)를 판매글의 imageURI로 체인에 저장한다
//
// 사진 파일 자체는 이 서버에 있다(체인에 올리면 너무 비쌈). 실서비스는 S3 같은 저장소나 IPFS를 쓴다.
import { createHash } from 'node:crypto'
import { mkdir, writeFile, access } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { FastifyInstance } from 'fastify'
import { config } from '../config.ts'
import { db } from '../db/pool.ts'
import { requireAuth } from '../lib/session.ts'

export const UPLOAD_DIR = resolve(import.meta.dirname, '../../uploads')
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024

/** 파일 앞부분 바이트로 형식 판별. 모르는 형식이면 null */
function sniff(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' }
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return { ext: 'png', mime: 'image/png' }
  if (buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP')
    return { ext: 'webp', mime: 'image/webp' }
  if (buf.length >= 6 && ['GIF87a', 'GIF89a'].includes(buf.subarray(0, 6).toString('ascii'))) return { ext: 'gif', mime: 'image/gif' }
  return null
}

export async function uploadRoutes(app: FastifyInstance) {
  await mkdir(UPLOAD_DIR, { recursive: true })

  app.post('/uploads', async (req, reply) => {
    const me = await requireAuth(req, reply)
    if (!me) return
    const file = await req.file()
    if (!file) return reply.code(400).send({ error: '사진 파일을 골라 주세요.' })

    let buf: Buffer
    try {
      buf = await file.toBuffer() // 크기 제한을 넘으면 여기서 오류
    } catch {
      return reply.code(413).send({ error: '사진은 5MB까지 올릴 수 있어요.' })
    }
    const kind = sniff(buf)
    if (!kind) return reply.code(415).send({ error: 'JPEG·PNG·WebP·GIF 사진만 올릴 수 있어요.' })

    const sha = createHash('sha256').update(buf).digest('hex')
    const name = `${sha}.${kind.ext}`
    const path = resolve(UPLOAD_DIR, name)
    const exists = await access(path).then(() => true, () => false)
    if (!exists) await writeFile(path, buf)
    await db.execute('INSERT IGNORE INTO uploads (sha256, ext, mime, size, uploader) VALUES (?, ?, ?, ?, ?)', [sha, kind.ext, kind.mime, buf.length, me])

    return { url: `${config.publicUrl}/uploads/${name}`, sha256: sha, size: buf.length }
  })
}
