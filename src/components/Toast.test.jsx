import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { showToast, Toast, toastRef } from './Toast'

describe('Toast', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    render(<Toast ref={toastRef} />)
  })
  afterEach(() => vi.useRealTimers())

  it('shows a message and hides it after the duration', () => {
    act(() => showToast('Saved', 1000))
    expect(screen.getByRole('status').textContent).toBe('Saved')

    act(() => vi.advanceTimersByTime(1000))
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('restarts the timer when a new toast replaces an old one', () => {
    act(() => showToast('First', 1000))
    act(() => vi.advanceTimersByTime(900))
    act(() => showToast('Second', 1000))
    act(() => vi.advanceTimersByTime(500))

    expect(screen.getByRole('status').textContent).toBe('Second')
  })

  it('runs the action and hides the toast when its button is clicked', () => {
    const onClick = vi.fn()
    act(() => showToast('Deleted', { duration: 5000, action: { label: 'Undo', onClick } }))

    fireEvent.click(screen.getByText('Undo'))

    expect(onClick).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('keeps an action toast when a plain message is shown', () => {
    const onClick = vi.fn()
    act(() => showToast('Deleted', { duration: 5000, action: { label: 'Undo', onClick } }))
    act(() => showToast('Applied', 1000))

    expect(screen.getAllByRole('status').map((el) => el.textContent)).toEqual([
      'DeletedUndo',
      'Applied',
    ])
    act(() => vi.advanceTimersByTime(1000))
    fireEvent.click(screen.getByText('Undo'))
    expect(onClick).toHaveBeenCalled()
  })
})
