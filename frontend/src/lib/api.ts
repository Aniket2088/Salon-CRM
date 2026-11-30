const ACCESS_TOKEN_KEY = 'salonsuite.access-token'
const SESSION_EVENT = 'ss:session-expired'

let accessToken: string | null = readStoredToken()
let refreshInFlight: Promise<boolean> | null = null

function readStoredToken(): string | null {
  try {
    return window.localStorage.getItem(ACCESS_TOKEN_KEY)
  } catch {
    return null
  }
}

export class ApiError extends Error {
  status: number
  code?: string
  fieldErrors?: Record<string, string>

  constructor(status: number, message: string, code?: string, fieldErrors?: Record<string, string>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
  }
}

export function hasToken(): boolean {
  return Boolean(accessToken)
}

export function setAccessToken(token: string | null) {
  accessToken = token
  try {
    if (token) window.localStorage.setItem(ACCESS_TOKEN_KEY, token)
    else window.localStorage.removeItem(ACCESS_TOKEN_KEY)
  } catch {
    /* storage can be unavailable in private mode — the in-memory token still works */
  }
}

export function clearSession(notify = true) {
  setAccessToken(null)
  if (notify) window.dispatchEvent(new Event(SESSION_EVENT))
}

export async function request<T>(path: string, options: RequestInit = {}, retry = true): Promise<T> {
  const headers = new Headers(options.headers)
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`)
  }

  let response: Response
  try {
    response = await fetch(path, { ...options, headers, credentials: 'include' })
  } catch {
    throw new ApiError(0, 'Cannot reach the salon server. Check your connection and try again.')
  }

  if (response.status === 401 && retry && !path.startsWith('/api/auth/login')) {
    const refreshed = await attemptRefresh()
    if (refreshed) return request<T>(path, options, false)
    clearSession()
  }

  if (!response.ok) {
    let message = 'Something went wrong. Please try again.'
    let code: string | undefined
    let fieldErrors: Record<string, string> | undefined
    try {
      const body = await response.json()
      message = body.message ?? body.error ?? message
      code = body.code
      fieldErrors = body.fieldErrors
    } catch {
      /* no JSON body */
    }
    throw new ApiError(response.status, message, code, fieldErrors)
  }

  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

export function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  return request<T>(path, options)
}

export async function attemptRefresh(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const response = await fetch('/api/auth/refresh', {
          method: 'POST',
          credentials: 'include',
        })
        if (!response.ok || response.status === 204) return false
        const data = (await response.json()) as { accessToken: string }
        setAccessToken(data.accessToken)
        return true
      } catch {
        return false
      } finally {
        refreshInFlight = null
      }
    })()
  }
  return refreshInFlight
}
