import { useEffect, useRef } from 'react'
import { useAccount } from 'wagmi'
import { sameAddress } from '../../shared/lib/dealStatus'
import type { ChatMessage } from './types'

const time = (iso: string) => new Date(iso).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' })

/** 말풍선 목록: 내 메시지는 오른쪽(주황), 상대 메시지는 왼쪽. 새 메시지가 오면 맨 아래로 */
export function MessageList({ messages }: { messages: ChatMessage[] }) {
  const { address } = useAccount()
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // 중괄호로 감싼다: 최신 브라우저의 scrollIntoView는 Promise를 돌려주는데, effect가 그걸 반환하면 React가 오류를 낸다
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages.length])

  if (messages.length === 0) return <p className="muted small chat-empty">첫 메시지를 보내 보세요. 예: "안녕하세요, 아직 판매 중인가요?"</p>
  return (
    <div className="messages">
      {messages.map((m) => {
        const mine = sameAddress(m.sender, address)
        return (
          <div key={m.id} className={`bubble-row ${mine ? 'mine' : ''}`}>
            <div className="bubble">{m.body}</div>
            <span className="bubble-time">{time(m.created_at)}</span>
          </div>
        )
      })}
      <div ref={end} />
    </div>
  )
}
