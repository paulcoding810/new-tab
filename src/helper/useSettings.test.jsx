import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { settingsStorage } from '.'
import useSettings from './useSettings'

describe('useSettings', () => {
  it('loads settings from storage', async () => {
    await settingsStorage.setValue({ blur: 10 })
    const { result } = renderHook(() => useSettings())

    expect(result.current[0]).toBeNull()
    await waitFor(() => expect(result.current[0]).toEqual({ blur: 10 }))
  })

  it('falls back to an empty object when nothing is stored', async () => {
    const { result } = renderHook(() => useSettings())
    await waitFor(() => expect(result.current[0]).toEqual({}))
  })

  it('picks up changes written elsewhere', async () => {
    await settingsStorage.setValue({ blur: 10 })
    const { result } = renderHook(() => useSettings())
    await waitFor(() => expect(result.current[0]).toEqual({ blur: 10 }))

    await act(() => settingsStorage.set('showsTime', true))

    await waitFor(() => expect(result.current[0]).toEqual({ blur: 10, showsTime: true }))
  })

  it('updates state immediately and persists the value', async () => {
    await settingsStorage.setValue({ blur: 10 })
    const { result } = renderHook(() => useSettings())
    await waitFor(() => expect(result.current[0]).not.toBeNull())

    let saved
    act(() => {
      saved = result.current[1]('blur', 50)
    })
    expect(result.current[0].blur).toBe(50)

    await act(() => saved)
    expect(await settingsStorage.get('blur')).toBe(50)
  })

  it('keeps setSetting stable across renders', async () => {
    const { result, rerender } = renderHook(() => useSettings())
    const first = result.current[1]
    rerender()
    expect(result.current[1]).toBe(first)
  })

  it('unsubscribes on unmount', async () => {
    const addListener = vi.spyOn(chrome.storage.onChanged, 'addListener')
    const removeListener = vi.spyOn(chrome.storage.onChanged, 'removeListener')
    const { unmount } = renderHook(() => useSettings())
    unmount()

    expect(removeListener).toHaveBeenCalledWith(addListener.mock.calls[0][0])
  })
})
