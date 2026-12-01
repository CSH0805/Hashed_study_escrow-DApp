import { formatEther } from 'viem'
import { COIN_SYMBOL } from '../../config/network'

/** 체인의 정수 금액(wei) → 화면용 "30,000 tOKRW" (단위 없이 숫자만 원하면 withUnit=false) */
export function formatCoin(amount: bigint | undefined, withUnit = true): string {
  if (amount === undefined) return '-'
  const n = Number(formatEther(amount)).toLocaleString('ko-KR', { maximumFractionDigits: 4 })
  return withUnit ? `${n} ${COIN_SYMBOL}` : n
}

/** 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 → 0xf39F…2266 */
export function shortAddress(addr: string | undefined): string {
  if (!addr) return '-'
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`
}

/** 유닉스 시각(초) → "2026. 11. 24. 오후 3:00" */
export function formatTime(seconds: bigint | number): string {
  return new Date(Number(seconds) * 1000).toLocaleString('ko-KR')
}

/** 남은 시간(초) → "2일 3시간 4분" */
export function formatDuration(seconds: number): string {
  if (seconds <= 0) return '0분'
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const parts = [d && `${d}일`, h && `${h}시간`, m && `${m}분`].filter(Boolean)
  return parts.length ? parts.join(' ') : '1분 미만'
}

/** 남은 시간(초) → "29:41" (예약 결제 기한 카운트다운) */
export function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** 몇 초 전·몇 분 전 같은 상대 시각 ("방금", "3분 전", "2일 전") */
export function formatAgo(seconds: bigint | number, now: number): string {
  const diff = Math.max(0, now - Number(seconds))
  if (diff < 60) return '방금'
  if (diff < 3600) return `${Math.floor(diff / 60)}분 전`
  if (diff < 86400) return `${Math.floor(diff / 3600)}시간 전`
  return `${Math.floor(diff / 86400)}일 전`
}
