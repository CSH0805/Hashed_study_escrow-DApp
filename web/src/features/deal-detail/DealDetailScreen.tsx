import { useAccount } from 'wagmi'
import { MARKET_ADDRESS } from '../../config/network'
import { marketAbi } from '../../contracts/generated'
import { ScreenHeader } from '../../layout/ScreenHeader'
import { useChainNow } from '../../shared/hooks/useChainNow'
import { useMarketConfig } from '../../shared/hooks/useMarketConfig'
import { useTx } from '../../shared/hooks/useTx'
import { getRole, sameAddress } from '../../shared/lib/dealStatus'
import { toKoreanError } from '../../shared/lib/errors'
import { TxStatus } from '../../shared/ui/TxStatus'
import { DealActions, type DealAction } from './DealActions'
import { DealSummary } from './DealSummary'
import { DealTimeline } from './DealTimeline'
import { useDeal } from './useDeal'

/** 거래 상세 화면: 요약 → 역할별 버튼 → 진행 상자 → 거래 내역 */
export function DealDetailScreen({ id, onBack, onOpenListing }: { id: bigint; onBack: () => void; onOpenListing: (id: bigint) => void }) {
  const { address } = useAccount()
  const { now } = useChainNow()
  const { deal, listing, error } = useDeal(id)
  const { arbiter } = useMarketConfig()
  const tx = useTx()

  // [쓰기] 모두 거래 상태와 잔고를 바꾸므로 트랜잭션
  const run = (functionName: DealAction) => tx.send({ address: MARKET_ADDRESS, abi: marketAbi, functionName, args: [id] })
  const resolve = (toSeller: boolean) =>
    tx.send({ address: MARKET_ADDRESS, abi: marketAbi, functionName: 'resolveDispute', args: [id, toSeller] })

  return (
    <section className="card screen">
      <ScreenHeader title={`거래 #${id}`} onBack={onBack} />
      {error ? (
        <p className="error">{toKoreanError(error)}</p>
      ) : !deal ? (
        <p className="muted">불러오는 중…</p>
      ) : (
        <>
          <DealSummary
            deal={deal}
            title={listing?.title}
            imageURI={listing?.imageURI}
            role={getRole(address, deal)}
            now={now}
            onOpenListing={() => onOpenListing(deal.listingId)}
          />
          <DealActions
            deal={deal}
            role={getRole(address, deal)}
            isArbiter={sameAddress(address, arbiter)}
            deadlinePassed={now > Number(deal.deadline)} // 컨트랙트와 같은 조건: block.timestamp > deadline
            busy={tx.busy}
            onAction={run}
            onResolve={resolve}
          />
          <TxStatus state={tx.state} />
          <DealTimeline id={id} />
        </>
      )}
    </section>
  )
}
