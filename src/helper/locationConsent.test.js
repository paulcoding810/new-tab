import { describe, expect, it, vi } from 'vitest'
import { hasLocationConsent, requestLocationConsent } from './locationConsent'

const declareLocation = () => {
  chrome.runtime.getManifest = () => ({
    browser_specific_settings: {
      gecko: { data_collection_permissions: { required: ['none'], optional: ['locationInfo'] } },
    },
  })
}

describe('location consent', () => {
  it('is not needed in browsers without data consent', async () => {
    chrome.runtime.getManifest = () => ({})
    const request = vi.spyOn(chrome.permissions, 'request')

    expect(await hasLocationConsent()).toBe(true)
    expect(await requestLocationConsent()).toBe(true)
    expect(request).not.toHaveBeenCalled()
  })

  it('follows what the user granted in Firefox', async () => {
    declareLocation()
    chrome.permissions.getAll = async () => ({ permissions: [], data_collection: [] })
    expect(await hasLocationConsent()).toBe(false)

    chrome.permissions.getAll = async () => ({ permissions: [], data_collection: ['locationInfo'] })
    expect(await hasLocationConsent()).toBe(true)
  })

  it('asks Firefox for location consent', async () => {
    declareLocation()
    const request = vi.spyOn(chrome.permissions, 'request').mockResolvedValue(false)

    expect(await requestLocationConsent()).toBe(false)
    expect(request).toHaveBeenCalledWith({ data_collection: ['locationInfo'] })
  })

  it('is not needed in Firefox versions before data consent', async () => {
    declareLocation()
    chrome.permissions.getAll = async () => ({ permissions: [] })
    vi.spyOn(chrome.permissions, 'request').mockRejectedValue(
      new Error('Unexpected property "data_collection"'),
    )

    expect(await hasLocationConsent()).toBe(true)
    expect(await requestLocationConsent()).toBe(true)
  })
})
