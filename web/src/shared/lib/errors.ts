import {
  BaseError,
  ChainMismatchError,
  ContractFunctionRevertedError,
  UnauthorizedProviderError,
  UserRejectedRequestError,
} from 'viem'
import { FAUCET_URL, GAS_SYMBOL, IS_LOCAL, NETWORK_NAME, TARGET_CHAIN } from '../../config/network'

const WRONG_CHAIN = `MetaMask의 네트워크가 ${NETWORK_NAME}(${TARGET_CHAIN.id})이 아니에요. 상단의 "${NETWORK_NAME}로 전환" 버튼을 눌러 주세요.`

/**
 * 컨트랙트의 custom error 이름 → 한국어 안내.
 * Market.sol에서 require("문자열") 대신 custom error를 쓴 덕분에,
 * 화면에서 "어떤 규칙에 걸렸는지"를 이름으로 정확히 구분할 수 있다.
 */
const CONTRACT_ERRORS: Record<string, string> = {
  // 판매글
  ZeroPrice: '가격은 0보다 커야 해요.',
  EmptyTitle: '제목을 입력해 주세요.',
  TooLong: '글이 너무 길어요. (제목 100바이트, 설명 1,000바이트, 사진 링크 300바이트까지)',
  ListingNotFound: '존재하지 않는 판매글이에요.',
  ListingNotActive: '판매중인 글이 아니에요. 이미 다른 사람이 결제했거나 판매가 끝났어요.',
  SellerCannotBuy: '내가 올린 물건은 살 수 없어요.',
  AlreadyRequested: '이미 구매 요청을 보냈어요. 판매자가 고르기를 기다려 주세요.',
  NotRequested: '구매 요청을 보낸 사람만 고를 수 있어요. (요청을 취소했을 수 있어요)',
  ReservationActive: '이미 다른 분과 예약 중이에요. 예약을 취소하거나 결제 기한이 지난 뒤에 다시 시도해 주세요.',
  NotReservedBuyer: '판매자가 나를 구매자로 고른 뒤에 결제할 수 있어요. 먼저 "구매 요청"을 보내 주세요.',
  ReservationExpired: '결제 기한이 지나 예약이 풀렸어요. 판매자에게 다시 골라 달라고 요청해 주세요.',
  WrongPayment: '보낸 금액이 판매 가격과 달라요. 새로고침해서 가격을 다시 확인해 주세요.',
  // 거래
  DealNotFound: '존재하지 않는 거래예요.',
  NotBuyer: '이 거래의 구매자만 할 수 있어요.',
  NotSeller: '이 판매글·거래의 판매자만 할 수 있어요.',
  NotParty: '이 거래의 구매자나 판매자만 분쟁을 신청할 수 있어요.',
  DealNotFunded: '이미 끝났거나 분쟁 중인 거래라 처리할 수 없어요.',
  DealNotDisputed: '분쟁 중인 거래가 아니에요.',
  DeadlineNotPassed: '아직 구매확정 기한 전이에요. 기한이 지난 뒤에 다시 시도해 주세요.',
  TransferFailed: '받는 쪽에 돈을 보내지 못했어요. (마루에서는 PCL 규칙에 막혔을 수 있어요) "분쟁 신청"으로 중재자에게 맡겨 주세요.',
  // 관리
  NotOwner: '관리자만 할 수 있어요.',
  NotArbiter: '중재자만 할 수 있어요.',
  ReentrancyGuardReentrantCall: '재진입 호출이 차단됐어요.',
  // 마루 PCL (체인의 규제 레이어)
  EasAttestationRequired: '실명 확인(KYC) 증명이 필요한 거래예요. 내 지갑 탭에서 확인 방법을 봐 주세요.',
  EasAttestationLookupFailed: '실명 확인 증명을 조회하지 못했어요. 잠시 후 다시 시도해 주세요.',
  Unauthorized: '권한이 없는 요청이에요.',
  InAddressList: '차단 목록에 있는 지갑이라 거래할 수 없어요.',
  EasNoAttestationReceived: '실명 확인(KYC) 증명이 없는 지갑이에요. 내 지갑 탭에서 확인 방법을 봐 주세요.',
  EasAttestationRevoked: '실명 확인 증명이 취소됐어요. 다시 본인 확인을 해 주세요.',
  EasAttestationExpired: '실명 확인 증명이 만료됐어요. 다시 본인 확인을 해 주세요.',
  ExceededPeriodicVolume: '오늘 보낼 수 있는 한도를 넘었어요. (실명 미확인 지갑은 하루 1,000만 OKRW)',
  VolumeAboveMaxLimit: '한 번에 보낼 수 있는 한도를 넘었어요. (실명 미확인 지갑은 1회 200만 OKRW)',
}

