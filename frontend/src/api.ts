export interface UserProfile {
  id: number
  username: string
  email: string
  phone: string | null
  role: string
}

export interface Book {
  bookId: number
  title: string
  author: string
  category: string | null
  type: string | null
  isbn: string | null
  publisher: string | null
  year: number | null
  cover: string | null
  description: string | null
  totalCopies: number
  availableCopies: number
}

export interface Borrow {
  borrowId: number
  userId: number
  bookId: number
  bookTitle: string
  userName: string
  issueDate: string
  returnDate: string
  actualReturnDate: string | null
  status: 'RESERVED' | 'ACTIVE' | 'RETURNED' | 'OVERDUE'
}

export interface Fine {
  fineId: number
  borrowId: number
  userId: number | null
  userName: string | null
  bookTitle: string | null
  amount: number
  status: 'UNPAID' | 'PAID'
  createdAt: string | null
  paidAt: string | null
  paymentMethod: string | null
  transactionId: string | null
  receiptNo: string | null
  daysLate: number | null
  ratePerDay: number | null
  reason: string | null
}

interface TokenResponse {
  token: string
}

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

const configuredHost = import.meta.env.VITE_API_HOST?.trim()
const configuredBase = import.meta.env.VITE_API_BASE_URL?.trim()
const apiBaseUrl = (configuredBase || (configuredHost ? `https://${configuredHost}` : 'http://localhost:8080'))
  .replace(/\/+$/, '')
const tokenKey = 'archivalia.access-token'

export const getToken = () => localStorage.getItem(tokenKey)
export const clearToken = () => localStorage.removeItem(tokenKey)

async function request<T>(path: string, init: RequestInit = {}, includeToken = true): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  const token = includeToken ? getToken() : null
  if (token) headers.set('Authorization', `Bearer ${token}`)

  const response = await fetch(`${apiBaseUrl}${path}`, { ...init, headers })
  const rawBody = await response.text()
  let body: unknown = null
  if (rawBody) {
    try {
      body = JSON.parse(rawBody) as unknown
    } catch {
      body = rawBody
    }
  }

  if (!response.ok) {
    let message = response.statusText || `Request failed (${response.status})`
    if (typeof body === 'string' && body.trim()) {
      message = body
    } else if (typeof body === 'object' && body !== null && 'message' in body && typeof body.message === 'string') {
      message = body.message
    }
    throw new ApiError(message, response.status)
  }

  return body as T
}

async function authenticate(path: string, payload: Record<string, string>): Promise<UserProfile> {
  const result = await request<TokenResponse>(path, {
    method: 'POST',
    body: JSON.stringify(payload),
  }, false)
  if (!result.token) throw new Error('The authentication service did not return a token.')
  localStorage.setItem(tokenKey, result.token)
  try {
    return await api.currentUser()
  } catch (error) {
    clearToken()
    throw error
  }
}

export const api = {
  login: (payload: { username: string; password: string }) =>
    authenticate('/api/auth/login', payload),
  register: (payload: { username: string; email: string; password: string; phone?: string }) =>
    authenticate('/api/auth/register', payload),
  currentUser: () => request<UserProfile>('/api/auth/me'),
  books: () => request<Book[]>('/api/books'),
  borrowsForUser: (userId: number) => request<Borrow[]>(`/api/borrows/user/${userId}`),
  finesForUser: (userId: number) => request<Fine[]>(`/api/fines/user/${userId}`),
  reserveBook: (user: UserProfile, book: Book) =>
    request<Borrow>('/api/borrows/reserve', {
      method: 'POST',
      body: JSON.stringify({
        userId: user.id,
        bookId: book.bookId,
        userName: user.username,
        bookTitle: book.title,
        loanDays: 14,
      }),
    }),
  collectBorrow: (borrowId: number) =>
    request<Borrow>(`/api/borrows/${borrowId}/collect`, { method: 'PUT' }),
  returnBorrow: (borrowId: number) =>
    request<Borrow>(`/api/borrows/${borrowId}/return`, { method: 'PUT' }),
  markFinePaid: (fineId: number) =>
    request<Fine>(`/api/fines/${fineId}/pay`, {
      method: 'PUT',
      body: JSON.stringify({ paymentMethod: 'Demo settlement only' }),
    }),
}
