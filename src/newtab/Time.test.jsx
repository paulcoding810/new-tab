import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Time from './Time'

describe('Time', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 0, 1, 9, 5, 30))
  })
  afterEach(() => vi.useRealTimers())

  it('shows zero-padded hours and minutes', () => {
    render(<Time />)
    expect(screen.getByText('09:05')).toBeTruthy()
  })

  it('updates exactly at the next minute boundary', () => {
    render(<Time />)

    act(() => vi.advanceTimersByTime(29_999))
    expect(screen.getByText('09:05')).toBeTruthy()

    act(() => vi.advanceTimersByTime(1))
    expect(screen.getByText('09:06')).toBeTruthy()

    act(() => vi.advanceTimersByTime(60_000))
    expect(screen.getByText('09:07')).toBeTruthy()
  })

  it('schedules a single timer for the next minute rather than polling', () => {
    const setTimeout = vi.spyOn(globalThis, 'setTimeout')
    render(<Time />)

    expect(vi.getTimerCount()).toBe(1)
    expect(setTimeout).toHaveBeenLastCalledWith(expect.any(Function), 30_000)
  })

  it('refreshes when the tab becomes visible again', () => {
    render(<Time />)
    vi.setSystemTime(new Date(2026, 0, 1, 11, 42, 10))

    act(() => document.dispatchEvent(new Event('visibilitychange')))

    expect(screen.getByText('11:42')).toBeTruthy()
    expect(vi.getTimerCount()).toBe(1)
  })

  it('clears its timer on unmount', () => {
    const { unmount } = render(<Time />)
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('shows a 12-hour time with AM or PM', () => {
    vi.setSystemTime(new Date(2026, 0, 1, 0, 5, 30))
    const { rerender } = render(<Time hour12 />)
    expect(screen.getByText('12:05')).toBeTruthy()
    expect(screen.getByText('AM')).toBeTruthy()

    vi.setSystemTime(new Date(2026, 0, 1, 15, 5, 30))
    rerender(<Time hour12={false} />)
    rerender(<Time hour12 />)
    expect(screen.getByText('3:05')).toBeTruthy()
    expect(screen.getByText('PM')).toBeTruthy()
  })

  it('shows the date only when asked', () => {
    const day = new Date(2026, 0, 1).toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    })
    const { rerender } = render(<Time />)
    expect(screen.queryByText(day)).toBeNull()

    rerender(<Time showsDate />)
    expect(screen.getByText(day)).toBeTruthy()
  })
})
