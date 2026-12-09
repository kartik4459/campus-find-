import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Lock, LogIn, Mail } from 'lucide-react'
import { ApiError } from '../api/core'
import { validateEmail, validateLoginPassword } from '../app/authValidation'
import { useAuthForm } from '../app/useAuthForm'
import { routes } from '../app/routes'
import { consumeSessionNotice } from '../app/session'
import { useAuth } from '../app/AuthContext'
import {
  AuthSplitLayout,
  AuthSubmitButton,
  IconInputField,
  PasswordInputField,
  StudentFields,
} from '../components/AuthForm'
import { ErrorState } from '../components/ui'

export function Login() {
  const { user: activeUser, login: authenticate } = useAuth()
  const { errors: fieldErrors, refresh, validatedValues } = useAuthForm(value => ({
    email: validateEmail(value('email')),
    password: validateLoginPassword(value('password')),
    studentId: value('studentId').trim() ? undefined : 'Enter your student ID.',
    department: value('department') ? undefined : 'Select your department.',
  }))
  const [remember, setRemember] = useState(true)
  const [submitError, setSubmitError] = useState('')
  const [sessionNotice, setSessionNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const submitting = useRef(false)

  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Sign in | CampusFind'
    return () => {
      document.title = previousTitle
    }
  }, [])

  useEffect(() => {
    const expired = consumeSessionNotice()
    if (expired) setSessionNotice(expired)
  }, [location.key])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current) return

    const value = validatedValues(event.currentTarget)
    setSubmitError('')
    if (!value) return

    submitting.current = true
    setBusy(true)
    try {
      const user = await authenticate({
        email: value('email').trim().toLowerCase(),
        password: value('password'),
        studentId: value('studentId').trim(),
        department: value('department'),
      }, remember)
      const dest = (location.state as { from?: unknown } | null)?.from
      navigate(typeof dest === 'string' && /^\/(?![/\\])/.test(dest) ? dest : routes.home, {
        replace: true,
        state: {
          notice: `Welcome back, ${user.username}.`,
        },
      })
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setSubmitError('Your sign-in details are incorrect. Check your email, password, student ID, and department.')
      } else if (err instanceof ApiError && err.status >= 500) {
        setSubmitError('CampusFind could not sign you in right now. Please try again later.')
      } else if (err instanceof ApiError) {
        setSubmitError(err.message)
      } else if (err instanceof Error && err.message.includes('incomplete sign-in response')) {
        setSubmitError('CampusFind could not confirm your sign-in. Please try again.')
      } else {
        setSubmitError('Unable to reach CampusFind. Check your connection and try again.')
      }
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }

  return (
    <AuthSplitLayout
      ariaLabel="Sign in"
      badgeIcon={Lock}
      title="Sign in to your account"
      subtitle="Enter your campus account details to continue"
      asideHeading="Reconnect with your lost items faster."
      asideBody="Sign in with your campus account to manage lost and found reports, review verified claims, and coordinate safe handovers."
      sessionNotice={sessionNotice}
      activeUser={activeUser}
    >
      <form
        className="auth-form"
        onSubmit={handleSubmit}
        onBlur={refresh}
        onChange={event => {
          refresh(event)
          setSubmitError('')
        }}
        noValidate
      >
        <IconInputField
          id="login-email"
          name="email"
          label="Email address"
          icon={Mail}
          type="email"
          inputMode="email"
          autoComplete="username"
          placeholder="student@chitkara.edu.in"
          error={fieldErrors.email}
          disabled={busy}
          required
        />

        <PasswordInputField
          id="login-password"
          name="password"
          label="Password"
          autoComplete="current-password"
          placeholder="Enter your password"
          error={fieldErrors.password}
          disabled={busy}
          required
        />

        <StudentFields prefix="login" errors={fieldErrors} disabled={busy} />

        <div className="auth-options-row">
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={remember}
              onChange={e => setRemember(e.target.checked)}
              disabled={busy}
            />
            <span>Remember me on this browser</span>
          </label>
          <Link className="auth-inline-link" to={routes.forgotPassword} state={location.state}>
            Forgot password?
          </Link>
        </div>

        {submitError && <ErrorState>{submitError}</ErrorState>}

        <AuthSubmitButton
          busy={busy}
          idleLabel="Sign in"
          loadingLabel="Signing in…"
          icon={LogIn}
        />

        <div className="auth-switch-link auth-divider">
          Don’t have a campus account?{' '}
          <Link to={routes.signup} state={location.state}>
            Create an account
          </Link>
        </div>
      </form>
    </AuthSplitLayout>
  )
}
