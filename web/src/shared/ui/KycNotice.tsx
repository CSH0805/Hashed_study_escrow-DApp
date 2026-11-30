import type { KycStatus } from '../hooks/useKycStatus'

/** 실명 확인이 필요한데 안 된 지갑에 보여 주는 안내. 버튼을 누르기 전에 미리 알려 준다 (실제로 막는 건 체인의 PCL) */
export function KycNotice({ status, action }: { status: KycStatus; action: string }) {
  if (!status.required || status.verified || status.loading) return null
  return (
    <p className="warn small">
      🪪 마루에서는 실명 확인된 지갑만 {action} 수 있어요. <a href="#/wallet">내 지갑</a>에서 확인 방법을 봐 주세요.
    </p>
  )
}
