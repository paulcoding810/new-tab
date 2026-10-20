import { useCallback, useEffect, useState } from 'react'
import { settingsStorage } from '.'

export default function useSettings() {
  const [settings, setSettings] = useState(null)

  useEffect(() => {
    settingsStorage.get().then((value) => setSettings(value ?? {}))
    return settingsStorage.subscribe((value) => setSettings(value ?? {}))
  }, [])

  const setSetting = useCallback((key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }))
    return settingsStorage.set(key, value)
  }, [])

  return [settings, setSetting]
}
