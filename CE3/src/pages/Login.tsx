import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useOutletContext } from 'react-router-dom'
import { Lock, LogIn, Mail } from 'lucide-react'
import { login } from '../api/accounts'
import { ApiError } from '../api/core'
import { validateEmail, validateLoginPassword } from '../app/authValidation'
import { routes } from '../app/routes'
import { consumeSessionNotice, saveSession, type Student } from '../app/session'
import {
  AuthSplitLayout,
  AuthSubmitButton,
  IconInputField,
  PasswordInputField,
} from '../components/AuthForm'
import { ErrorState } from '../components/ui'

type FieldErrors = {
  email?: string
  password?: string
}

export function Login() {
  const activeUser = useOutletContext<Student | null>()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [touched, setTouched] = useState({ email: false, password: false })
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [submitError, setSubmitError] = useState('')
  const [sessionNotice, setSessionNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const submitting = useRef(false)

  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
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

  function handleEmailChange(value: string) {
    setEmail(value)
    setSubmitError('')
    if (touched.email || fieldErrors.email) {
      setFieldErrors(prev => ({ ...prev, email: validateEmail(value) }))
    }
  }

  function handlePasswordChange(value: string) {
    setPassword(value)
    setSubmitError('')
    if (touched.password || fieldErrors.password) {
      setFieldErrors(prev => ({ ...prev, password: validateLoginPassword(value) }))
    }
  }

  function handleBlur(field: 'email' | 'password') {
    setTouched(prev => ({ ...prev, [field]: true }))
    setFieldErrors(prev => ({
      ...prev,
      [field]: field === 'email' ? validateEmail(email) : validateLoginPassword(password),
    }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current) return

    const nextErrors: FieldErrors = {
      email: validateEmail(email),
      password: validateLoginPassword(password),
    }

    setTouched({ email: true, password: true })
    setFieldErrors(nextErrors)
    setSubmitError('')

    if (nextErrors.email) {
      emailRef.current?.focus()
      return
    }
    if (nextErrors.password) {
      passwordRef.current?.focus()
      return
    }

    submitting.current = true
    setBusy(true)
    try {
      const response = await login({
        email: email.trim().toLowerCase(),
        password,
      })
      if (!response?.user?.useremail) {
        throw new Error('Unexpected response from authentication server.')
      }
      saveSession(response.user, { remember })
      const dest = (location.state as { from?: unknown } | null)?.from
      navigate(typeof dest === 'string' && /^\/(?![/\\])/.test(dest) ? dest : routes.home, {
        replace: true,
        state: {
          notice: `Welcome back, ${response.user.username}.`,
        },
      })
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setSubmitError('The email or password is incorrect. Check your details and try again.')
      } else if (err instanceof ApiError && err.status >= 500) {
        setSubmitError('CampusFind could not sign you in right now. Please try again later.')
      } else if (err instanceof ApiError) {
        setSubmitError(err.message)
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
      subtitle="Enter your campus email and password to continue"
      asideHeading="Reconnect with your lost items faster."
      asideBody="Sign in with your campus account to manage lost and found reports, review verified claims, and coordinate safe handovers."
      sessionNotice={sessionNotice}
      activeUser={activeUser}
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <IconInputField
          ref={emailRef}
          id="login-email"
          name="email"
          label="Email address"
          icon={Mail}
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="student@chitkara.edu.in"
          value={email}
          onChange={e => handleEmailChange(e.target.value)}
          onBlur={() => handleBlur('email')}
          error={fieldErrors.email}
          disabled={busy}
          required
        />

        <PasswordInputField
          ref={passwordRef}
          id="login-password"
          name="password"
          label="Password"
          autoComplete="current-password"
          placeholder="Enter your password"
          value={password}
          onChange={e => handlePasswordChange(e.target.value)}
          onBlur={() => handleBlur('password')}
          error={fieldErrors.password}
          disabled={busy}
          required
        />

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
