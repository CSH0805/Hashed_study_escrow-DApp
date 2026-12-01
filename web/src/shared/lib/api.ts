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
 * 로그인 토큰 보관 (서버 주소별). 배포 환경에서는 웹(vercel.app)과 서버가 다른 사이트라
 * 쿠키 대신 이 토큰을 Authorization 헤더로 보낸다. (브라우저가 다른 사이트 쿠키를 막는 추세)
 */
const TOKEN_KEY = `md_token:${API_URL}`
export const authToken = {
  get: (): string | null => {
    try {
      return localStorage.getItem(TOKEN_KEY)
    } catch {
      return null
    }
  },
  set: (t: string | null) => {
    try {
      if (t) localStorage.setItem(TOKEN_KEY, t)
      else localStorage.removeItem(TOKEN_KEY)
    } catch {
      /* 저장소를 못 쓰는 브라우저(사생활 보호 모드 등)면 이번 화면에서만 쿠키로 */
    }
  },
}

/** 서버 요청 헤더: JSON 본문이면 content-type, 로그인했으면 Authorization */
export function authHeaders(json = false): Record<string, string> {
  const h: Record<string, string> = {}
  if (json) h['content-type'] = 'application/json'
  const t = authToken.get()
  if (t) h.authorization = `Bearer ${t}`
  return h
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
      headers: authHeaders(init.body !== undefined),
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    })
  } catch {
    throw new ApiError(0, '마루 당근 서버에 연결할 수 없어요. server/ 폴더에서 npm run dev 가 켜져 있는지 확인해 주세요.')
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error ?? `서버 오류 (${res.status})`)
  return data as T
}
