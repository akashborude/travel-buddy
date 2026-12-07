import React from 'react'
import { act, cleanup, render, renderHook, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { useApi, clearApiCache } from '../src/hooks/useApi'
import { Countdown } from '../src/components/booking/Countdown'
import { api } from '../src/lib/api'

vi.mock('../src/lib/api', () => ({ api: { get: vi.fn() }, errorMessage: (error: Error) => error.message }))
const get = vi.mocked(api.get)
beforeEach(() => { clearApiCache(); get.mockReset() })
afterEach(cleanup)

function Payment() {
  const { data, reload, loading } = useApi<{ expires: string }>('/orders/test', { cacheable: false })
  if (loading && !data) return <p>Loading</p>
  return data ? <div><input aria-label="UTR" defaultValue="123456789012" /><Countdown target={data.expires} onExpire={reload} /></div> : null
}

test('expired booking refreshes once without unmounting the payment form or looping', async () => {
  get.mockResolvedValue({ expires: '2020-01-01T00:00:00Z' })
  render(<Payment />)
  await waitFor(() => expect(get).toHaveBeenCalledTimes(2))
  const input = screen.getByLabelText('UTR')
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 30)) })
  expect(get).toHaveBeenCalledTimes(2)
  expect(screen.getByLabelText('UTR')).toBe(input)
})

test('refresh preserves data even on failure, and a new path never shows old data', async () => {
  get.mockResolvedValueOnce({ title: 'Old' })
  const { result, rerender } = renderHook(({ path }) => useApi<{ title: string }>(path, { cacheable: false }), { initialProps: { path: '/one' } })
  await waitFor(() => expect(result.current.data?.title).toBe('Old'))
  get.mockRejectedValueOnce(new Error('offline'))
  act(() => result.current.reload())
  expect(result.current.data?.title).toBe('Old')
  await waitFor(() => expect(result.current.error).toBe('offline'))
  expect(result.current.data?.title).toBe('Old')
  get.mockImplementationOnce(() => new Promise(() => {}))
  rerender({ path: '/two' })
  expect(result.current.data).toBeUndefined()
})

test('saving an edit refreshes mounted consumers and ignores pre-edit responses', async () => {
  let resolveOld!: (value: unknown) => void
  get.mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve }))
  const { result } = renderHook(() => useApi<{ title: string }>('/treks/test'))
  get.mockResolvedValue({ title: 'Edited' })
  act(() => clearApiCache())
  await waitFor(() => expect(result.current.data?.title).toBe('Edited'))
  await act(async () => resolveOld({ title: 'Old' }))
  expect(result.current.data?.title).toBe('Edited')
  const next = renderHook(() => useApi<{ title: string }>('/treks/test'))
  expect(next.result.current.data?.title).toBe('Edited')
})

test('returning from an admin tab refreshes displayed trek details', async () => {
  get.mockResolvedValueOnce({ title: 'Old' }).mockResolvedValue({ title: 'Edited' })
  const { result } = renderHook(() => useApi<{ title: string }>('/treks/test'))
  await waitFor(() => expect(result.current.data?.title).toBe('Old'))
  act(() => window.dispatchEvent(new Event('focus')))
  await waitFor(() => expect(result.current.data?.title).toBe('Edited'))
})

test('countdown notifies once per deadline even when the callback changes', () => {
  const first = vi.fn()
  const second = vi.fn()
  const { rerender } = render(<Countdown target="2020-01-01T00:00:00Z" onExpire={first} />)
  expect(first).toHaveBeenCalledTimes(1)
  rerender(<Countdown target="2020-01-01T00:00:00Z" onExpire={second} />)
  expect(second).not.toHaveBeenCalled()
  rerender(<Countdown target="2020-01-02T00:00:00Z" onExpire={second} />)
  expect(second).toHaveBeenCalledTimes(1)
})
