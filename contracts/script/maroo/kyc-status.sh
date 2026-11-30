#!/usr/bin/env bash
# 지갑 주소들의 실명 확인(EAS 증명) 상태를 본다. 읽기만 하므로 키·비밀번호가 필요 없다.
#
#   실행 (contracts/ 폴더에서):  bash script/maroo/kyc-status.sh <주소> [주소...]
#
#   보여 주는 것
#     - 테스트 스키마 증명 (이 앱의 지금 정책, attest-test-kyc.sh로 발급)
#     - 마루 공식 KYC 증명 (kyc-testnet.maroo.io 카카오 본인 확인, 마루 전역 한도 해제)
#     - 이 앱 Market이 지금 어떤 스키마를 요구하는지
set -euo pipefail
cd "$(dirname "$0")/../.."
RPC=maroo
EAS=0x1000000000000000000000000000000000000007
INDEXER=0x1000000000000000000000000000000000000008
OFFICIAL=0x3e448d939524a8f3e6a403502e57ce60ee10146292114a58f4bfd1b1d35f527d
TEST=$(cast keccak "$(cast concat-hex "$(cast from-utf8 "bool testKycVerified, string note")" 0x0000000000000000000000000000000000000000 0x01)")
POLICY=$(jq -r '.kycSchema // empty' deployments/450815.json)

[ $# -ge 1 ] || { echo "사용법: bash script/maroo/kyc-status.sh <주소> [주소...]"; exit 1; }

check() { # 주소, 스키마 → "유효 (발급자 …, 발급 …)" / "없음" / "취소됨"
  local uids uid att
  uids=$(cast call $INDEXER "getReceivedAttestationUIDs(address,bytes32,uint256,uint256,bool)(bytes32[])" "$1" "$2" 0 1 true --rpc-url $RPC)
  uid=$(echo "$uids" | tr -d '[] ')
  [ -n "$uid" ] || { echo "없음"; return; }
  att=$(cast call $EAS "getAttestation(bytes32)((bytes32,bytes32,uint64,uint64,uint64,bytes32,address,address,bool,bytes))" "$uid" --rpc-url $RPC)
  local revoked attester time
  revoked=$(echo "$att" | awk -F', ' '{print $5}' | awk '{print $1}')
  attester=$(echo "$att" | awk -F', ' '{print $8}')
  time=$(echo "$att" | awk -F', ' '{print $3}' | awk '{print $1}')
  if [ "$revoked" != "0" ]; then echo "취소됨 (uid $uid)"; else echo "유효 (발급자 $attester, 발급 $(date -r "$time" '+%Y-%m-%d %H:%M'))"; fi
}

echo "이 앱 Market 정책 스키마: ${POLICY:-없음} $([ "$POLICY" = "$OFFICIAL" ] && echo '(공식 KYC)' || ([ "$POLICY" = "$TEST" ] && echo '(테스트)'))"
for WHO in "$@"; do
  echo "── $WHO"
  echo "   테스트 증명 : $(check "$WHO" "$TEST")"
  echo "   공식 KYC    : $(check "$WHO" "$OFFICIAL")"
done
