#!/usr/bin/env bash
# 4단계: Market을 마루 PCL 프록시로 배포하고 "실명 확인 필수" 정책을 붙인다.
#
#   실행 (contracts/ 폴더에서):  bash script/maroo/deploy-pcl-market.sh
#
#   하는 일
#     ① 로직은 이미 배포한 Market 로직을 다시 쓴다 (코드만 있는 컨트랙트라 여러 프록시가 같이 써도 됨)
#     ② PCL.deployPclProxy(Transparent)로 프록시 배포 + initialize 실행 → 배포 지갑이 PCL 컨트랙트 관리자가 됨
#     ③ 테스트용 KYC 스키마를 EAS에 등록 (이미 있으면 건너뜀)
#     ④ PCL.changeContractPolicies: createListing·buy를 부를 때 그 스키마의 증명이 있어야 통과
#     ⑤ deployments/450815.json 갱신 (이전 프록시 기록은 deployments/history/ 로 보관)
#
#   환경 변수: CONFIRM_PERIOD(기본 600초), ARBITER(기본 배포 지갑), LOGIC(기본 기존 로직)
source "$(dirname "$0")/common.sh"

LOGIC=${LOGIC:-$(jq -r .MarketLogic "$DEPLOY_FILE")}
ARBITER=${ARBITER:-$ME}
CONFIRM_PERIOD=${CONFIRM_PERIOD:-600}
[ "$(cast code "$LOGIC" --rpc-url $RPC)" != "0x" ] || { echo "로직 $LOGIC 에 코드가 없어요"; exit 1; }
echo "① 로직: $LOGIC"

# ② PCL 프록시 배포
INIT=$(cast calldata "initialize(address,address,uint64)" "$ME" "$ARBITER" "$CONFIRM_PERIOD")
INIT_DATA=$(cast abi-encode "f(address,address,bytes)" "$LOGIC" "$ME" "$INIT")
START_BLOCK=$(cast block-number --rpc-url $RPC)
RECEIPT=$(send $PCL "deployPclProxy(uint8,uint256,bytes)" 1 0 "$INIT_DATA")
TOPIC=$(cast keccak "PclProxyDeployed(address,address,uint8)")
PROXY=$(cast parse-bytes32-address "$(log_with_topic "$RECEIPT" "$TOPIC" | jq -r '.topics[1]')")
echo "② PCL 프록시: $PROXY (pclProxy 등록: $(cast call $PCL 'pclProxy(address)((uint8,address,address))' "$PROXY" --rpc-url $RPC))"

# ③ 테스트 스키마 등록 (UID는 내용으로 정해지므로 시뮬레이션으로 미리 알 수 있다)
ZERO=0x0000000000000000000000000000000000000000
TEST_SCHEMA=$(cast keccak "$(cast concat-hex "$(cast from-utf8 "$TEST_KYC_SCHEMA_STRING")" $ZERO 0x01)")
EXISTING=$(cast call $SCHEMA_REGISTRY "getSchema(bytes32)((bytes32,address,bool,string))" "$TEST_SCHEMA" --rpc-url $RPC)
if [[ "$EXISTING" == "(0x0000000000000000000000000000000000000000000000000000000000000000"* ]]; then
  send $SCHEMA_REGISTRY "register(string,address,bool)" "$TEST_KYC_SCHEMA_STRING" $ZERO true >/dev/null
  echo "③ 테스트 스키마 등록: $TEST_SCHEMA"
else
  echo "③ 테스트 스키마는 이미 있어요: $TEST_SCHEMA"
fi

# ④ 컨트랙트 정책
set_policies "$PROXY" "$TEST_SCHEMA"

# ⑤ 주소 파일
mkdir -p deployments/history
cp "$DEPLOY_FILE" "deployments/history/450815-before-pcl.json"
jq -n --arg m "$PROXY" --arg l "$LOGIC" --argjson s "$START_BLOCK" --arg k "$TEST_SCHEMA" \
  '{chainId: 450815, Market: $m, MarketLogic: $l, startBlock: $s, pcl: true, kycSchema: $k, kycMode: "test"}' > "$DEPLOY_FILE"
echo "⑤ $DEPLOY_FILE 갱신 완료. web/ 에서 npm run sync 를 실행하세요."
echo
echo "다음: 테스트 증명 발급 → bash script/maroo/attest-test-kyc.sh <지갑 주소>"
