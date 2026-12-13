import { describe, expect, it, vi } from 'vitest'

import {
  notifySessionExpired,
  subscribeToSessionExpiry,
} from './sessionEvents'

describe('session expiry notifications', () => {
  it('notifies subscribed listeners', () => {
    const listener = vi.fn()
    const unsubscribe = subscribeToSessionExpiry(listener)

    try {
      notifySessionExpired()

      expect(listener).toHaveBeenCalledTimes(1)
    } finally {
      unsubscribe()
    }
  })

  it('notifies multiple subscribers', () => {
    const first = vi.fn()
    const second = vi.fn()

    const unsubscribeFirst = subscribeToSessionExpiry(first)
    const unsubscribeSecond = subscribeToSessionExpiry(second)

    try {
      notifySessionExpired()

      expect(first).toHaveBeenCalledTimes(1)
      expect(second).toHaveBeenCalledTimes(1)
    } finally {
      unsubscribeFirst()
      unsubscribeSecond()
    }
  })

  it('does not notify unsubscribed listeners', () => {
    const listener = vi.fn()

    const unsubscribe = subscribeToSessionExpiry(listener)
    unsubscribe()

    notifySessionExpired()

    expect(listener).not.toHaveBeenCalled()
  })

  it('supports repeated unsubscription', () => {
    const listener = vi.fn()

    const unsubscribe = subscribeToSessionExpiry(listener)

    unsubscribe()
    unsubscribe()

    notifySessionExpired()

    expect(listener).not.toHaveBeenCalled()
  })

  it('supports notification without subscribers', () => {
    expect(() => notifySessionExpired()).not.toThrow()
  })

  it('supports listeners unsubscribing during notification', () => {
    const second = vi.fn()

    const first = vi.fn(() => {
      unsubscribeFirst()
    })

    const unsubscribeFirst = subscribeToSessionExpiry(first)
    const unsubscribeSecond = subscribeToSessionExpiry(second)

    try {
      notifySessionExpired()
      notifySessionExpired()

      expect(first).toHaveBeenCalledTimes(1)
      expect(second).toHaveBeenCalledTimes(2)
    } finally {
      unsubscribeFirst()
      unsubscribeSecond()
    }
  })
})
