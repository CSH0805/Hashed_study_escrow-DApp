/** 피드 위 검색창 (제목으로만 찾음) */
export function SearchBar({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="search">
      <span className="search-icon" aria-hidden>
        🔍
      </span>
      <input
        type="search"
        inputMode="search"
        placeholder="제목으로 찾기"
        aria-label="판매글 제목으로 찾기"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <button className="search-clear" aria-label="검색어 지우기" onClick={() => onChange('')}>
          ✕
        </button>
      )}
    </div>
  )
}
