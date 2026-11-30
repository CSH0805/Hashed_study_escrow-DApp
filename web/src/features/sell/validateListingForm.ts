import { safeImageUrl } from '../../shared/lib/image'

/** 컨트랙트의 글자 수 상한과 같은 값 (Market.sol의 MAX_*_BYTES). 한글은 한 글자가 3바이트 */
export const LIMITS = { title: 100, description: 1000, imageURI: 300 } as const

export const byteLength = (s: string) => new TextEncoder().encode(s).length

type Input = { me?: string; title: string; description: string; imageURI: string; price?: bigint }

/**
 * 화면에서 먼저 걸러 주는 검사. 문제가 있으면 안내 문장, 없으면 null.
 * 컨트랙트도 같은 규칙을 검사하지만(custom error), 서명 창을 띄우기 전에 알려 주면 친절하다.
 */
export function validateListingForm({ me, title, description, imageURI, price }: Input): string | null {
  if (!me) return '먼저 지갑을 연결해 주세요.'
  if (!title.trim()) return '제목을 입력해 주세요.'
  if (byteLength(title) > LIMITS.title) return '제목이 너무 길어요. (한글 약 33자까지)'
  if (byteLength(description) > LIMITS.description) return '설명이 너무 길어요. (한글 약 330자까지)'
  if (imageURI && !safeImageUrl(imageURI)) return '사진 링크는 http:// 또는 https:// 로 시작해야 해요.'
  if (byteLength(imageURI) > LIMITS.imageURI) return '사진 링크가 너무 길어요.'
  if (price === undefined) return '가격을 숫자로 입력해 주세요.'
  if (price <= 0n) return '가격은 0보다 커야 해요.'
  return null
}
