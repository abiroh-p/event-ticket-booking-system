import axios from 'axios'
import { describe, expect, it } from 'vitest'

import {
  apiClient,
  createApiClient,
  resolveApiBaseUrl,
} from './client'

describe('resolveApiBaseUrl', () => {
  it('defaults to the relative API path', () => {
    expect(resolveApiBaseUrl()).toBe('/api')
  })

  it('uses the default for an empty environment value', () => {
    expect(resolveApiBaseUrl('')).toBe('/api')
  })

  it('uses the default for whitespace-only values', () => {
    expect(resolveApiBaseUrl('   ')).toBe('/api')
  })

  it('supports a custom backend URL', () => {
    expect(
      resolveApiBaseUrl('https://api.example.com/api'),
    ).toBe('https://api.example.com/api')
  })

  it('removes trailing slashes', () => {
    expect(
      resolveApiBaseUrl('https://api.example.com/api///'),
    ).toBe('https://api.example.com/api')
  })

  it('trims surrounding whitespace', () => {
    expect(
      resolveApiBaseUrl('  https://api.example.com/api/  '),
    ).toBe('https://api.example.com/api')
  })

  it('normalizes a relative API path', () => {
    expect(resolveApiBaseUrl('/api/')).toBe('/api')
  })
})

describe('createApiClient', () => {
  it('creates an independent Axios instance', () => {
    const client = createApiClient()

    expect(client).not.toBe(axios)
    expect(typeof client.get).toBe('function')
    expect(typeof client.post).toBe('function')
  })

  it('uses the default API base URL', () => {
    const client = createApiClient()

    expect(client.defaults.baseURL).toBe('/api')
  })

  it('supports a custom API base URL', () => {
    const client = createApiClient(
      'https://api.example.com/api/',
    )

    expect(client.defaults.baseURL).toBe(
      'https://api.example.com/api',
    )
  })

  it('configures a finite request timeout', () => {
    const client = createApiClient()

    expect(client.defaults.timeout).toBe(15000)
  })

  it('requests JSON responses', () => {
    const client = createApiClient()

    expect(client.defaults.headers.common.Accept).toBe(
      'application/json',
    )
  })

  it('uses JSON request content by default', () => {
    const client = createApiClient()

    expect(
      client.defaults.headers.common['Content-Type'],
    ).toBe('application/json')
  })

  it('does not enable cross-origin credentials', () => {
    const client = createApiClient()

    expect(client.defaults.withCredentials).toBe(false)
  })

  it('does not contain an authorization token initially', () => {
    const client = createApiClient()

    expect(
      client.defaults.headers.common.Authorization,
    ).toBeUndefined()
  })

  it('isolates configuration between client instances', () => {
    const first = createApiClient()
    const second = createApiClient()

    first.defaults.headers.common.Authorization =
      'Bearer example-token'

    expect(
      second.defaults.headers.common.Authorization,
    ).toBeUndefined()
  })

  it('combines the base URL and endpoint correctly', () => {
    const client = createApiClient()

    expect(
      client.getUri({ url: '/events' }),
    ).toBe('/api/events')
  })

  it('supports authentication endpoint URLs', () => {
    const client = createApiClient()

    expect(
      client.getUri({ url: '/auth/login' }),
    ).toBe('/api/auth/login')
  })

  it('exports a shared configured client', () => {
    expect(apiClient.defaults.baseURL).toBe(
      resolveApiBaseUrl(import.meta.env.VITE_API_BASE_URL),
    )

    expect(apiClient.defaults.timeout).toBe(15000)
  })
})
