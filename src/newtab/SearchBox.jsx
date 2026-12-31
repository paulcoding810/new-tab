import { useEffect, useRef, useState } from 'react'
import { engineLabel, searchTarget } from './search'

const isTyping = (target) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))

const SearchBox = ({ engine, navigate = (url) => window.location.assign(url) }) => {
  const [query, setQuery] = useState('')
  const input = useRef(null)

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return
      if (isTyping(event.target)) return
      event.preventDefault()
      input.current?.focus()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  const submit = (event) => {
    event.preventDefault()
    const target = searchTarget(query, engine)
    if (target) navigate(target)
  }

  const onKeyDown = (event) => {
    if (event.key !== 'Escape') return
    setQuery('')
    event.currentTarget.blur()
  }

  return (
    <form role="search" onSubmit={submit} className="w-full max-w-xl px-4">
      <input
        ref={input}
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={onKeyDown}
        placeholder={`Search ${engineLabel(engine)} or type a URL`}
        aria-label="Search the web"
        aria-keyshortcuts="/"
        title="Press / to search"
        className="w-full px-5 py-3 text-lg text-gray-900 rounded-full shadow-lg outline-none bg-white/85 backdrop-blur-md placeholder:text-gray-500 focus:bg-white focus:ring-2 focus:ring-blue-400"
      />
    </form>
  )
}

export default SearchBox
