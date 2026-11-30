import { isTab, useRoute } from './app/router'
import { NOT_DEPLOYED } from './config/network'
import { ChatListScreen } from './features/chat/ChatListScreen'
import { ChatRoomScreen } from './features/chat/ChatRoomScreen'
import { DealDetailScreen } from './features/deal-detail/DealDetailScreen'
import { EditListingScreen } from './features/edit-listing/EditListingScreen'
import { ListingDetailScreen } from './features/listing-detail/ListingDetailScreen'
import { FeedScreen } from './features/listings/FeedScreen'
import { MyScreen } from './features/my-deals/MyScreen'
import { SellScreen } from './features/sell/SellScreen'
import { WalletScreen } from './features/wallet/WalletScreen'
import { AppBar } from './layout/AppBar'
import { NotDeployed } from './layout/NotDeployed'
import { TabBar } from './layout/TabBar'
import { useRefreshOnNewBlock } from './shared/hooks/useRefreshOnNewBlock'

/**
 * 앱의 뼈대: 위 앱 바 + 지금 화면 + 아래 탭 바.
 * 이 파일은 "어떤 화면을 보여줄지"만 정한다. 각 화면의 기능은 features/ 폴더에 있다.
 *
 * 흐름: 판매자가 [판매하기]에서 글을 올림 → 구매자가 [홈] 피드에서 골라 [판매글 상세]에서 결제
 *      → [거래 상세]에서 구매확정·취소·분쟁
 */
export default function App() {
  const { route, go, back } = useRoute()
  const blockNumber = useRefreshOnNewBlock()

  if (NOT_DEPLOYED) return <NotDeployed />

  const openListing = (id: bigint) => go({ name: 'listing', id })
  const openDeal = (id: bigint) => go({ name: 'deal', id })
  const openChat = (id: number) => go({ name: 'chat', id: BigInt(id) })
  const isDetail = !isTab(route)

  return (
    <div className={isDetail ? 'app no-tabbar' : 'app'}>
      <AppBar />
      {/* key: 화면이 바뀔 때마다 새로 그려서 들어오는 효과가 매번 나오게 */}
      <main className="screen-body" key={isTab(route) ? route.name : `${route.name}-${route.id}`}>
        {route.name === 'home' && <FeedScreen onOpen={openListing} onSell={() => go({ name: 'sell' })} />}
        {route.name === 'sell' && <SellScreen onCreated={openListing} />}
        {route.name === 'chats' && <ChatListScreen onOpen={openChat} />}
        {route.name === 'my' && <MyScreen onOpenDeal={openDeal} onOpenListing={openListing} />}
        {route.name === 'wallet' && <WalletScreen blockNumber={blockNumber} />}
        {route.name === 'listing' && (
          <ListingDetailScreen
            id={route.id}
            onBack={back}
            onOpenDeal={openDeal}
            onEdit={() => go({ name: 'edit', id: route.id })}
            onOpenChat={openChat}
          />
        )}
        {route.name === 'chat' && <ChatRoomScreen id={Number(route.id)} onBack={back} onOpenListing={openListing} />}
        {route.name === 'edit' && <EditListingScreen id={route.id} onBack={back} onDone={back} />}
        {route.name === 'deal' && <DealDetailScreen id={route.id} onBack={back} onOpenListing={openListing} />}
      </main>
      {/* 상세 화면에서는 탭 바를 숨긴다 (앱에서 상세로 들어가면 아래 탭이 사라지는 것처럼) */}
      {isTab(route) && <TabBar active={route.name} onSelect={(name) => go({ name })} />}
    </div>
  )
}
