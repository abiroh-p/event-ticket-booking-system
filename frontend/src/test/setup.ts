import '@testing-library/jest-dom/vitest'

import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, beforeAll } from 'vitest'

import { server } from './mocks/server'

beforeAll(() => {
  server.listen({
    onUnhandledFrame: 'error',
  })
})

afterEach(() => {
  cleanup()
  server.resetHandlers()
})

afterAll(() => {
  server.close()
})

// Provide the dialog lifecycle in environments without
// complete native dialog support. Real browser modal
// behavior is verified separately.
if (typeof HTMLDialogElement.prototype.showModal !== 'function') {
  Object.defineProperty(
    HTMLDialogElement.prototype,
    'showModal',
    {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.setAttribute('open', '')
      },
    },
  )
}

if (typeof HTMLDialogElement.prototype.close !== 'function') {
  Object.defineProperty(
    HTMLDialogElement.prototype,
    'close',
    {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.removeAttribute('open')
      },
    },
  )
}
