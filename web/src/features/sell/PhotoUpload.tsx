import { useMutation } from '@tanstack/react-query'
import { useRef } from 'react'
import { API_URL, SERVER_ENABLED } from '../../config/network'
import { ApiError, authHeaders } from '../../shared/lib/api'
import { useServerSession } from '../auth/useServerSession'

/**
 * 사진 올리기: 고른 파일을 서버에 올리고, 돌려받은 주소를 사진 링크 칸에 넣는다.
 * 서버 로그인(지갑 서명)이 필요하다 — 아무나 서버에 파일을 쌓지 못하게.
 * 사진 파일은 서버에, 그 주소만 판매글과 함께 체인에 저장된다.
 */
export function PhotoUpload({ onUploaded, disabled }: { onUploaded: (url: string) => void; disabled: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  const session = useServerSession()

  const upload = useMutation({
    mutationFn: async (file: File) => {
      if (file.size > 5 * 1024 * 1024) throw new ApiError(413, '사진은 5MB까지 올릴 수 있어요.')
      if (!session.loggedIn) await session.login.mutateAsync()
      const form = new FormData()
      form.append('file', file)
      let res: Response
      try {
        res = await fetch(`${API_URL}/uploads`, { method: 'POST', credentials: 'include', headers: authHeaders(), body: form })
      } catch {
        throw new ApiError(0, '마루 당근 서버에 연결할 수 없어요. server/ 에서 npm run dev 를 켜 주세요.')
      }
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new ApiError(res.status, data.error ?? '업로드에 실패했어요.')
      return data as { url: string }
    },
    onSuccess: ({ url }) => onUploaded(url),
  })

  if (!SERVER_ENABLED) return null // 서버가 없는 배포에서는 사진 주소 붙여넣기만
  return (
    <div className="photo-upload">
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) upload.mutate(f)
          e.target.value = '' // 같은 파일을 다시 골라도 동작하게
        }}
      />
      <button type="button" disabled={disabled || upload.isPending} onClick={() => input.current?.click()}>
        {upload.isPending ? '올리는 중… (처음이면 MetaMask 서명)' : '📷 사진 올리기'}
      </button>
      {upload.error && <span className="error small">{upload.error.message}</span>}
    </div>
  )
}
