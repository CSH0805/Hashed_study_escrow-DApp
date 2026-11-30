import { useState } from 'react'
import { safeImageUrl } from '../lib/image'

/**
 * 상품 사진. 링크가 없거나, 잘못됐거나, 불러오지 못하면 상자 아이콘으로 대신한다.
 * (예: 내 컴퓨터 서버(localhost)에 올린 사진은 배포된 사이트의 다른 사람에게는 안 보인다)
 */
export function Thumb({ uri, size = 'md' }: { uri?: string; size?: 'md' | 'lg' }) {
  const src = safeImageUrl(uri)
  const [failed, setFailed] = useState<string>()
  const show = src && failed !== src
  return (
    <div className={`thumb ${size}`} aria-hidden>
      {show ? <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(src)} /> : '📦'}
    </div>
  )
}
