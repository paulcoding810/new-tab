import { useEffect, useId, useState } from 'react'

export const buttonClass = {
  primary:
    'inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white transition-colors bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:pointer-events-none',
  secondary:
    'inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-gray-700 transition-colors bg-white border border-gray-300 rounded-lg hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-200 dark:border-gray-600 dark:hover:bg-gray-700 disabled:opacity-50 disabled:pointer-events-none',
  link: 'text-sm font-semibold text-blue-600 hover:underline dark:text-blue-300 disabled:text-gray-400',
}

export const Switch = ({ label, checked, onChange, describedBy }) => (
  <span className="relative inline-flex shrink-0">
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      aria-label={label}
      aria-describedby={describedBy}
      className="absolute inset-0 z-10 opacity-0 cursor-pointer peer"
    />
    <span className="h-6 transition-colors bg-gray-300 rounded-full w-11 peer-checked:bg-blue-600 peer-focus-visible:ring-2 peer-focus-visible:ring-blue-400 peer-focus-visible:ring-offset-2 dark:bg-gray-600 dark:peer-focus-visible:ring-offset-gray-800" />
    <span className="absolute left-0.5 top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform peer-checked:translate-x-5" />
  </span>
)

export const Choices = ({ label, options, value, onSelect }) => (
  <div
    className="inline-flex flex-wrap gap-1 p-1 bg-gray-100 rounded-lg dark:bg-gray-900"
    role="radiogroup"
    aria-label={label}
  >
    {options.map((option) => {
      const selected = value === option.value
      return (
        <button
          key={option.value}
          role="radio"
          aria-checked={selected}
          onClick={() => onSelect(option.value)}
          className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
            selected
              ? 'bg-white text-gray-900 shadow-sm dark:bg-gray-700 dark:text-white'
              : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
          }`}
        >
          {option.label}
        </button>
      )
    })}
  </div>
)

export const Card = ({ children, className = '' }) => (
  <div
    className={`bg-white border border-gray-200 rounded-xl shadow-sm dark:bg-gray-800 dark:border-gray-700 ${className}`}
  >
    {children}
  </div>
)

// A label and hint on the left, the control on the right (stacked on narrow screens)
export const SettingRow = ({ label, hint, children }) => (
  <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
    <div className="min-w-0">
      <p className="text-sm font-medium text-gray-900 dark:text-gray-100">{label}</p>
      {hint && <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">{hint}</p>}
    </div>
    <div className="shrink-0">{children}</div>
  </div>
)

export const ToggleRow = ({ label, hint, checked, onChange }) => {
  const hintId = useId()
  return (
    <label className="flex items-center justify-between gap-4 px-5 py-4 cursor-pointer">
      <span className="min-w-0">
        <span className="block text-sm font-medium text-gray-900 dark:text-gray-100">{label}</span>
        {hint && (
          <span id={hintId} className="block mt-0.5 text-sm text-gray-500 dark:text-gray-400">
            {hint}
          </span>
        )}
      </span>
      <Switch label={label} checked={checked} onChange={onChange} describedBy={hint && hintId} />
    </label>
  )
}

export const Section = ({ id, title, description, children }) => (
  <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24">
    <h2 id={`${id}-title`} className="text-lg font-semibold text-gray-900 dark:text-white">
      {title}
    </h2>
    {description && <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{description}</p>}
    <div className="flex flex-col gap-4 mt-4">{children}</div>
  </section>
)

// Keeps fast edits (typing, dragging a slider) local and saves them once they settle
export const useDebouncedSetting = (config, key, onChange, delay) => {
  const value = config[key]
  const [draft, setDraft] = useState(null)

  useEffect(() => {
    if (!draft) return
    if (draft.value === value) return setDraft(null)
    const timeout = setTimeout(() => onChange(key, draft.value), delay)
    return () => clearTimeout(timeout)
  }, [draft, value, key, onChange, delay])

  return [draft ? draft.value : value, (next) => setDraft({ value: next })]
}

const Icon = ({ children, className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
)

export const icons = {
  check: (props) => (
    <Icon {...props}>
      <path d="M20 6 9 17l-5-5" />
    </Icon>
  ),
  download: (props) => (
    <Icon {...props}>
      <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
    </Icon>
  ),
  trash: (props) => (
    <Icon {...props}>
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
    </Icon>
  ),
  external: (props) => (
    <Icon {...props}>
      <path d="M14 4h6v6M20 4 10 14M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
    </Icon>
  ),
  upload: (props) => (
    <Icon {...props}>
      <path d="M12 16V4M7 9l5-5 5 5M5 20h14" />
    </Icon>
  ),
  video: (props) => (
    <Icon {...props}>
      <path d="m10 9 5 3-5 3V9z" />
      <rect x="3" y="5" width="18" height="14" rx="2" />
    </Icon>
  ),
}
