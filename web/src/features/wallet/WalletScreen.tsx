import { Tag } from '../../shared/ui/Tag'
import { CoinGuide } from './CoinGuide'
import { KycCard } from './KycCard'
import { WalletSummary } from './WalletSummary'

/** "내 지갑" 탭: 잔고 + 실명 확인 상태 + 코인 받는 방법 + 학습용 표시 안내 */
export function WalletScreen({ blockNumber }: { blockNumber?: bigint }) {
  return (
    <>
      <WalletSummary />
      <KycCard />
      <CoinGuide />
      <footer className="muted small">
        최신 블록 #{blockNumber?.toString() ?? '-'}
        <br />
        <Tag kind="read" /> <Tag kind="write" />
      </footer>
    </>
  )
}
