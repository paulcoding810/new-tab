import { useEffect, useState } from 'react'

const getTime = () => {
  const date = new Date()
  const hour = String(date.getHours()).padStart(2, '0')
  const minute = String(date.getMinutes()).padStart(2, '0')
  return `${hour}:${minute}`
}

const msUntilNextMinute = () => 60_000 - (Date.now() % 60_000)

const Time = ({ className = '', style }) => {
  const [time, setTime] = useState(getTime)

  useEffect(() => {
    let timeoutId
    const tick = () => {
      setTime(getTime())
      clearTimeout(timeoutId)
      timeoutId = setTimeout(tick, msUntilNextMinute())
    }
    const onVisibilityChange = () => document.visibilityState === 'visible' && tick()

    timeoutId = setTimeout(tick, msUntilNextMinute())
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      clearTimeout(timeoutId)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [])

  return (
    <div
      className={`flex items-center self-center justify-center p-3 rounded-lg shadow-md transition-colors ${className}`}
      style={style}
    >
      <h1 className="text-center">{time}</h1>
    </div>
  )
}

export default Time
