// 체인 읽기: 판매글의 판매자 주소처럼 "서버가 믿으면 안 되는 값"은 사용자 말이 아니라 체인에서 직접 읽는다.
import { createPublicClient, http, type Address } from 'viem'
import { config } from '../config.ts'
import { marketAbi } from './marketAbi.ts'

export const publicClient = createPublicClient({ chain: config.chain, transport: http(config.rpcUrl) })

/** [읽기] 판매글. 없으면 null (컨트랙트가 ListingNotFound로 되돌림) */
export async function getListing(id: bigint): Promise<{ seller: Address; title: string } | null> {
  try {
    const l = await publicClient.readContract({ address: config.market, abi: marketAbi, functionName: 'getListing', args: [id] })
    return { seller: l.seller, title: l.title }
  } catch {
    return null
  }
}
