import { decodeAbiParameters, type Hex } from 'viem'
import { OFFICIAL_KYC_SCHEMA } from '../../shared/lib/marooAbi'

/** 증명 안에 "무엇이 저장돼 있는지"를 사람이 읽을 수 있게 풀어 쓴다. 스키마마다 데이터 모양이 다르다 */
export function describeKycData(schema: Hex, data: Hex): { label: string; value: string }[] {
  try {
    if (schema.toLowerCase() === OFFICIAL_KYC_SCHEMA) {
      // "bytes32 kakaoIdHash, uint8 version"
      const [hash, version] = decodeAbiParameters([{ type: 'bytes32' }, { type: 'uint8' }], data)
      return [
        { label: '카카오 ID 해시', value: `${hash.slice(0, 10)}…${hash.slice(-6)} (원래 ID는 알 수 없는 값)` },
        { label: '버전', value: String(version) },
      ]
    }
    // 우리 테스트 스키마 "bool testKycVerified, string note"
    const [ok, note] = decodeAbiParameters([{ type: 'bool' }, { type: 'string' }], data)
    return [
      { label: 'testKycVerified', value: String(ok) },
      { label: 'note', value: note },
    ]
  } catch {
    return [{ label: '데이터', value: `${data.slice(0, 18)}… (해석할 수 없는 형식)` }]
  }
}
