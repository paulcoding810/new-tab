const LOCATION = { data_collection: ['locationInfo'] }

// Firefox asks before optional data leaves the browser; other browsers have no such consent
const asksForConsent = () =>
  Boolean(
    chrome.runtime.getManifest?.()?.browser_specific_settings?.gecko?.data_collection_permissions,
  )

export async function hasLocationConsent() {
  if (!asksForConsent()) return true
  const granted = await chrome.permissions.getAll()
  // Firefox before 140 has no data consent
  if (!('data_collection' in granted)) return true
  return granted.data_collection.includes('locationInfo')
}

// Call straight from a click, since Firefox only shows the prompt for user actions
export async function requestLocationConsent() {
  if (!asksForConsent()) return true
  try {
    return await chrome.permissions.request(LOCATION)
  } catch {
    return hasLocationConsent()
  }
}
