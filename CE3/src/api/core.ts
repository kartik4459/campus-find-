import { logout } from '../app/session'

export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message)
    this.name = 'ApiError'
  }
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
    throw new ApiError(
      data.error || Object.values(data.errors || {}).join(' ') || 'Request failed.',
      response.status,
    )
  }
  return data as T
}
