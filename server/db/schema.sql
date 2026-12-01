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

-- ───────── 인덱서: 체인 이벤트를 따라 판매글·거래를 복사해 두는 곳 ─────────
-- 체인이 원본이고 이건 "빨리 찾아보기 위한 사본"이다. 지워도 체인에서 다시 만들 수 있다.

-- 어디까지 읽었는지 (다음에 이어서 읽을 블록)
CREATE TABLE IF NOT EXISTS indexer_state (
  chain_id    INT          NOT NULL,
  market      CHAR(42)     NOT NULL,
  last_block  BIGINT       NOT NULL,
  updated_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (chain_id, market)
);

CREATE TABLE IF NOT EXISTS listings (
  chain_id    INT          NOT NULL,
  market      CHAR(42)     NOT NULL,
  id          BIGINT       NOT NULL,
  seller      CHAR(42)     NOT NULL,
  price       DECIMAL(65,0) NOT NULL,      -- wei. 18자리라 BIGINT로는 부족
  title       VARCHAR(100) NOT NULL,
  description TEXT         NOT NULL,
  image_uri   VARCHAR(300) NOT NULL,
  status      TINYINT      NOT NULL,       -- 0 판매중 1 예약중 2 거래완료 3 판매취소
  deal_id     BIGINT       NOT NULL,
  created_at  BIGINT       NOT NULL,       -- 체인의 블록 시각(초)
  PRIMARY KEY (chain_id, market, id),
  INDEX idx_listings_status (chain_id, market, status, id),
  INDEX idx_listings_seller (seller)
);

CREATE TABLE IF NOT EXISTS deals (
  chain_id    INT          NOT NULL,
  market      CHAR(42)     NOT NULL,
  id          BIGINT       NOT NULL,
  listing_id  BIGINT       NOT NULL,
  buyer       CHAR(42)     NOT NULL,
  seller      CHAR(42)     NOT NULL,
  amount      DECIMAL(65,0) NOT NULL,
  deadline    BIGINT       NOT NULL,
  status      TINYINT      NOT NULL,       -- 0 보관 중 1 지급완료 2 환불완료 3 분쟁 중
  PRIMARY KEY (chain_id, market, id),
  INDEX idx_deals_buyer (buyer),
  INDEX idx_deals_seller (seller)
);

-- v2: 판매자가 수락한 구매자와 결제 기한 (pay_by가 지나면 예약은 체인에서 저절로 풀림)
CREATE TABLE IF NOT EXISTS listing_reservations (
  chain_id    INT          NOT NULL,
  market      CHAR(42)     NOT NULL,
  listing_id  BIGINT       NOT NULL,
  buyer       CHAR(42)     NOT NULL,
  pay_by      BIGINT       NOT NULL,
  PRIMARY KEY (chain_id, market, listing_id)
);

-- ───────── 사진 업로드 ─────────
-- 파일 이름 = 내용의 SHA-256. 같은 사진은 한 번만 저장되고, 이름만 보고 내용이 바뀌지 않았는지 확인할 수 있다.
CREATE TABLE IF NOT EXISTS uploads (
  sha256      CHAR(64)     PRIMARY KEY,
  ext         VARCHAR(5)   NOT NULL,
  mime        VARCHAR(30)  NOT NULL,
  size        INT          NOT NULL,
  uploader    CHAR(42)     NOT NULL,
  created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);
