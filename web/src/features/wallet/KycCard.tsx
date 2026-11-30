import { useAccount } from 'wagmi'
import { EXPLORER_URL, KYC_MODE, KYC_SCHEMA } from '../../config/network'
import { useAttestation, type AttestationInfo } from '../../shared/hooks/useAttestation'
import { formatTime, shortAddress } from '../../shared/lib/format'
import { OFFICIAL_KYC_SCHEMA } from '../../shared/lib/marooAbi'
import { Tag } from '../../shared/ui/Tag'
import { describeKycData } from './kycData'

/**
 * 내 지갑의 실명 확인 카드.
 *   ① 이 앱의 실명 확인(판매·결제 가능 여부)   ② 증명 정보   ③ 체인에 저장된 내용
 *   ④ 마루 공식 실명 확인(전역 한도 해제 여부)   ⑤ 받는 방법   ⑥ 화면이 확인하는 방법
 * 마루에서는 실명 확인(EAS 증명)이 없는 지갑의 판매글 올리기·결제를 체인(PCL)이 막는다.
 */
export function KycCard() {
  const { address } = useAccount()
  const app = useAttestation(address, KYC_SCHEMA)
  const official = useAttestation(address, OFFICIAL_KYC_SCHEMA)
  if (!KYC_SCHEMA || !address) return null

  const isTest = KYC_MODE === 'test'
  const refresh = () => {
    app.refetch()
    official.refetch()
  }

  return (
    <section className="card">
      <h2>
        실명 확인 <Tag kind="read" text="읽기 · EAS 증명" />
        {!app.loading && (
          <span className={`kyc ${app.valid ? 'ok' : 'no'}`}>
            {app.valid ? `✔ 본인 확인${isTest ? ' (테스트)' : ''}` : '본인 확인 전'}
          </span>
        )}
      </h2>

      {/* ① 할 수 있는 것 */}
      <ul className="checklist">
        <li className={app.valid ? 'ok' : 'no'}>판매글 올리기</li>
        <li className={app.valid ? 'ok' : 'no'}>안전결제로 구매</li>
        <li className={official.valid ? 'ok' : 'no'}>
          마루 전역 한도 해제 <span className="muted small">{official.valid ? '' : '(지금은 1회 200만 · 하루 1,000만 OKRW까지)'}</span>
        </li>
      </ul>
      {isTest && (
        <p className="muted small">
          지금 이 앱은 <b>테스트 스키마</b>로 실명 확인을 해요. 테스트 증명은 이 앱의 판매·결제만 열어 주고, 마루 전역 한도는 공식 KYC 증명이
          있어야 풀려요.
        </p>
      )}

      {/* ② ③ 증명 정보와 저장된 내용 */}
      {app.attestation && <AttestationDetails info={app} isTest={isTest} />}

      {/* ⑤ 받는 방법 */}
      {!app.valid && !app.loading && (isTest ? <TestGuide address={address} /> : <OfficialGuide />)}

      {/* ④ 공식 KYC 상태 (테스트 모드에서도 따로 보여 줌) */}
      {isTest && (
        <p className="small">
          마루 공식 실명 확인: {official.loading ? '확인 중…' : official.valid ? '✔ 있음' : '없음'}{' '}
          {!official.valid && !official.loading && (
            <a href="https://kyc-testnet.maroo.io" target="_blank" rel="noreferrer">
              kyc-testnet.maroo.io ↗
            </a>
          )}
        </p>
      )}

      <button className="ghost refresh" onClick={refresh}>
        ↻ 다시 확인
      </button>

      {/* ⑥ 학습용: 화면이 어떻게 확인하나 */}
      <details className="howto">
        <summary>화면은 어떻게 확인하나요?</summary>
        <ol className="small">
          <li>
            <b>Indexer</b>(<code>0x1000…0008</code>)에 "이 주소가 받은 이 스키마의 증명"을 최신순으로 물어봐요. 증명 번호(UID)가 돌아와요.
          </li>
          <li>
            <b>EAS</b>(<code>0x1000…0007</code>)에서 그 번호의 증명을 읽어 취소(revocationTime)·만료(expirationTime)를 확인해요.
          </li>
          <li>
            거래할 때는 마루 <b>PCL</b>이 똑같이 검사해서, 증명이 없으면 체인이 <code>EasNoAttestationReceived</code>로 막아요. 화면은 미리
            보여 주기만 해요.
          </li>
        </ol>
        <p className="muted small mono break">이 앱의 스키마: {KYC_SCHEMA}</p>
      </details>
    </section>
  )
}

