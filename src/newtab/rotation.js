export const ROTATION_OPTIONS = [
  { value: 'off', label: 'Off' },
  { value: 'tab', label: 'Every new tab' },
  { value: 'hour', label: 'Hourly' },
  { value: 'day', label: 'Daily' },
]

const INTERVALS = { hour: 60 * 60 * 1000, day: 24 * 60 * 60 * 1000 }

export const isDue = (rotation, rotatedAt, now = Date.now()) =>
  rotation in INTERVALS && (rotatedAt == null || now - rotatedAt >= INTERVALS[rotation])

// Random id, avoiding `excludeId` whenever there is another choice
export const pickNext = (ids, excludeId, random = Math.random) => {
  const candidates = ids.length > 1 ? ids.filter((id) => id !== excludeId) : ids
  return candidates.length ? candidates[Math.floor(random() * candidates.length)] : null
}
