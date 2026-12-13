import axios from 'axios'

export function resolveApiBaseUrl(value?: string): string {
  return value ?? ''
}

export function createApiClient(baseUrl?: string) {
  return axios.create({
    baseURL: baseUrl,
  })
}

export const apiClient = createApiClient()
