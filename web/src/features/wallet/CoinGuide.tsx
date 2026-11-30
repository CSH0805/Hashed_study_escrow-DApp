import { COIN_SYMBOL, FAUCET_URL, IS_LOCAL } from '../../config/network'

/** 코인 받는 방법 안내. 이전의 "테스트 코인 받기(MockUSD)" 대신, 체인 기본 코인을 faucet에서 받는다 */
export function CoinGuide() {
  return (
    <section className="card">
      <h2>{COIN_SYMBOL} 받기</h2>
      <div className="banner">
        <span className="banner-icon" aria-hidden>
          🪙
        </span>
        <div className="banner-body">
          {IS_LOCAL ? (
            <>
              <strong>Anvil 테스트 계정에는 10,000 ETH가 있어요</strong>
              <p className="muted small">MetaMask에 Anvil 테스트 계정을 가져와서 쓰면 돼요. (공개된 키라 로컬에서만 쓰세요)</p>
            </>
          ) : (
            <>
              <strong>{FAUCET_URL}에서 무료로 받아요</strong>
              <p className="muted small">
                faucet 화면에서 MetaMask를 연결하고 "토큰 요청"을 누르면 그 계정으로 들어와요. 테스트용이라 실제 가치는 없어요.
              </p>
            </>
          )}
        </div>
      </div>
      {!IS_LOCAL && FAUCET_URL?.includes('.') && (
        <a className="button-link" href={`https://${FAUCET_URL}`} target="_blank" rel="noreferrer">
          faucet 열기 ↗
        </a>
      )}
    </section>
  )
}
