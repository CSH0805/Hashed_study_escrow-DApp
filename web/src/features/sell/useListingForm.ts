import { useState } from 'react'
import { useAccount } from 'wagmi'
import { parseCoin } from '../../shared/lib/amount'
import { validateListingForm } from './validateListingForm'

/** 판매글 입력값(제목·설명·사진 링크·가격)과 검사 결과 */
export function useListingForm() {
  const { address } = useAccount()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [imageURI, setImageURI] = useState('')
  const [priceText, setPriceText] = useState('')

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
