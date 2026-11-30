import { useState } from 'react'
import { useAccount } from 'wagmi'
import { parseCoin } from '../../shared/lib/amount'
import { validateListingForm } from './validateListingForm'

type Initial = { title: string; description: string; imageURI: string; priceText: string }

/** 판매글 입력값(제목·설명·사진 링크·가격)과 검사 결과. 수정 화면은 기존 값을 initial로 넘긴다 */
export function useListingForm(initial?: Initial) {
  const { address } = useAccount()
  const [title, setTitle] = useState(initial?.title ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [imageURI, setImageURI] = useState(initial?.imageURI ?? '')
  const [priceText, setPriceText] = useState(initial?.priceText ?? '')

  const price = parseCoin(priceText)
  const problem = validateListingForm({ me: address, title, description, imageURI, price })

  return {
    fields: { title, description, imageURI, priceText },
    set: { title: setTitle, description: setDescription, imageURI: setImageURI, priceText: setPriceText },
    values: { title: title.trim(), description: description.trim(), imageURI: imageURI.trim(), price },
    problem,
    reset: () => {
      setTitle('')
      setDescription('')
      setImageURI('')
      setPriceText('')
    },
  }
}

export type ListingForm = ReturnType<typeof useListingForm>
