import { useEffect, useState } from 'react'

const pad = (n) => String(n).padStart(2, '0')

const readClock = (hour12) => {
  const date = new Date()
  const hours = date.getHours()
  const minutes = pad(date.getMinutes())
  const day = date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
  if (!hour12) return { time: `${pad(hours)}:${minutes}`, period: null, day }
  return { time: `${hours % 12 || 12}:${minutes}`, period: hours < 12 ? 'AM' : 'PM', day }
}

const msUntilNextMinute = () => 60_000 - (Date.now() % 60_000)

const Time = ({ hour12 = false, showsDate = false, className = '', style }) => {
  const [clock, setClock] = useState(() => readClock(hour12))

  useEffect(() => {
    let timeoutId
    const tick = () => {
      setClock(readClock(hour12))
      clearTimeout(timeoutId)
      timeoutId = setTimeout(tick, msUntilNextMinute())
    }
    const onVisibilityChange = () => document.visibilityState === 'visible' && tick()

    setClock(readClock(hour12))
    timeoutId = setTimeout(tick, msUntilNextMinute())
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      clearTimeout(timeoutId)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [hour12])

  return (
    <div
      className={`flex flex-col items-center self-center justify-center p-3 rounded-lg shadow-md transition-colors ${className}`}
      style={style}
    >
      <h1 className="text-center">
        {clock.time}
        {clock.period && <span className="ml-2 text-2xl font-semibold">{clock.period}</span>}
      </h1>
      {showsDate && <p className="text-lg font-medium tracking-normal">{clock.day}</p>}
    </div>
  )
}

export default Time
