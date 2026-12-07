import { useMemo } from 'react'
import { bindActionCreators } from '@reduxjs/toolkit'
import { useAppDispatch, useAppSelector } from './hooks'
import { cartSlice, selectCartTotals } from './cartSlice'
export type { CartItem } from './cartSlice'

export function useCart() {
  const dispatch = useAppDispatch()
  const { items, open } = useAppSelector(state => state.cart)
  const totals = useAppSelector(selectCartTotals)
  const actions = useMemo(() => {
    const bound = bindActionCreators(cartSlice.actions, dispatch)
    return { ...bound, clear: () => bound.clear(), updatePax: (batchId: number, pax: number) => bound.updatePax({ batchId, pax }) }
  }, [dispatch])
  return { items, open, ...totals, ...actions }
}

