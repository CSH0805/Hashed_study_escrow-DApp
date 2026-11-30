import { COIN_SYMBOL } from '../../config/network'
import { Thumb } from '../../shared/ui/Thumb'
import { PhotoUpload } from './PhotoUpload'
import type { ListingForm } from './useListingForm'

/** 글쓰기 화면처럼 라벨 위·큰 입력칸: 사진 링크, 제목, 가격, 설명 */
export function ListingFormFields({ form, disabled }: { form: ListingForm; disabled: boolean }) {
  const { fields, set } = form
  return (
    <>
      <div className="photo-row">
        <Thumb uri={fields.imageURI} size="lg" />
        <label>
          <span>
            사진 <span className="hint">선택 · 올리거나 이미지 주소를 붙여넣기</span>
          </span>
          <PhotoUpload onUploaded={set.imageURI} disabled={disabled} />
          <input
            inputMode="url"
            placeholder="https://…/photo.jpg"
            value={fields.imageURI}
            onChange={(e) => set.imageURI(e.target.value)}
            disabled={disabled}
          />
        </label>
      </div>
      <label>
        제목
        <input placeholder="예: 기계식 키보드 팝니다" value={fields.title} onChange={(e) => set.title(e.target.value)} disabled={disabled} />
      </label>
      <label>
        <span>
          가격 <span className="hint">구매자는 이 가격 그대로만 결제할 수 있어요</span>
        </span>
        <div className="price-input">
          <input inputMode="decimal" placeholder="30000" value={fields.priceText} onChange={(e) => set.priceText(e.target.value)} disabled={disabled} />
          <span className="unit">{COIN_SYMBOL}</span>
        </div>
      </label>
      <label>
        자세한 설명
        <textarea
          rows={5}
          placeholder="물건 상태, 사용 기간, 거래 장소 등을 적어 주세요."
          value={fields.description}
          onChange={(e) => set.description(e.target.value)}
          disabled={disabled}
        />
      </label>
    </>
  )
}
