import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAccount, useSignMessage } from 'wagmi'
import { createSiweMessage } from 'viem/siwe'
import { SERVER_ENABLED, TARGET_CHAIN } from '../../config/network'
import { api, authToken } from '../../shared/lib/api'
import { sameAddress } from '../../shared/lib/dealStatus'

/**
 * 서버 로그인(지갑 서명, SIWE) 상태와 로그인·로그아웃.
 *   ① 서버에서 일회용 숫자(nonce)를 받고
 *   ② "localhost:5173 에 0x…로 로그인합니다" 문장을 만들어 MetaMask로 서명 (트랜잭션 아님, 가스 0)
 *   ③ 서버가 서명을 검증하면 로그인 쿠키를 준다
 * MetaMask 계정을 바꾸면, 서버에 로그인된 주소와 달라지므로 "로그인 안 됨"으로 본다.
 */
export function useServerSession() {
  const { address } = useAccount()
  const { signMessageAsync } = useSignMessage()
  const qc = useQueryClient()

  const me = useQuery({
    queryKey: ['server', 'me'],
    queryFn: () => api<{ address: string | null }>('/auth/me'),
    retry: false,
    enabled: SERVER_ENABLED,
  })

  const login = useMutation({
    mutationFn: async () => {
      if (!address) throw new Error('먼저 지갑을 연결해 주세요.')
      const { nonce } = await api<{ nonce: string }>('/auth/nonce')
      const message = createSiweMessage({
        domain: window.location.host,
        address,
        uri: window.location.origin,
        version: '1',
        chainId: TARGET_CHAIN.id,
        nonce,
        statement: '마루 당근 채팅에 로그인합니다. 트랜잭션이 아니라 가스가 들지 않아요.',
      })
      const signature = await signMessageAsync({ message })
      const res = await api<{ address: string; token: string }>('/auth/verify', { method: 'POST', body: { message, signature } })
      authToken.set(res.token) // 다음 요청부터 Authorization 헤더로
      return res
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['server'] }),
  })

  const logout = useMutation({
    mutationFn: () => api('/auth/logout', { method: 'POST' }),
    onSettled: () => {
      authToken.set(null)
      void qc.invalidateQueries({ queryKey: ['server'] })
    },
  })

  const serverAddress = me.data?.address ?? undefined
  return {
    /** 지금 MetaMask 계정으로 서버에 로그인돼 있는지 */
    loggedIn: !!serverAddress && sameAddress(serverAddress, address),
    serverAddress,
    serverDown: me.isError,
    loading: SERVER_ENABLED && me.isLoading,
    login,
    logout,
  }
}
