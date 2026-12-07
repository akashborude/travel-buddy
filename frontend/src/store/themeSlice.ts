import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

export type Theme = 'light' | 'dark'
export const themeSlice = createSlice({
  name: 'theme',
  initialState: { value: 'light' as Theme },
  reducers: {
    setTheme(state, action: PayloadAction<Theme>) { state.value = action.payload },
    toggle(state) { state.value = state.value === 'dark' ? 'light' : 'dark' },
  },
})
