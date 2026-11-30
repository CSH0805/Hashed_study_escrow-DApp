#!/usr/bin/env bash
# 테스트용 "실명 확인" 증명을 지갑 주소에 발급한다. (배포 지갑이 테스트 발급자)
#
#   실행 (contracts/ 폴더에서):  bash script/maroo/attest-test-kyc.sh 0x구매자주소 0x판매자주소 ...
#
#   ⚠️ 실제 실명 확인이 아니다. 우리가 만든 테스트 스키마에만 발급하며, 마루 공식 KYC 스키마에는 절대 쓰지 않는다.
#      (공식 증명은 kyc-testnet.maroo.io에서 카카오 본인 확인으로만 받는다)
#
#   EAS 증명은 만든 뒤 Indexer에 등록해야 PCL의 EAS_POLICY가 찾을 수 있다. (주소 + 스키마로 거꾸로 찾는 색인)
source "$(dirname "$0")/common.sh"

[ $# -ge 1 ] || { echo "사용법: bash script/maroo/attest-test-kyc.sh <주소> [주소...]"; exit 1; }
SCHEMA=$(jq -r .kycSchema "$DEPLOY_FILE")
[ "$(jq -r .kycMode "$DEPLOY_FILE")" = "test" ] || { echo "지금 정책이 테스트 스키마가 아니에요. (kycMode=$(jq -r .kycMode "$DEPLOY_FILE"))"; exit 1; }
ZERO32=0x0000000000000000000000000000000000000000000000000000000000000000
TOPIC=$(cast keccak "Attested(address,address,bytes32,bytes32)")

for WHO in "$@"; do
  DATA=$(cast abi-encode "f(bool,string)" true "test only - not real KYC")
  RECEIPT=$(send $EAS "attest((bytes32,(address,uint64,bool,bytes32,bytes,uint256)))" "($SCHEMA,($WHO,0,true,$ZERO32,$DATA,0))")
  ATT=$(log_with_topic "$RECEIPT" "$TOPIC" | jq -r '.data')
  send $INDEXER "indexAttestation(bytes32)" "$ATT" >/dev/null
  echo "✅ $WHO 테스트 증명 발급·색인: $ATT"
done
