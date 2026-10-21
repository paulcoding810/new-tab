import 'fake-indexeddb/auto'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach } from 'vitest'
import { createChromeMock } from './chrome'

beforeEach(() => {
  globalThis.chrome = createChromeMock()
})

afterEach(() => {
  cleanup()
})
