/** 판매글 사진 링크가 화면에 그려도 되는 주소인지 (http/https만 허용) */
export function safeImageUrl(uri: string | undefined): string | undefined {
  if (!uri) return undefined
  try {
    const u = new URL(uri)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : undefined
  } catch {
    return undefined
  }
}
