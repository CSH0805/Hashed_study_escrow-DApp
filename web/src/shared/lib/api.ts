import { API_URL, SERVER_ENABLED } from '../../config/network'

/** 서버 오류를 사람이 읽을 문장으로 */
export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/**
 * 마루 당근 서버 호출. 로그인 쿠키를 함께 보내야 해서 credentials: 'include'.
 * (웹 5173 ↔ 서버 8787은 포트만 다른 같은 사이트라, httpOnly 쿠키가 그대로 붙는다)
 */
export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  if (!SERVER_ENABLED) throw new ApiError(0, '이 화면에는 마루 당근 서버가 연결되어 있지 않아요.')
  let res: Response
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: init.method ?? 'GET',
      credentials: 'include',
      headers: init.body !== undefined ? { 'content-type': 'application/json' } : undefined,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    })
  } catch {
    throw new ApiError(0, '마루 당근 서버에 연결할 수 없어요. server/ 폴더에서 npm run dev 가 켜져 있는지 확인해 주세요.')
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error ?? `서버 오류 (${res.status})`)
  return data as T
}
