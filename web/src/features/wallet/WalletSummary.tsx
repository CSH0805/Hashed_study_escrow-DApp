import { useAccount } from 'wagmi'
import { COIN_SYMBOL } from '../../config/network'
import { formatCoin } from '../../shared/lib/format'
import { Tag } from '../../shared/ui/Tag'
import { useCoinBalance } from './useCoinBalance'

/** 내 지갑 카드: 잔고를 크게, 전체 주소는 아래에 */
export function WalletSummary() {
  const { address } = useAccount()
  const balance = useCoinBalance(address)

  return (
    <section className="card">
      <h2>
        내 지갑 <Tag kind="read" />
      </h2>
      {address ? (
        <div className="wallet-card">
          <div className="muted small">{COIN_SYMBOL} 잔고 (물건값과 가스를 모두 이 코인으로 내요)</div>
          <div className="wallet-balance">{formatCoin(balance)}</div>
          <div className="mono small muted break">{address}</div>
        </div>
      ) : (
        <p className="muted">위의 "지갑 연결"을 눌러 주세요.</p>
      )}
    </section>
  )
}
