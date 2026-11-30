import { useQuery } from '@tanstack/react-query'
import { MARKET_ADDRESS, SERVER_ENABLED, TARGET_CHAIN } from '../../config/network'
import { api } from '../lib/api'
import { sameAddress } from '../lib/dealStatus'

type Health = { ok: boolean; chain: string; chainId: number; market: string }

/**
 * 서버가 켜져 있는지, 그리고 이 화면과 같은 체인·같은 Market을 보고 있는지.
 * 예: 화면은 Anvil인데 서버는 마루를 보고 있으면, 서버의 판매글·채팅을 쓰면 안 된다.
 */
export function useServerHealth() {
  const q = useQuery({ queryKey: ['server', 'health'], queryFn: () => api<Health>('/health'), retry: false, refetchInterval: 15_000, enabled: SERVER_ENABLED })
  const matches = !!q.data && q.data.chainId === TARGET_CHAIN.id && sameAddress(q.data.market, MARKET_ADDRESS)
  return {
    loading: SERVER_ENABLED && q.isLoading,
    up: !!q.data,
    /** 써도 되는 서버인지 */
    usable: matches,
    /** 켜져 있지만 다른 체인을 보는 경우의 안내 */
    mismatch: q.data && !matches ? `서버가 다른 네트워크(${q.data.chain}, Market ${q.data.market.slice(0, 8)}…)를 보고 있어요.` : undefined,
  }
}