/** 어떤 오류든 사용자에게 보여줄 한국어 문장으로 바꾼다. */
export function toKoreanError(err: unknown, context: 'tx' | 'connect' | 'switch' = 'tx'): string {
  if (err instanceof BaseError) {
    // 1) 사용자가 MetaMask 창에서 "거부"를 누르거나 창을 닫은 경우 (EIP-1193 오류 코드 4001)
    if (err.walk((e) => e instanceof UserRejectedRequestError) || err.name === 'UserRejectedRequestError') {
      if (context === 'connect') return '지갑 연결 요청을 거절했어요(또는 창을 닫았어요). 다시 "지갑 연결"을 눌러 주세요.'
      if (context === 'switch') return `${NETWORK_NAME} 네트워크 전환을 거절했어요. 전환해야 트랜잭션을 보낼 수 있어요.`
      return '지갑에서 서명을 거절했어요. 트랜잭션이 전송되지 않았으니 가스도 나가지 않았어요.'
    }
    // EIP-1193 오류 코드 4100: 이 사이트에 해당 계정/네트워크 권한을 주지 않음
    if (err.walk((e) => e instanceof UnauthorizedProviderError)) {
      return `MetaMask가 이 사이트에 계정 또는 ${NETWORK_NAME} 네트워크 사용을 허용하지 않았어요. MetaMask의 이 사이트 연결 설정에서 계정과 ${NETWORK_NAME} 네트워크를 허용해 주세요.`
    }
    if (err.walk((e) => e instanceof ChainMismatchError)) {
      return WRONG_CHAIN
    }

    // 2) 컨트랙트가 revert한 경우 → custom error 이름으로 안내
    const reverted = err.walk((e) => e instanceof ContractFunctionRevertedError)
    if (reverted instanceof ContractFunctionRevertedError) {
      const name = reverted.data?.errorName ?? ''
      return CONTRACT_ERRORS[name] ?? `컨트랙트가 거부했어요: ${name || reverted.shortMessage}`
    }

    // 3) 자주 막히는 환경 문제
    const msg = `${err.shortMessage} ${err.details ?? ''}`.toLowerCase()
    if (msg.includes('insufficient funds')) {
      return IS_LOCAL
        ? '물건값이나 가스비로 낼 ETH가 부족해요. MetaMask에서 Anvil 테스트 계정(구매자/판매자)을 선택했는지 확인해 주세요.'
        : `물건값이나 가스비로 낼 ${GAS_SYMBOL}가 부족해요. ${FAUCET_URL}에서 이 계정으로 받아 주세요.`
    }
    if (msg.includes('nonce')) {
      if (!IS_LOCAL) return 'nonce가 맞지 않아요. 앞서 보낸 트랜잭션이 아직 대기 중일 수 있어요. 잠시 기다렸다가 다시 시도해 주세요.'
      return 'nonce가 맞지 않아요. Anvil을 재시작했다면 web/ 폴더에서 `npm run fix-nonce`를 실행하거나, MetaMask 설정에서 "논스"를 검색해 "활동 및 논스 데이터 지우기"를 눌러 주세요.'
    }
    if (msg.includes('fetch') || msg.includes('http request failed') || msg.includes('econnrefused')) {
      return IS_LOCAL
        ? 'Anvil 노드(127.0.0.1:8545)에 연결할 수 없어요. 터미널에서 anvil이 켜져 있는지 확인해 주세요.'
        : `${NETWORK_NAME} 노드(RPC)에 연결할 수 없어요. 공개 노드가 잠시 막혔을 수 있으니 잠시 후 새로고침해 주세요.`
    }
    if (msg.includes('chain') && msg.includes('match')) {
      return WRONG_CHAIN
    }
    return err.shortMessage
  }
  return err instanceof Error ? err.message : String(err)
}
