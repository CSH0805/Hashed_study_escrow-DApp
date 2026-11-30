import { useQuery } from '@tanstack/react-query'
import { useServerHealth } from '../../shared/hooks/useServerHealth'
import { api } from '../../shared/lib/api'

/**
 * 판매자의 거래 기록 (서버 인덱서가 체인 이벤트로 센 값): "거래 완료 3회".
 * 당근의 매너 정보처럼 신뢰의 근거가 된다. 서버가 꺼져 있으면 안 보인다.
 */
export function SellerStats({ address }: { address: string }) {
  const health = useServerHealth()
  const { data } = useQuery({
    queryKey: ['server', 'stats', address.toLowerCase()],
    queryFn: () => api<{ sold: number; bought: number; refundedAsSeller: number }>(`/users/${address}/stats`),
    retry: false,
    enabled: health.usable,
  })
  if (!data) return null
  return (
    <div className="muted small">
      판매 완료 {data.sold}회 · 구매 완료 {data.bought}회{data.refundedAsSeller > 0 && ` · 판매자 취소 ${data.refundedAsSeller}회`}
    </div>
  )
}
