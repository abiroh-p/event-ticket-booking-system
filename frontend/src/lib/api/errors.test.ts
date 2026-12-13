import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'

import { normalizeApiError } from './errors'

function httpError(
  status: number,
  data: unknown,
  headers: Record<string, string> = {},
) {
  return new AxiosError(
    `Request failed with status code ${status}`,
    'ERR_BAD_RESPONSE',
    undefined,
    undefined,
    {
      status,
      data,
      statusText: '',
      headers: new AxiosHeaders(headers),
      config: {
        headers: new AxiosHeaders(),
      },
    },
  )
}

describe('normalizeApiError', () => {
  it('normalizes a backend detail message', () => {
    const result = normalizeApiError(
      httpError(400, {
        detail: 'Not enough tickets available.',
      }),
    )

    expect(result).toMatchObject({
      status: 400,
      message: 'Not enough tickets available.',
      fieldErrors: {},
      kind: 'validation',
    })
  })

  it('normalizes field validation errors', () => {
    const result = normalizeApiError(
      httpError(400, {
        email: ['A user with this email already exists.'],
        password: ['This password is too short.'],
      }),
    )

    expect(result.fieldErrors).toEqual({
      email: ['A user with this email already exists.'],
      password: ['This password is too short.'],
    })

    expect(result.kind).toBe('validation')
  })

  it('supports string-valued field errors', () => {
    const result = normalizeApiError(
      httpError(400, {
        event_code: 'Event code already exists.',
      }),
    )

    expect(result.fieldErrors).toEqual({
      event_code: ['Event code already exists.'],
    })
  })

  it('preserves multiple errors for one field', () => {
    const result = normalizeApiError(
      httpError(400, {
        password: [
          'Password is too short.',
          'Password is too common.',
        ],
      }),
    )

    expect(result.fieldErrors.password).toEqual([
      'Password is too short.',
      'Password is too common.',
    ])
  })

  it('handles non-field validation errors', () => {
    const result = normalizeApiError(
      httpError(400, {
        non_field_errors: ['Invalid date range.'],
      }),
    )

    expect(result.message).toBe('Invalid date range.')
    expect(result.fieldErrors).toEqual({})
  })

  it('handles array-valued detail messages', () => {
    const result = normalizeApiError(
      httpError(400, {
        detail: ['Event has already started.'],
      }),
    )

    expect(result.message).toBe(
      'Event has already started.',
    )
  })

  it('provides a fallback validation message', () => {
    const result = normalizeApiError(
      httpError(400, {}),
    )

    expect(result.message).toBe(
      'Please check the information you entered.',
    )
  })

  it('ignores unsupported validation field values', () => {
    const result = normalizeApiError(
      httpError(400, {
        tickets: ['Invalid quantity.', null, 123],
        metadata: { internal: true },
        empty: [],
      }),
    )

    expect(result.fieldErrors).toEqual({
      tickets: ['Invalid quantity.'],
    })
  })

  it('handles authentication failures', () => {
    const result = normalizeApiError(
      httpError(401, {
        detail: 'Invalid credentials.',
      }),
    )

    expect(result).toMatchObject({
      status: 401,
      kind: 'authentication',
      message: 'Invalid credentials.',
    })
  })

  it('handles permission failures', () => {
    const result = normalizeApiError(
      httpError(403, {}),
    )

    expect(result).toMatchObject({
      status: 403,
      kind: 'permission',
      message: 'You do not have permission to perform this action.',
    })
  })

  it('handles missing resources', () => {
    const result = normalizeApiError(
      httpError(404, {}),
    )

    expect(result).toMatchObject({
      status: 404,
      kind: 'not_found',
      message: 'The requested resource was not found.',
    })
  })

  it('handles business integrity conflicts', () => {
    const result = normalizeApiError(
      httpError(409, {
        detail: 'Events with booking history cannot be deleted.',
      }),
    )

    expect(result).toMatchObject({
      status: 409,
      kind: 'conflict',
      message: 'Events with booking history cannot be deleted.',
    })
  })

  it('handles rate limiting', () => {
    const result = normalizeApiError(
      httpError(
        429,
        { detail: 'Request was throttled.' },
        { 'Retry-After': '30' },
      ),
    )

    expect(result).toMatchObject({
      status: 429,
      kind: 'rate_limit',
      retryAfter: 30,
    })
  })

  it('ignores invalid retry-after values', () => {
    const result = normalizeApiError(
      httpError(429, {}, {
        'Retry-After': 'invalid',
      }),
    )

    expect(result.retryAfter).toBeUndefined()
  })

  it('ignores negative retry-after values', () => {
    const result = normalizeApiError(
      httpError(429, {}, {
        'Retry-After': '-10',
      }),
    )

    expect(result.retryAfter).toBeUndefined()
  })

  it('does not expose internal server error details', () => {
    const result = normalizeApiError(
      httpError(500, {
        detail: 'Internal database information.',
      }),
    )

    expect(result).toMatchObject({
      status: 500,
      kind: 'server',
      message: 'Something went wrong on the server. Please try again.',
      fieldErrors: {},
    })
  })

  it('handles service unavailable responses', () => {
    const result = normalizeApiError(
      httpError(503, '<html>Service unavailable</html>'),
    )

    expect(result.kind).toBe('server')
    expect(result.status).toBe(503)
  })

  it('handles network errors', () => {
    const result = normalizeApiError(
      new AxiosError('Network Error', 'ERR_NETWORK'),
    )

    expect(result).toMatchObject({
      status: null,
      kind: 'network',
      message: 'Unable to connect. Please check your internet connection.',
    })
  })

  it.each(['ECONNABORTED', 'ETIMEDOUT'])(
    'handles timeout errors with code %s',
    (code) => {
      const result = normalizeApiError(
        new AxiosError('Timeout', code),
      )

      expect(result).toMatchObject({
        status: null,
        kind: 'timeout',
        message: 'The request timed out. Please try again.',
      })
    },
  )

  it('handles cancelled requests separately', () => {
    const result = normalizeApiError(
      new AxiosError('Cancelled', 'ERR_CANCELED'),
    )

    expect(result).toMatchObject({
      status: null,
      kind: 'cancelled',
      message: 'The request was cancelled.',
    })
  })

  it('handles unexpected JavaScript errors safely', () => {
    const result = normalizeApiError(
      new Error('Sensitive internal information'),
    )

    expect(result).toMatchObject({
      status: null,
      kind: 'unknown',
      message: 'Something went wrong. Please try again.',
      fieldErrors: {},
    })
  })

  it('handles null errors safely', () => {
    expect(normalizeApiError(null).kind).toBe('unknown')
  })

  it('handles unsupported HTTP statuses', () => {
    const result = normalizeApiError(
      httpError(418, {}),
    )

    expect(result.status).toBe(418)
    expect(result.kind).toBe('unknown')
  })

  it('handles malformed response bodies', () => {
    const result = normalizeApiError(
      httpError(400, '<html>Error</html>'),
    )

    expect(result.kind).toBe('validation')
    expect(result.fieldErrors).toEqual({})
  })

  it('handles null response bodies', () => {
    const result = normalizeApiError(
      httpError(400, null),
    )

    expect(result.kind).toBe('validation')
    expect(result.fieldErrors).toEqual({})
  })

  it('rejects prototype-related field names', () => {
    const result = normalizeApiError(
      httpError(
        400,
        JSON.parse(
          '{"__proto__":["invalid"],"constructor":["invalid"],"prototype":["invalid"]}',
        ),
      ),
    )

    expect(Object.keys(result.fieldErrors)).toEqual([])
  })
})
