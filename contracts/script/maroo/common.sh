#!/usr/bin/env bash
# 마루 PCL 스크립트 공통 설정.
#
# 왜 forge script가 아니라 cast(셸 스크립트)인가?
#   forge script는 보내기 전에 내 컴퓨터에서 먼저 실행(시뮬레이션)해 보는데,
#   마루의 PCL·EAS는 체인에 내장된 precompile(0x1000…0005 등)이라 내 컴퓨터의 EVM에는 없다.
#   그래서 cast send로 마루 노드에 직접 보낸다. (노드가 가스 추정 단계에서 대신 실행해 본다)
set -euo pipefail

CONTRACTS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$CONTRACTS_DIR"

RPC=maroo                       # foundry.toml [rpc_endpoints]
GAS_PRICE=${GAS_PRICE:-10000gwei}
ACCOUNT=${ACCOUNT:-dev}         # cast wallet import 로 만든 키스토어 이름

# 마루 precompile·preinstall 주소 (docs.maroo.io, IEas.getParams()로 확인)
PCL=0x1000000000000000000000000000000000000005
SCHEMA_REGISTRY=0x1000000000000000000000000000000000000006
EAS=0x1000000000000000000000000000000000000007
INDEXER=0x1000000000000000000000000000000000000008

# 마루 전역 정책이 쓰는 공식 KYC 스키마 ("bytes32 kakaoIdHash, uint8 version", kyc-testnet.maroo.io가 발급)
OFFICIAL_KYC_SCHEMA=0x3e448d939524a8f3e6a403502e57ce60ee10146292114a58f4bfd1b1d35f527d
# 우리가 만든 테스트용 스키마. 이름에 test를 넣어 실제 실명 확인과 헷갈리지 않게 한다
TEST_KYC_SCHEMA_STRING="bool testKycVerified, string note"

DEPLOY_FILE="deployments/450815.json"

# 키스토어 비밀번호를 한 번만 묻고, 이 스크립트가 끝나면 지우는 임시 파일(권한 600)에 둔다
PW_FILE=$(mktemp)
chmod 600 "$PW_FILE"
trap 'rm -f "$PW_FILE"' EXIT
read -r -s -p "키스토어($ACCOUNT) 비밀번호: " _pw; echo
printf '%s' "$_pw" > "$PW_FILE"; unset _pw

ME=$(cast wallet address --account "$ACCOUNT" --password-file "$PW_FILE")
echo "배포 지갑: $ME (잔고 $(cast balance "$ME" --rpc-url $RPC --ether) tOKRW)"

# 트랜잭션 보내고 영수증(JSON) 출력. 실패하면 스크립트 중단
send() {
  cast send --rpc-url $RPC --account "$ACCOUNT" --password-file "$PW_FILE" --gas-price "$GAS_PRICE" --json "$@"
}

# 영수증 JSON($1)에서 topic0($2)인 첫 로그를 찾는다
log_with_topic() {
  echo "$1" | jq -r --arg t "$2" '[.logs[] | select(.topics[0] == $t)][0]'
}

# EAS_POLICY 정책 내용: abi.encode(EasPolicy{easContract, indexContract, schemaUid})
eas_policy() {
  cast abi-encode "f(address,address,bytes32)" $EAS $INDEXER "$1"
}

# 실명 확인을 요구할 함수: 판매글 올리기, 구매 요청, 결제하기 (수락·구매확정·환불은 이미 실명 확인된 당사자라 막지 않음)
SEL_CREATE=$(cast sig "createListing(string,string,string,uint256)")
SEL_BUY=$(cast sig "buy(uint256)")
SEL_REQUEST=$(cast sig "requestPurchase(uint256)")

# 컨트랙트 정책을 schemaUid로 설정 (proxy, schema)
set_policies() {
  local proxy=$1 schema=$2 pol
  pol=$(eas_policy "$schema")
  local arg="($proxy,$ME,[(EAS_POLICY,$pol,$SEL_CREATE),(EAS_POLICY,$pol,$SEL_REQUEST),(EAS_POLICY,$pol,$SEL_BUY)])"
  # 먼저 시뮬레이션으로 오류가 없는지 확인 (가스 0)
  cast call --rpc-url $RPC --from "$ME" $PCL "changeContractPolicies((address,address,(string,bytes,bytes)[]))" "$arg" >/dev/null
  send $PCL "changeContractPolicies((address,address,(string,bytes,bytes)[]))" "$arg" >/dev/null
  echo "컨트랙트 정책 설정 완료: createListing·requestPurchase·buy 에 EAS_POLICY(schema $schema)"
}
