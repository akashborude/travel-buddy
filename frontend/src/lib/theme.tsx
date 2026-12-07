import { useMemo } from 'react'
import { bindActionCreators } from '@reduxjs/toolkit'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { themeSlice } from '@/store/themeSlice'
export type { Theme } from '@/store/themeSlice'

export function useTheme() {
  const theme = useAppSelector(state => state.theme.value)
  const dispatch = useAppDispatch()
  const actions = useMemo(() => { const bound = bindActionCreators(themeSlice.actions, dispatch); return { setTheme: bound.setTheme, toggle: () => bound.toggle() } }, [dispatch])
  return { theme, ...actions }
}

