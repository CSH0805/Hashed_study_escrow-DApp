/**
 * 마루 체인에 내장된 EAS·PCL에서 화면이 쓰는 부분만 옮긴 ABI.
 * 원본: @maroo-chain/contracts (precompiles/pcl/IPcl.sol, precompiles/eas/IEas.sol), 표준 EAS·Indexer 인터페이스
 */

/** EAS(증명 저장소)와 Indexer(주소 + 스키마로 증명 찾기) 주소. IEas.getParams()로 확인한 값 */
export const EAS_ADDRESS = '0x1000000000000000000000000000000000000007' as const
export const INDEXER_ADDRESS = '0x1000000000000000000000000000000000000008' as const

export const indexerAbi = [
  {
    type: 'function',
    name: 'getReceivedAttestationUIDs',
    stateMutability: 'view',
    inputs: [
      { name: 'recipient', type: 'address' },
      { name: 'schemaUID', type: 'bytes32' },
      { name: 'start', type: 'uint256' },
      { name: 'length', type: 'uint256' },
      { name: 'reverseOrder', type: 'bool' },
    ],
    outputs: [{ name: '', type: 'bytes32[]' }],
  },
] as const

export const easAbi = [
  {
    type: 'function',
    name: 'getAttestation',
    stateMutability: 'view',
    inputs: [{ name: 'uid', type: 'bytes32' }],
    outputs: [
      {
        name: '',
        type: 'tuple',
        components: [
          { name: 'uid', type: 'bytes32' },
          { name: 'schema', type: 'bytes32' },
          { name: 'time', type: 'uint64' },
          { name: 'expirationTime', type: 'uint64' },
          { name: 'revocationTime', type: 'uint64' },
          { name: 'refUID', type: 'bytes32' },
          { name: 'recipient', type: 'address' },
          { name: 'attester', type: 'address' },
          { name: 'revocable', type: 'bool' },
          { name: 'data', type: 'bytes' },
        ],
      },
    ],
  },
] as const

/** PCL이 거래를 막을 때 쓰는 오류. 시뮬레이션 결과를 이름으로 해석하려고 ABI에 합쳐 둔다 */
export const pclErrorAbi = [
  { type: 'error', name: 'EasAttestationRequired', inputs: [{ name: 'sender', type: 'address' }] },
  { type: 'error', name: 'EasNoAttestationReceived', inputs: [{ name: 'sender', type: 'address' }] },
  { type: 'error', name: 'EasAttestationLookupFailed', inputs: [{ name: 'sender', type: 'address' }] },
  { type: 'error', name: 'EasAttestationRevoked', inputs: [{ name: 'sender', type: 'address' }] },
  { type: 'error', name: 'EasAttestationExpired', inputs: [{ name: 'sender', type: 'address' }] },
  { type: 'error', name: 'VolumeAboveMaxLimit', inputs: [{ name: 'maxLimit', type: 'uint256' }, { name: 'value', type: 'uint256' }] },
  {
    type: 'error',
    name: 'ExceededPeriodicVolume',
    inputs: [
      { name: 'maxLimit', type: 'uint256' },
      { name: 'value', type: 'uint256' },
      { name: 'resetAt', type: 'uint256' },
    ],
  },
  { type: 'error', name: 'InAddressList', inputs: [{ name: 'listId', type: 'uint64' }, { name: 'account', type: 'address' }] },
  { type: 'error', name: 'Unauthorized', inputs: [] },
] as const

/**
 * 마루 공식 KYC 스키마 (kyc-testnet.maroo.io가 카카오 본인 확인 후 발급).
 * 마루 전역 PCL 정책도 이 스키마를 본다: 이 증명이 없으면 1회 200만, 하루 1,000만 OKRW까지만 보낼 수 있다.
 * (체인의 globalPolicies()를 해석해서 확인한 값)
 */
export const OFFICIAL_KYC_SCHEMA = '0x3e448d939524a8f3e6a403502e57ce60ee10146292114a58f4bfd1b1d35f527d' as const
