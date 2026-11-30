import { safeImageUrl } from '../lib/image'

/** 상품 사진. 링크가 없거나 잘못됐으면 상자 아이콘으로 대신한다 */
export function Thumb({ uri, size = 'md' }: { uri?: string; size?: 'md' | 'lg' }) {
  const src = safeImageUrl(uri)
  return (
    <div className={`thumb ${size}`} aria-hidden>
      {src ? <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" /> : '📦'}
    </div>
  )
}
