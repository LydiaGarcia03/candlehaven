import 'fake-indexeddb/auto'
import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach } from 'vitest'

// The first screen of a test loads the game data: on a busy machine that takes more than the default second.
configure({ asyncUtilTimeout: 4000 })

afterEach(() => {
  cleanup()
})
