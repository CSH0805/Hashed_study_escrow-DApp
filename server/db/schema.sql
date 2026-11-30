-- 마루 당근 서버 DB 구조 (MySQL 8)
-- 원칙: 돈·거래 상태는 체인이 진실. 서버에는 체인에 올리기 곤란한 것(로그인 세션, 채팅)만 둔다.

-- 지갑 서명 로그인(SIWE)용 일회용 숫자. 같은 서명을 두 번 못 쓰게(재사용 공격 방지) 쓰고 나면 지운다.
CREATE TABLE IF NOT EXISTS auth_nonces (
  nonce       VARCHAR(128) PRIMARY KEY, -- viem generateSiweNonce()는 96자
  created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 로그인 세션. 토큰 원문은 쿠키에만 있고, DB에는 해시만 저장한다 (DB가 새도 세션을 훔칠 수 없게)
CREATE TABLE IF NOT EXISTS sessions (
  token_hash  CHAR(64)     PRIMARY KEY,
  address     CHAR(42)     NOT NULL,
  expires_at  TIMESTAMP    NOT NULL,
  created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_sessions_address (address)
);

-- 채팅방: 판매글 하나에 구매 희망자마다 한 방. 판매자 주소는 방을 만들 때 체인에서 읽어 와 저장
CREATE TABLE IF NOT EXISTS chat_rooms (
  id          BIGINT       AUTO_INCREMENT PRIMARY KEY,
  chain_id    INT          NOT NULL,
  market      CHAR(42)     NOT NULL,
  listing_id  BIGINT       NOT NULL,
  buyer       CHAR(42)     NOT NULL,
  seller      CHAR(42)     NOT NULL,
  created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_room (chain_id, market, listing_id, buyer),
  INDEX idx_rooms_buyer (buyer),
  INDEX idx_rooms_seller (seller)
);

CREATE TABLE IF NOT EXISTS messages (
  id          BIGINT       AUTO_INCREMENT PRIMARY KEY,
  room_id     BIGINT       NOT NULL,
  sender      CHAR(42)     NOT NULL,
  body        VARCHAR(1000) NOT NULL,
  created_at  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_messages_room (room_id, id),
  CONSTRAINT fk_messages_room FOREIGN KEY (room_id) REFERENCES chat_rooms(id) ON DELETE CASCADE
);
