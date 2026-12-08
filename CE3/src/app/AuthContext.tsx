import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { listAccounts, login as loginRequest } from '../api/accounts'
import { currentStudent, isAdminEmail, logout as clearSession, saveSession, type Student } from './session'

export interface AuthContextValue {
  user: Student | null
  loading: boolean
  login: (email: string, password: string, remember: boolean) => Promise<Student>
  logout: (reason?: string) => void
  updateUser: (student: Student) => void
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Student | null>(() => currentStudent())
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const syncSession = () => setUser(currentStudent())
    window.addEventListener('campus-session', syncSession)
    window.addEventListener('storage', syncSession)

    const cachedUser = currentStudent()
    setUser(cachedUser)
    if (!cachedUser) {
      setLoading(false)
      return () => {
        window.removeEventListener('campus-session', syncSession)
        window.removeEventListener('storage', syncSession)
      }
    }

    const controller = new AbortController()
    listAccounts(controller.signal)
      .then(({ users }) => {
        if (controller.signal.aborted) return
        const latestUser = currentStudent()
        if (!latestUser || latestUser.useremail !== cachedUser.useremail) {
          setUser(latestUser)
          return
        }
        const account = users.find(
          candidate => candidate.useremail?.trim().toLowerCase() === cachedUser.useremail,
        )
        if (!account) {
          clearSession('Your account is no longer active. Please sign in again.')
          return
        }
        if (account.banned) {
          clearSession('This account has been suspended. Contact an administrator.')
          return
        }

        const refreshedUser: Student = {
          username: account.username,
          useremail: cachedUser.useremail,
          contactPhone: account.contactPhone,
          studentId: account.studentId,
          department: account.department,
          isAdmin: Boolean(account.isAdmin) || isAdminEmail(cachedUser.useremail),
        }
        saveSession(refreshedUser)
        setUser(currentStudent() ?? refreshedUser)
      })
      .catch(() => {
        if (!controller.signal.aborted) setUser(currentStudent())
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => {
      controller.abort()
      window.removeEventListener('campus-session', syncSession)
      window.removeEventListener('storage', syncSession)
    }
  }, [])

  const login = useCallback(async (email: string, password: string, remember: boolean) => {
    const response = await loginRequest({ email, password })
    if (!response?.user?.useremail || !response.user.username) {
      throw new Error('CampusFind returned an incomplete sign-in response.')
    }
    saveSession(response.user, { remember })
    const signedInUser = currentStudent() ?? response.user
    setUser(signedInUser)
    return signedInUser
  }, [])

  const logout = useCallback((reason?: string) => {
    clearSession(reason)
    setUser(null)
  }, [])

  const updateUser = useCallback((student: Student) => {
    const updatedStudent = { ...student, useremail: student.useremail.trim().toLowerCase() }
    saveSession(updatedStudent)
    setUser(updatedStudent)
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within an AuthProvider.')
  return context
}
