import { logout } from '../app/session'

export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message)
    this.name = 'ApiError'
  }
}

function errorDetails(errors: unknown): string {
  if (typeof errors === 'string') return errors
  if (Array.isArray(errors)) return errors.map(errorDetails).filter(Boolean).join(' ')
  if (errors && typeof errors === 'object') {
    return Object.values(errors).map(errorDetails).filter(Boolean).join(' ')
  }
  return ''
}

export async function api<T>(path: string, method: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch('/api/' + path, {
    method,
    signal,
    credentials: 'same-origin',
    headers: body ? { 'Content-Type': 'application/json', Accept: 'application/json' } : { Accept: 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (response.status === 401 && !path.startsWith('auth/')) {
    logout('Your session has expired. Please sign in again.')
  }
  const data = await response.json().catch(() => ({ error: 'CampusFind API is unavailable.' }))
  if (!response.ok || !data.success) {
    const details = errorDetails(data.errors)
    throw new ApiError(
      data.error || details || 'Request failed.',
      response.status,
    )
  }
  return data as T
}
