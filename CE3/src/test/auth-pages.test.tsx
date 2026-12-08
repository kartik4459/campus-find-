import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/core'
import { Login } from '../pages/Login'
import { Signup } from '../pages/Signup'

const { authenticate, signup } = vi.hoisted(() => ({
  authenticate: vi.fn(),
  signup: vi.fn(),
}))

vi.mock('../app/AuthContext', () => ({
  useAuth: () => ({ user: null, login: authenticate, logout: vi.fn(), updateUser: vi.fn() }),
}))

vi.mock('../api/accounts', () => ({ signup }))

function renderLogin() {
  return render(<MemoryRouter><Login /></MemoryRouter>)
}

function renderSignup() {
  return render(<MemoryRouter><Signup /></MemoryRouter>)
}

describe('Login form', () => {
  beforeEach(() => {
    authenticate.mockReset()
    authenticate.mockResolvedValue({ username: 'Alex Morgan', useremail: 'alex@campus.edu' })
    signup.mockReset()
  })

  it('renders the sign-in form and its fields', () => {
    renderLogin()
    expect(screen.getByRole('heading', { name: 'Sign in to your account' })).toBeInTheDocument()
    expect(screen.getByLabelText('Email address')).toBeInTheDocument()
    expect(screen.getByLabelText('Password')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
  })

  it('shows required field validation when submitted empty', async () => {
    const user = userEvent.setup()
    renderLogin()
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('Enter your campus email address.')).toBeInTheDocument()
    expect(screen.getByText('Enter your password.')).toBeInTheDocument()
    expect(authenticate).not.toHaveBeenCalled()
  })

  it('shows invalid email feedback on blur', async () => {
    const user = userEvent.setup()
    renderLogin()
    await user.type(screen.getByLabelText('Email address'), 'not-an-email')
    await user.tab()
    expect(await screen.findByText(/Enter a valid email address/)).toBeInTheDocument()
  })

  it('toggles password visibility', async () => {
    const user = userEvent.setup()
    renderLogin()
    const password = screen.getByLabelText('Password')
    expect(password).toHaveAttribute('type', 'password')
    await user.click(screen.getByRole('button', { name: 'Show password' }))
    expect(password).toHaveAttribute('type', 'text')
    await user.click(screen.getByRole('button', { name: 'Hide password' }))
    expect(password).toHaveAttribute('type', 'password')
  })

  it('shows a loading state while login is pending', async () => {
    const user = userEvent.setup()
    let resolveLogin!: (value: { username: string; useremail: string }) => void
    authenticate.mockReturnValue(new Promise(resolve => { resolveLogin = resolve }))
    renderLogin()
    await user.type(screen.getByLabelText('Email address'), 'alex@campus.edu')
    await user.type(screen.getByLabelText('Password'), 'secret')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(screen.getByRole('button', { name: 'Signing in…' })).toBeDisabled()
    resolveLogin({ username: 'Alex Morgan', useremail: 'alex@campus.edu' })
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Signing in…' })).not.toBeInTheDocument())
  })

  it('shows a server error when the login API fails', async () => {
    const user = userEvent.setup()
    authenticate.mockRejectedValue(new ApiError('service unavailable', 503))
    renderLogin()
    await user.type(screen.getByLabelText('Email address'), 'alex@campus.edu')
    await user.type(screen.getByLabelText('Password'), 'secret')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('CampusFind could not sign you in right now. Please try again later.')).toBeInTheDocument()
  })
})

describe('Signup form', () => {
  beforeEach(() => {
    authenticate.mockReset()
    signup.mockReset()
    signup.mockResolvedValue({ user: { username: 'Alex Morgan', useremail: 'alex@campus.edu' } })
  })

  it('renders signup fields and password strength requirements', () => {
    renderSignup()
    expect(screen.getByRole('heading', { name: 'Create your account' })).toBeInTheDocument()
    expect(screen.getByLabelText('Full name')).toBeInTheDocument()
    expect(screen.getByLabelText('University email')).toBeInTheDocument()
    expect(screen.getByLabelText('Password')).toBeInTheDocument()
    expect(screen.getByLabelText('Confirm password')).toBeInTheDocument()
    expect(screen.getByText('Password security requirements')).toBeInTheDocument()
  })

  it('shows required field validation when submitted empty', async () => {
    const user = userEvent.setup()
    renderSignup()
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByText('Enter your full name.')).toBeInTheDocument()
    expect(screen.getByText('Enter your university email address.')).toBeInTheDocument()
    expect(screen.getByText('Enter a password.')).toBeInTheDocument()
    expect(screen.getByText('Confirm your password.')).toBeInTheDocument()
    expect(signup).not.toHaveBeenCalled()
  })

  it('validates password mismatch before calling signup', async () => {
    const user = userEvent.setup()
    renderSignup()
    await user.type(screen.getByLabelText('Full name'), 'Alex Morgan')
    await user.type(screen.getByLabelText('University email'), 'alex@campus.edu')
    await user.type(screen.getByLabelText('Password'), 'Campus!234')
    await user.type(screen.getByLabelText('Confirm password'), 'Campus!235')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByText('Passwords do not match.')).toBeInTheDocument()
    expect(signup).not.toHaveBeenCalled()
  })

  it('shows a loading state while registration is pending', async () => {
    const user = userEvent.setup()
    let resolveSignup!: (value: { user: { username: string; useremail: string } }) => void
    signup.mockReturnValue(new Promise(resolve => { resolveSignup = resolve }))
    renderSignup()
    await user.type(screen.getByLabelText('Full name'), 'Alex Morgan')
    await user.type(screen.getByLabelText('University email'), 'alex@campus.edu')
    await user.type(screen.getByLabelText('Password'), 'Campus!234')
    await user.type(screen.getByLabelText('Confirm password'), 'Campus!234')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(screen.getByRole('button', { name: 'Creating account…' })).toBeDisabled()
    resolveSignup({ user: { username: 'Alex Morgan', useremail: 'alex@campus.edu' } })
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Creating account…' })).not.toBeInTheDocument())
  })

  it('shows duplicate-email API feedback', async () => {
    const user = userEvent.setup()
    signup.mockRejectedValue(new ApiError('duplicate email', 409))
    renderSignup()
    await user.type(screen.getByLabelText('Full name'), 'Alex Morgan')
    await user.type(screen.getByLabelText('University email'), 'alex@campus.edu')
    await user.type(screen.getByLabelText('Password'), 'Campus!234')
    await user.type(screen.getByLabelText('Confirm password'), 'Campus!234')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByText(/account with this university email already exists/i)).toBeInTheDocument()
  })
})
