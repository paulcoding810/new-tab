import { useState } from 'react'
import { engineLabel, searchTarget } from './search'

const SearchBox = ({ engine, navigate = (url) => window.location.assign(url) }) => {
  const [query, setQuery] = useState('')

  const submit = (event) => {
    event.preventDefault()
    const target = searchTarget(query, engine)
    if (target) navigate(target)
  }

  return (
    <form role="search" onSubmit={submit} className="w-full max-w-xl px-4">
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={`Search ${engineLabel(engine)} or type a URL`}
        aria-label="Search the web"
        className="w-full px-5 py-3 text-lg text-gray-900 rounded-full shadow-lg outline-none bg-white/85 backdrop-blur-md placeholder:text-gray-500 focus:bg-white focus:ring-2 focus:ring-blue-400"
      />
    </form>
  )
}

export default SearchBox
