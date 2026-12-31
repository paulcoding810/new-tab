import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import SearchBox from './SearchBox'

describe('SearchBox', () => {
  it('names the engine and navigates to its results on submit', () => {
    const navigate = vi.fn()
    render(<SearchBox engine="brave" navigate={navigate} />)
    const input = screen.getByRole('searchbox', { name: 'Search the web' })

    expect(input.placeholder).toBe('Search Brave or type a URL')
    fireEvent.change(input, { target: { value: 'weather' } })
    fireEvent.submit(screen.getByRole('search'))

    expect(navigate).toHaveBeenCalledWith('https://search.brave.com/search?q=weather')
  })

  it('does nothing for an empty query', () => {
    const navigate = vi.fn()
    render(<SearchBox navigate={navigate} />)

    fireEvent.submit(screen.getByRole('search'))

    expect(navigate).not.toHaveBeenCalled()
  })
})