function AttestationDetails({ info, isTest }: { info: AttestationInfo; isTest: boolean }) {
  const a = info.attestation!
  return (
    <>
      <dl className="detail kyc-detail">
        <dt>상태</dt>
        <dd>{info.revoked ? '취소됨 ❌' : info.expired ? '만료됨 ❌' : '유효 ✅'}</dd>
        <dt>발급 시각</dt>
        <dd>{formatTime(a.time)}</dd>
        <dt>만료</dt>
        <dd>{a.expirationTime === 0n ? '없음 (취소되기 전까지 유효)' : formatTime(a.expirationTime)}</dd>
        <dt>발급자</dt>
        <dd>
          {EXPLORER_URL ? (
            <a className="mono" href={`${EXPLORER_URL}/address/${a.attester}`} target="_blank" rel="noreferrer">
              {shortAddress(a.attester)} ↗
            </a>
          ) : (
            <span className="mono">{shortAddress(a.attester)}</span>
          )}{' '}
          <span className="muted small">{isTest ? '테스트 발급자 (실제 KYC 기관 아님)' : '마루 KYC 발급자'}</span>
        </dd>
        <dt>증명 번호</dt>
        <dd className="mono small break" title={a.uid}>
          {a.uid.slice(0, 10)}…{a.uid.slice(-8)}
        </dd>
      </dl>
      <div className="stored">
        <div className="small">
          <b>체인에 저장된 내용</b> <span className="muted">— 이름·전화번호는 저장되지 않아요</span>
        </div>
        <dl className="detail kyc-detail">
          {describeKycData(a.schema, a.data).map((row) => (
            <div key={row.label} className="contents">
              <dt className="mono small">{row.label}</dt>
              <dd className="small break">{row.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </>
  )
}

function TestGuide({ address }: { address: string }) {
  return (
    <div className="banner">
      <span className="banner-icon" aria-hidden>
        🧪
      </span>
      <div className="banner-body">
        <strong>테스트 증명을 받아야 해요</strong>
        <p className="muted small">
          개발 단계라 실제 카카오 본인 확인 대신 "테스트 발급자"(배포 지갑)가 증명을 줘요. 배포한 사람에게 아래 주소를 알려 주세요. 배포한
          사람은 <code>bash script/maroo/attest-test-kyc.sh 주소</code>로 발급해요.
        </p>
        <p className="mono small break">{address}</p>
      </div>
    </div>
  )
}

function OfficialGuide() {
  return (
    <div className="banner">
      <span className="banner-icon" aria-hidden>
        🪪
      </span>
      <div className="banner-body">
        <strong>카카오로 본인 확인을 해 주세요</strong>
        <ol className="muted small steps-list">
          <li>아래 버튼으로 kyc-testnet.maroo.io를 열고, 지금 MetaMask 계정을 연결해요.</li>
          <li>카카오로 본인 확인을 해요. 한국 휴대폰 번호가 필요하고, 한 사람당 지갑 하나만 연결돼요.</li>
          <li>돌아와서 "다시 확인"을 누르면 배지가 바뀌어요.</li>
        </ol>
        <a className="button-link" href="https://kyc-testnet.maroo.io" target="_blank" rel="noreferrer">
          본인 확인하러 가기 ↗
        </a>
      </div>
    </div>
  )
}
