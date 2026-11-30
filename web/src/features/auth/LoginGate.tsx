import type { ReactNode } from 'react'
import { useAccount } from 'wagmi'
import { toKoreanError } from '../../shared/lib/errors'
import { EmptyState } from '../../shared/ui/EmptyState'
import { SERVER_ENABLED } from '../../config/network'
import { useServerHealth } from '../../shared/hooks/useServerHealth'
import { useServerSession } from './useServerSession'

/** 서버 로그인이 필요한 화면 앞에 둔다. 로그인 전이면 "지갑 서명으로 로그인" 버튼을 보여 준다 */
export function LoginGate({ children }: { children: ReactNode }) {
  const { address } = useAccount()
  const s = useServerSession()
  const health = useServerHealth()

  if (!SERVER_ENABLED)
    return (
      <EmptyState icon="🛰️">
        이 배포에는 채팅 서버가 연결되어 있지 않아요.
        <br />
        <span className="small">판매·결제·실명 확인은 서버 없이 체인에서 바로 동작해요. 채팅은 로컬에서 서버를 켜면 쓸 수 있어요.</span>
      </EmptyState>
    )
  if (!address) return <EmptyState icon="👛">위의 "지갑 연결"을 먼저 눌러 주세요.</EmptyState>
  if (s.loading || health.loading) return <p className="muted small">서버 확인 중…</p>
  if (health.mismatch)
    return <p className="warn small">{health.mismatch} 이 화면과 같은 네트워크로 서버를 켜 주세요. (예: Anvil 화면이면 server/ 에서 CHAIN=anvil npm run dev)</p>
  if (s.serverDown && !s.login.isPending)
    return <p className="warn small">마루 당근 서버에 연결할 수 없어요. server/ 폴더에서 npm run dev 가 켜져 있는지 확인해 주세요.</p>
  if (s.loggedIn) return <>{children}</>

  return (
    <div className="login-gate">
      <EmptyState icon="✍️">
        채팅은 서버에 로그인해야 쓸 수 있어요.
        <br />
        <span className="small">비밀번호 대신 지갑으로 서명해요. 트랜잭션이 아니라 가스가 들지 않아요.</span>
      </EmptyState>
      <button className="primary block" disabled={s.login.isPending} onClick={() => s.login.mutate()}>
        {s.login.isPending ? 'MetaMask에서 서명해 주세요…' : '지갑 서명으로 로그인'}
      </button>
      {s.login.error && <p className="error small">{toKoreanError(s.login.error)}</p>}
    </div>
  )
}
