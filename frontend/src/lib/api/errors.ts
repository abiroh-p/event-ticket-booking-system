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

export function normalizeApiError(
  error: unknown,
): NormalizedApiError {
  void error

  return {
    status: null,
    kind: 'unknown',
    message: 'Something went wrong. Please try again.',
    fieldErrors: {},
  }
}
