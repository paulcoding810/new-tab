import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import Shortcuts from './Shortcuts'

const site = (url, title) => ({ url, title })

describe('Shortcuts', () => {
  it('links up to eight web sites with their title and initial', async () => {
    chrome.topSites = {
      get: vi.fn(async () => [
        site('https://www.github.com/', 'GitHub'),
        site('chrome://settings/', 'Settings'),
        ...Array.from({ length: 9 }, (_, i) => site(`https://s${i}.test/`, '')),
      ]),
    }

    render(<Shortcuts />)

    const links = await screen.findAllByRole('link')
    expect(links).toHaveLength(8)
    expect(links[0].getAttribute('href')).toBe('https://www.github.com/')
    expect(links[0].textContent).toBe('gGitHub')
    expect(links[1].textContent).toBe('ss0.test')
    expect(screen.queryByText('Settings')).toBeNull()
  })

  it('renders nothing without the permission', () => {
    delete chrome.topSites
    const { container } = render(<Shortcuts />)
    expect(container.firstChild).toBeNull()
  })
})
