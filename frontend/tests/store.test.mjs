import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import ts from 'typescript'

// Compile isolated reducers in memory so tests also run on the supported Node 20 runtime.
async function loadReducer(name) {
  const source = await readFile(new URL(`../src/store/${name}.ts`, import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(source.replaceAll("'@reduxjs/toolkit'", JSON.stringify(import.meta.resolve('@reduxjs/toolkit'))), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  })
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
}
const { cartSlice, selectCartTotals, loadCart } = await loadReducer('cartSlice')
const { themeSlice } = await loadReducer('themeSlice')
const { add, updatePax, remove, clear, setOpen } = cartSlice.actions
const item = { batchId: 1, trekSlug: 'test', trekTitle: 'Test trek', startDate: '2026-11-01', endDate: '2026-11-02', price: 500, pax: 2, maxPax: 4, coverUrl: '', pickupPoints: ['Pune'] }

test('backpack replaces duplicate batches and clamps quantities and totals', () => {
  let state = cartSlice.reducer(undefined, add(item))
  state = cartSlice.reducer(state, add({ ...item, pax: 8 }))
  assert.equal(state.items.length, 1)
  assert.deepEqual(selectCartTotals({ cart: state }), { count: 4, total: 2000 })
  state = cartSlice.reducer(state, updatePax({ batchId: 1, pax: -2 }))
  assert.equal(state.items[0].pax, 1)
  state = cartSlice.reducer(state, updatePax({ batchId: 1, pax: NaN }))
  assert.equal(state.items[0].pax, 1)
  state = cartSlice.reducer(state, setOpen(true))
  assert.equal(state.open, true)
  assert.deepEqual(cartSlice.reducer(state, remove(1)).items, [])
  assert.deepEqual(cartSlice.reducer(state, clear()).items, [])
})

test('saved backpacks tolerate corrupt data and unavailable storage', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  try {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => JSON.stringify([null, {}, item]) } })
    assert.deepEqual(loadCart(), [item])
    globalThis.localStorage.getItem = () => '{'
    assert.deepEqual(loadCart(), [])
    globalThis.localStorage.getItem = () => { throw new Error('Storage disabled') }
    assert.deepEqual(loadCart(), [])
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else delete globalThis.localStorage
  }
})

test('theme supports explicit selection and toggling', () => {
  let state = themeSlice.reducer(undefined, themeSlice.actions.setTheme('dark'))
  assert.equal(state.value, 'dark')
  state = themeSlice.reducer(state, themeSlice.actions.toggle())
  assert.equal(state.value, 'light')
})
