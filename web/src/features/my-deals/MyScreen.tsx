import { useState } from 'react'
import { Tag } from '../../shared/ui/Tag'
import { DealList } from './DealList'
import { MyListings } from './MyListings'
import { MyRequests } from './MyRequests'

type Tab = 'requests' | 'buyer' | 'seller' | 'listings'

const TABS: { name: Tab; label: string }[] = [
  { name: 'requests', label: '구매 요청' },
  { name: 'buyer', label: '구매내역' },
  { name: 'seller', label: '판매내역' },
  { name: 'listings', label: '내 판매글' },
]

/** "내 거래" 탭: 구매 요청 / 구매내역 / 판매내역(팔린 거래) / 내가 올린 판매글 */
export function MyScreen({ onOpenDeal, onOpenListing }: { onOpenDeal: (id: bigint) => void; onOpenListing: (id: bigint) => void }) {
  const [tab, setTab] = useState<Tab>('buyer')

  return (
    <section className="card">
      <h2>
        나의 거래 <Tag kind="read" />
      </h2>
      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.name} role="tab" aria-selected={tab === t.name} className={tab === t.name ? 'active' : ''} onClick={() => setTab(t.name)}>
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'listings' ? (
        <MyListings onOpen={onOpenListing} />
      ) : tab === 'requests' ? (
        <MyRequests onOpen={onOpenListing} />
      ) : (
        <DealList side={tab} onOpen={onOpenDeal} />
      )}
    </section>
  )
}
