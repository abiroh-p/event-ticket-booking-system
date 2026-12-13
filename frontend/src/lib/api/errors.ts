import axios from 'axios'

import { SessionExpiredError } from '../auth/sessionRefresh'

export type ApiErrorKind =
  | 'validation'
  | 'authentication'
  | 'permission'
  | 'not_found'
  | 'conflict'
  | 'rate_limit'
  | 'server'
  | 'network'
  | 'timeout'
  | 'cancelled'
  | 'unknown'

export interface NormalizedApiError {
  status: number | null
  kind: ApiErrorKind
  message: string
  fieldErrors: Record<string, string[]>
  retryAfter?: number
}

const fallbackMessages: Record<ApiErrorKind, string> = {
  validation: 'Please check the information you entered.',
  authentication: 'Please sign in to continue.',
  permission: 'You do not have permission to perform this action.',
  not_found: 'The requested resource was not found.',
  conflict: 'This action conflicts with the current resource state.',
  rate_limit: 'Too many requests. Please try again later.',
  server: 'Something went wrong on the server. Please try again.',
  network: 'Unable to connect. Please check your internet connection.',
  timeout: 'The request timed out. Please try again.',
  cancelled: 'The request was cancelled.',
  unknown: 'Something went wrong. Please try again.',
}

const blockedFields = new Set([
  '__proto__',
  'constructor',
  'prototype',
])

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value)
  )
}

function extractMessages(value: unknown): string[] {
  const values = Array.isArray(value) ? value : [value]

  return values
    .filter(
      (item): item is string =>
        typeof item === 'string' &&
        item.trim().length > 0,
    )
    .map((item) => item.trim())
}

function classifyStatus(status: number): ApiErrorKind {
  switch (status) {
    case 400:
      return 'validation'
    case 401:
      return 'authentication'
    case 403:
      return 'permission'
    case 404:
      return 'not_found'
    case 409:
      return 'conflict'
    case 429:
      return 'rate_limit'
    default:
      return status >= 500 ? 'server' : 'unknown'
  }
}

function createError(
  kind: ApiErrorKind,
  status: number | null = null,
): NormalizedApiError {
  return {
    status,
    kind,
    message: fallbackMessages[kind],
    fieldErrors: {},
  }
}

function parseRetryAfter(value: unknown): number | undefined {
  if (typeof value !== 'string' && typeof value !== 'number') {
    return undefined
  }

  const normalized = String(value).trim()

  if (!/^\d+$/.test(normalized)) {
    return undefined
  }

  const seconds = Number(normalized)

  return Number.isSafeInteger(seconds)
    ? seconds
    : undefined
}

export function normalizeApiError(
  error: unknown,
): NormalizedApiError {
  if (error instanceof SessionExpiredError) {
    return {
      ...createError('authentication'),
      message: error.message,
    }
  }

  if (!axios.isAxiosError(error)) {
    return createError('unknown')
  }

  if (error.code === 'ERR_CANCELED') {
    return createError('cancelled')
  }

  if (
    error.code === 'ECONNABORTED' ||
    error.code === 'ETIMEDOUT'
  ) {
    return createError('timeout')
  }

  if (!error.response) {
    if (error.code === 'ERR_NETWORK' || error.request) {
      return createError('network')
    }

    return createError('unknown')
  }

  const { status, data, headers } = error.response
  const kind = classifyStatus(status)
  const result = createError(kind, status)

  // Never surface unexpected server internals.
  if (kind === 'server' || kind === 'unknown') {
    return result
  }

  if (isRecord(data)) {
    const detailMessages = extractMessages(data.detail)
    const nonFieldMessages = extractMessages(
      data.non_field_errors,
    )

    const generalMessages =
      detailMessages.length > 0
        ? detailMessages
        : nonFieldMessages

    if (generalMessages.length > 0) {
      result.message = generalMessages.join(' ')
    }

    if (kind === 'validation') {
      for (const [field, value] of Object.entries(data)) {
        if (
          field === 'detail' ||
          field === 'non_field_errors' ||
          blockedFields.has(field)
        ) {
          continue
        }

        const messages = extractMessages(value)

        if (messages.length > 0) {
          result.fieldErrors[field] = messages
        }
      }
    }
  }

  if (kind === 'rate_limit') {
    const retryAfter = parseRetryAfter(
      headers['retry-after'] ?? headers['Retry-After'],
    )

    if (retryAfter !== undefined) {
      result.retryAfter = retryAfter
    }
  }

  return result
}
