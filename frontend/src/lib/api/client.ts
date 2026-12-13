import axios from 'axios'

const DEFAULT_API_BASE_URL = '/api'
const REQUEST_TIMEOUT_MS = 15_000

export function resolveApiBaseUrl(value?: string): string {
  const normalized = value?.trim().replace(/\/+$/, '')

  return normalized || DEFAULT_API_BASE_URL
}

export function createApiClient(baseUrl?: string) {
  const client = axios.create({
    baseURL: resolveApiBaseUrl(baseUrl),
    timeout: REQUEST_TIMEOUT_MS,
    withCredentials: false,
  })

  client.defaults.headers.common['Accept'] = 'application/json'
  client.defaults.headers.common['Content-Type'] = 'application/json'

  return client
}

export const apiClient = createApiClient(
  import.meta.env.VITE_API_BASE_URL,
)
