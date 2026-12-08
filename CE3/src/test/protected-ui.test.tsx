import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { Protected } from '../App'
import { AuthContext, type AuthContextValue } from '../app/AuthContext'

function renderProtected(value: AuthContextValue) {
  return render(
    <AuthContext.Provider value={value}>
      <MemoryRouter initialEntries={['/private']}>
        <Routes>
          <Route path="/private" element={<Protected><p>Private account content</p></Protected>} />
          <Route path="/login" element={<p>Login route</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

describe('protected UI', () => {
  it('shows a loading state while authentication is being restored', () => {
    renderProtected({ user: null, loading: true, login: async () => { throw new Error() }, logout: () => {}, updateUser: () => {} })
    expect(screen.getByText('Restoring your session…')).toBeInTheDocument()
  })

  it('redirects signed-out visitors to login', () => {
    renderProtected({ user: null, loading: false, login: async () => { throw new Error() }, logout: () => {}, updateUser: () => {} })
    expect(screen.getByText('Login route')).toBeInTheDocument()
  })

  it('renders protected content for an authenticated user', () => {
    renderProtected({
      user: { username: 'Alex Morgan', useremail: 'alex@campus.edu' },
      loading: false,
      login: async () => ({ username: 'Alex Morgan', useremail: 'alex@campus.edu' }),
      logout: () => {},
      updateUser: () => {},
    })
    expect(screen.getByText('Private account content')).toBeInTheDocument()
  })
})
