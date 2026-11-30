import { useAccount } from 'wagmi'
import { useKycStatus } from '../../shared/hooks/useKycStatus'
import { KycNotice } from '../../shared/ui/KycNotice'
import { Tag } from '../../shared/ui/Tag'
import { TxStatus } from '../../shared/ui/TxStatus'
import { ListingFormFields } from './ListingFormFields'
import { useCreateListing } from './useCreateListing'
import { useListingForm } from './useListingForm'

/** "판매하기" 탭: 판매자가 물건을 올린다. 올리면 그 판매글 화면으로 이동 */
export function SellScreen({ onCreated }: { onCreated: (id: bigint) => void }) {
  const form = useListingForm()
  const { tx, submit } = useCreateListing(form, onCreated)
  const { address } = useAccount()
  const kyc = useKycStatus(address)
  const blocked = kyc.required && !kyc.verified

  return (
    <section className="card">
      <h2>
        내 물건 팔기 <Tag kind="write" />
      </h2>
      <p className="muted small lead">
        제목·설명·가격은 지금은 블록체인에 함께 저장돼요. (서버 단계에서 사진·설명은 서버로 옮겨요) 누구나 볼 수 있으니 개인정보는 적지 마세요.
      </p>

      <ListingFormFields form={form} disabled={tx.busy} />
      {form.problem && <p className="warn small">⚠️ {form.problem}</p>}
      <KycNotice status={kyc} action="판매글을 올릴" />

      <button className="primary block" disabled={!!form.problem || blocked || tx.busy} onClick={submit}>
        판매글 올리기
      </button>
      <TxStatus state={tx.state} />
    </section>
  )
}
