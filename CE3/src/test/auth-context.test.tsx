// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider, useAuth } from '../app/AuthContext'
import { saveSession } from '../app/session'

const { loginRequest, listAccounts } = vi.hoisted(() => ({
  loginRequest: vi.fn(),
  listAccounts: vi.fn(),
}))

vi.mock('../api/accounts', () => ({ login: loginRequest, listAccounts }))

const credentials = { email: 'alex@campus.edu', password: 'password', studentId: 'STU1', department: 'Engineering' }

function AuthControls() {
  const { user, loading, login, logout } = useAuth()
  return (
    <div>
      <p>{loading ? 'auth-loading' : user?.username || 'signed-out'}</p>
      <button onClick={() => void login(credentials, true)}>Test login</button>
      <button onClick={() => logout()}>Test logout</button>
    </div>
  )
}

describe('AuthContext', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    loginRequest.mockReset()
    listAccounts.mockReset()
    listAccounts.mockResolvedValue({ users: [] })
  })

  it('holds the authentication loading state while restoring a saved account', async () => {
    saveSession({ username: 'Alex Morgan', useremail: 'alex@campus.edu' })
    let resolveAccounts!: (value: { users: { username: string; useremail: string }[] }) => void
    listAccounts.mockReturnValue(new Promise(resolve => { resolveAccounts = resolve }))
    render(<AuthProvider><AuthControls /></AuthProvider>)
    expect(screen.getByText('auth-loading')).toBeInTheDocument()
    resolveAccounts({ users: [{ username: 'Alex Morgan', useremail: 'alex@campus.edu' }] })
    expect(await screen.findByText('Alex Morgan')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('auth-loading')).not.toBeInTheDocument())
  })

  it('logs in through the account service and logout clears React and stored session state', async () => {
    loginRequest.mockResolvedValue({
      user: { username: 'Alex Morgan', useremail: 'alex@campus.edu' },
    })
    render(<AuthProvider><AuthControls /></AuthProvider>)
    await screen.findByText('signed-out')

    fireEvent.click(screen.getByRole('button', { name: 'Test login' }))
    expect(await screen.findByText('Alex Morgan')).toBeInTheDocument()
    expect(loginRequest).toHaveBeenCalledWith(credentials)
    expect(localStorage.getItem('isLoggedIn')).toBe('true')

    fireEvent.click(screen.getByRole('button', { name: 'Test logout' }))
    expect(await screen.findByText('signed-out')).toBeInTheDocument()
    expect(localStorage.getItem('isLoggedIn')).toBe('false')
    expect(localStorage.getItem('current_user')).toBeNull()
  })

  it('restores a cached account and refreshes its data from the account service', async () => {
    saveSession({ username: 'Old Name', useremail: 'alex@campus.edu' })
    listAccounts.mockResolvedValue({
      users: [{ username: 'Alex Morgan', useremail: 'alex@campus.edu', department: 'Engineering' }],
    })
    render(<AuthProvider><AuthControls /></AuthProvider>)

    expect(await screen.findByText('Alex Morgan')).toBeInTheDocument()
    expect(listAccounts).toHaveBeenCalledOnce()
    await waitFor(() => expect(screen.queryByText('auth-loading')).not.toBeInTheDocument())
  })

  it('clears an expired cached session', async () => {
    localStorage.setItem('current_user', JSON.stringify({
      username: 'Alex Morgan',
      useremail: 'alex@campus.edu',
      expiresAt: Date.now() - 1,
      remember: true,
    }))
    localStorage.setItem('isLoggedIn', 'true')
    render(<AuthProvider><AuthControls /></AuthProvider>)

    expect(await screen.findByText('signed-out')).toBeInTheDocument()
    expect(listAccounts).not.toHaveBeenCalled()
  })
})
