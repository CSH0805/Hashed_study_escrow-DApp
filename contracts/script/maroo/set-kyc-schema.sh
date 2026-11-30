#!/usr/bin/env bash
# 실명 확인 정책이 쓸 스키마를 바꾼다.
#
#   bash script/maroo/set-kyc-schema.sh test       우리가 만든 테스트 스키마 (attest-test-kyc.sh로 발급)
#   bash script/maroo/set-kyc-schema.sh official   마루 공식 KYC 스키마 (kyc-testnet.maroo.io 카카오 본인 확인)
#
#   PCL 컨트랙트 관리자(= PCL 프록시를 배포한 지갑)만 바꿀 수 있다.
source "$(dirname "$0")/common.sh"

MODE=${1:-}
PROXY=$(jq -r .Market "$DEPLOY_FILE")
case "$MODE" in
  official) SCHEMA=$OFFICIAL_KYC_SCHEMA ;;
  test) ZERO=0x0000000000000000000000000000000000000000
        SCHEMA=$(cast keccak "$(cast concat-hex "$(cast from-utf8 "$TEST_KYC_SCHEMA_STRING")" $ZERO 0x01)") ;;
  *) echo "사용법: bash script/maroo/set-kyc-schema.sh test|official"; exit 1 ;;
esac
set_policies "$PROXY" "$SCHEMA"
tmp=$(mktemp); jq --arg k "$SCHEMA" --arg m "$MODE" '.kycSchema=$k | .kycMode=$m' "$DEPLOY_FILE" > "$tmp" && mv "$tmp" "$DEPLOY_FILE"
echo "$DEPLOY_FILE 갱신 (kycMode=$MODE). web/ 에서 npm run sync 를 실행하세요."
