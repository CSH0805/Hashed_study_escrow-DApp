import type { Listing } from './useListings'

/**
 * 제목으로 판매글 찾기. 띄어쓰기로 나눈 단어가 제목에 모두 들어 있으면 보여준다.
 *   "키보드 기계식" → "기계식 키보드 팝니다" ✅, "키보드 받침대" ❌
 * 블록체인에는 검색 기능이 없어서, 화면이 읽어 온 판매글을 브라우저 안에서 거른다.
 * 글이 아주 많아지면 6단계 서버가 DB에서 대신 검색한다.
 */
export function searchByTitle(listings: Listing[], query: string): Listing[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return listings
  return listings.filter((l) => {
    const title = l.title.toLowerCase()
    return words.every((w) => title.includes(w))
  })
}
