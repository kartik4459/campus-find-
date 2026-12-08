export const ADMIN_EMAILS = ['kartikey3214.beai24@chitkara.edu.in']

const SESSION_DURATION_REMEMBER_MS = 7 * 24 * 60 * 60 * 1000
const SESSION_DURATION_BROWSER_MS = 12 * 60 * 60 * 1000
const SESSION_ACTIVE_KEY = 'campusfind_session_active'
const SESSION_NOTICE_KEY = 'campusfind_session_notice'

export interface Student {
  useremail: string
  username: string
  contactPhone?: string
  studentId?: string
  department?: string
  isAdmin?: boolean
  banned?: boolean
}

interface StoredSession extends Student {
  expiresAt?: number
  remember?: boolean
}

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false
  const normalized = email.trim().toLowerCase()
  return ADMIN_EMAILS.some(admin => admin.trim().toLowerCase() === normalized)
}

function clearSessionStorage(reason?: string) {
  localStorage.removeItem('current_user')
  localStorage.removeItem('campusfind_current_user')
  localStorage.setItem('isLoggedIn', 'false')
  try {
    sessionStorage.removeItem(SESSION_ACTIVE_KEY)
    if (reason) sessionStorage.setItem(SESSION_NOTICE_KEY, reason)
    else sessionStorage.removeItem(SESSION_NOTICE_KEY)
  } catch { /* ignore storage restrictions */ }
}

export function consumeSessionNotice(): string {
  try {
    const notice = sessionStorage.getItem(SESSION_NOTICE_KEY) || ''
    if (notice) sessionStorage.removeItem(SESSION_NOTICE_KEY)
    return notice
  } catch {
    return ''
  }
}

export function currentStudent(): Student | null {
  try {
    if (localStorage.getItem('isLoggedIn') === 'false') return null
    const cached = JSON.parse(localStorage.getItem('current_user') || 'null') as StoredSession | null
    const email = (cached?.useremail || localStorage.getItem('campusfind_current_user'))?.trim().toLowerCase()
    if (!email) return null

    if (cached?.remember === false) {
      let active = false
      try { active = sessionStorage.getItem(SESSION_ACTIVE_KEY) === '1' } catch { active = true }
      if (!active) {
        clearSessionStorage('Your session ended when the browser closed. Please sign in again.')
        return null
      }
    }

    if (typeof cached?.expiresAt === 'number' && Date.now() > cached.expiresAt) {
      clearSessionStorage('Your session has expired. Please sign in again.')
      return null
    }

    const accounts = JSON.parse(localStorage.getItem('campusfind_users') || '[]') as Student[]
    const matched = accounts.find(u => u.useremail?.trim().toLowerCase() === email)
    const student = matched ? { ...cached, ...matched } : cached
    if (!student?.username || student.banned) {
      if (student?.banned) clearSessionStorage('Your account has been suspended. Contact an administrator.')
      return null
    }

    return {
      username: student.username,
      useremail: email,
      contactPhone: student.contactPhone,
      studentId: student.studentId,
      department: student.department,
      isAdmin: Boolean(student.isAdmin) || isAdminEmail(email),
    }
  } catch {
    return null
  }
}

export function saveSession(student: Student, options?: { remember?: boolean }) {
  const email = student.useremail.trim().toLowerCase()
  let remember = options?.remember
  if (remember === undefined) {
    try {
      const existing = JSON.parse(localStorage.getItem('current_user') || 'null') as StoredSession | null
      remember = existing?.remember ?? true
    } catch {
      remember = true
    }
  }
  const expiresAt = Date.now() + (remember ? SESSION_DURATION_REMEMBER_MS : SESSION_DURATION_BROWSER_MS)
  const payload: StoredSession = {
    username: student.username,
    useremail: email,
    contactPhone: student.contactPhone,
    studentId: student.studentId,
    department: student.department,
    isAdmin: Boolean(student.isAdmin) || isAdminEmail(email),
    expiresAt,
    remember,
  }
  localStorage.setItem('current_user', JSON.stringify(payload))
  localStorage.setItem('campusfind_current_user', email)
  localStorage.setItem('isLoggedIn', 'true')
  try {
    sessionStorage.setItem(SESSION_ACTIVE_KEY, '1')
    sessionStorage.removeItem(SESSION_NOTICE_KEY)
  } catch { /* ignore */ }
  window.dispatchEvent(new Event('campus-session'))
}

export function logout(reason?: string) {
  clearSessionStorage(reason)
  window.dispatchEvent(new Event('campus-session'))
}
