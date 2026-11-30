import { useState, type FormEvent } from 'react'

/** 아래 입력칸 + 보내기. 엔터로도 보낸다 */
export function MessageInput({ onSend, busy }: { onSend: (body: string) => Promise<unknown>; busy: boolean }) {
  const [text, setText] = useState('')
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const body = text.trim()
    if (!body || busy) return
    await onSend(body)
    setText('')
  }
  return (
    <form className="chat-input" onSubmit={submit}>
      <input value={text} maxLength={1000} placeholder="메시지 보내기" onChange={(e) => setText(e.target.value)} aria-label="메시지" />
      <button className="primary" disabled={!text.trim() || busy}>
        보내기
      </button>
    </form>
  )
}
