import { useEffect, useState } from 'react'
import { checkApiKey } from '../helper/weather'

const MESSAGES = {
  checking: { text: 'Checking key…', className: 'text-gray-500 dark:text-gray-400' },
  valid: { text: '✓ Key works', className: 'text-green-600 dark:text-green-300' },
  invalid: {
    text: 'OpenWeatherMap rejected this key. New keys can take a couple of hours to start working.',
    className: 'text-red-600 dark:text-red-300',
  },
  unknown: {
    text: "Couldn't reach OpenWeatherMap to check this key.",
    className: 'text-gray-500 dark:text-gray-400',
  },
}

const ApiKeyStatus = ({ apiKey }) => {
  const [status, setStatus] = useState(null)

  useEffect(() => {
    if (!apiKey) return setStatus(null)
    let cancelled = false
    setStatus('checking')
    checkApiKey(apiKey)
      .then((valid) => !cancelled && setStatus(valid ? 'valid' : 'invalid'))
      .catch(() => !cancelled && setStatus('unknown'))
    return () => {
      cancelled = true
    }
  }, [apiKey])

  if (!status) return null
  const { text, className } = MESSAGES[status]
  return (
    <p className={`mt-1 text-sm ${className}`} role="status">
      {text}
    </p>
  )
}

export default ApiKeyStatus
