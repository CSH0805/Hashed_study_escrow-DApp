// 서버가 쓰는 Market ABI: 판매글·거래 읽기와 이벤트. (contracts/src/Market.sol 과 같아야 한다)
export const marketAbi = [
  {
    type: 'function',
    name: 'getListing',
    stateMutability: 'view',
    inputs: [{ name: 'id', type: 'uint256' }],
    outputs: [
      {
        type: 'tuple',
        components: [
          { name: 'id', type: 'uint256' },
          { name: 'seller', type: 'address' },
          { name: 'price', type: 'uint256' },
          { name: 'title', type: 'string' },
          { name: 'description', type: 'string' },
          { name: 'imageURI', type: 'string' },
          { name: 'status', type: 'uint8' },
          { name: 'dealId', type: 'uint256' },
          { name: 'createdAt', type: 'uint64' },
        ],
      },
    ],
  },
  {
    type: 'function',
    name: 'getDeal',
    stateMutability: 'view',
    inputs: [{ name: 'id', type: 'uint256' }],
    outputs: [
      {
        type: 'tuple',
        components: [
          { name: 'id', type: 'uint256' },
          { name: 'listingId', type: 'uint256' },
          { name: 'buyer', type: 'address' },
          { name: 'seller', type: 'address' },
          { name: 'amount', type: 'uint256' },
          { name: 'deadline', type: 'uint64' },
          { name: 'status', type: 'uint8' },
        ],
      },
    ],
  },
  {
    type: 'function',
    name: 'getReservation',
    stateMutability: 'view',
    inputs: [{ name: 'id', type: 'uint256' }],
    outputs: [
      { name: 'buyer', type: 'address' },
      { name: 'payBy', type: 'uint64' },
      { name: 'active', type: 'bool' },
    ],
  },
  // 판매글 상태를 바꾸는 이벤트 (id = 판매글 번호)
  { type: 'event', name: 'ListingCreated', inputs: [{ name: 'id', type: 'uint256', indexed: true }, { name: 'seller', type: 'address', indexed: true }, { name: 'price', type: 'uint256', indexed: false }, { name: 'title', type: 'string', indexed: false }] },
  { type: 'event', name: 'ListingUpdated', inputs: [{ name: 'id', type: 'uint256', indexed: true }, { name: 'price', type: 'uint256', indexed: false }, { name: 'title', type: 'string', indexed: false }] },
  { type: 'event', name: 'ListingCancelled', inputs: [{ name: 'id', type: 'uint256', indexed: true }] },
  // v2: 구매 요청·수락(예약) — id = 판매글 번호
  { type: 'event', name: 'PurchaseRequested', inputs: [{ name: 'id', type: 'uint256', indexed: true }, { name: 'buyer', type: 'address', indexed: true }] },
  { type: 'event', name: 'PurchaseRequestCancelled', inputs: [{ name: 'id', type: 'uint256', indexed: true }, { name: 'buyer', type: 'address', indexed: true }] },
  { type: 'event', name: 'RequestAccepted', inputs: [{ name: 'id', type: 'uint256', indexed: true }, { name: 'buyer', type: 'address', indexed: true }, { name: 'payBy', type: 'uint64', indexed: false }] },
  { type: 'event', name: 'ReservationCancelled', inputs: [{ name: 'id', type: 'uint256', indexed: true }, { name: 'buyer', type: 'address', indexed: true }] },
  // 거래 상태를 바꾸는 이벤트 (id = 거래 번호)
  { type: 'event', name: 'DealCreated', inputs: [{ name: 'id', type: 'uint256', indexed: true }, { name: 'listingId', type: 'uint256', indexed: true }, { name: 'buyer', type: 'address', indexed: true }, { name: 'seller', type: 'address', indexed: false }, { name: 'amount', type: 'uint256', indexed: false }, { name: 'deadline', type: 'uint64', indexed: false }] },
  { type: 'event', name: 'DealReleased', inputs: [{ name: 'id', type: 'uint256', indexed: true }, { name: 'seller', type: 'address', indexed: true }, { name: 'amount', type: 'uint256', indexed: false }, { name: 'afterDeadline', type: 'bool', indexed: false }] },
  { type: 'event', name: 'DealRefunded', inputs: [{ name: 'id', type: 'uint256', indexed: true }, { name: 'buyer', type: 'address', indexed: true }, { name: 'amount', type: 'uint256', indexed: false }] },
  { type: 'event', name: 'DisputeOpened', inputs: [{ name: 'id', type: 'uint256', indexed: true }, { name: 'by', type: 'address', indexed: true }] },
  { type: 'event', name: 'DisputeResolved', inputs: [{ name: 'id', type: 'uint256', indexed: true }, { name: 'toSeller', type: 'bool', indexed: false }] },
] as const
