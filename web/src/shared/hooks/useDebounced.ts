import { useEffect, useState } from 'react'

/** 값이 ms 동안 안 바뀌면 그때 바뀐 값을 준다 (검색어를 칠 때마다 서버를 부르지 않게) */
export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}
