import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useOutletContext } from 'react-router-dom'
import {
  Bell,
  Eye,
  EyeOff,
  LoaderCircle,
  Lock,
  LogIn,
  Mail,
  ScanSearch,
  ShieldCheck,
} from 'lucide-react'
import { login } from '../api/accounts'
import { routes } from '../app/routes'
import { consumeSessionNotice, saveSession, type Student } from '../app/session'
import logoImg from '../assets/campusfind-logo.png'
import { Button, Card, ErrorState, FormField, Input, Notice } from '../components/ui'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type FieldErrors = {
  email?: string
  password?: string
}

function validateEmail(raw: string): string | undefined {
  const email = raw.trim()
  if (!email) return 'Enter your campus email address.'
  if (!EMAIL_RE.test(email)) return 'Enter a valid email address (for example, name@campus.edu).'
  return undefined
}

function validatePassword(raw: string): string | undefined {
  if (!raw) return 'Enter your password.'
  return undefined
}

const highlights = [
  {
    icon: ScanSearch,
    tone: 'accent',
    title: 'Multi-attribute item matching',
    desc: 'Compare category, color, campus zone, and dates to spot probable matches quickly.',
  },
  {
    icon: ShieldCheck,
    tone: 'found',
    title: 'Private ownership verification',
    desc: 'Review hidden identifying details before unlocking private match conversations.',
  },
  {
    icon: Bell,
    tone: 'lost',
    title: 'Instant claim & chat alerts',
    desc: 'Stay notified when potential matches or handover updates arrive on your reports.',
  },
] as const

export function Login() {
  const activeUser = useOutletContext<Student | null>()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [remember, setRemember] = useState(true)
  const [touched, setTouched] = useState({ email: false, password: false })
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [submitError, setSubmitError] = useState('')
  const [sessionNotice, setSessionNotice] = useState('')
  const [busy, setBusy] = useState(false)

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
      setFieldErrors(prev => ({ ...prev, password: validatePassword(value) }))
    }
  }

  function handleBlur(field: 'email' | 'password') {
    setTouched(prev => ({ ...prev, [field]: true }))
    setFieldErrors(prev => ({
      ...prev,
      [field]: field === 'email' ? validateEmail(email) : validatePassword(password),
    }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return

    const nextErrors: FieldErrors = {
      email: validateEmail(email),
      password: validatePassword(password),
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
      setSubmitError(err instanceof Error ? err.message : 'Unable to sign in. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="auth-viewport" aria-label="Sign in">
      <div className="auth-login-grid">
        <aside className="auth-brand-aside" aria-label="CampusFind highlights">
          <div className="auth-brand-tag">
            <img src={logoImg} alt="" className="brand-logo-img" aria-hidden="true" />
            <span>CampusFind Portal</span>
          </div>
          <h2>Reconnect with your lost items faster.</h2>
          <p>
            Sign in with your campus account to manage lost and found reports, review verified
            claims, and coordinate safe handovers.
          </p>
          <ul className="auth-feature-list">
            {highlights.map(({ icon: Icon, tone, title, desc }) => (
              <li key={title} className="auth-feature-item">
                <span className={`auth-feature-icon tone-${tone}`} aria-hidden="true">
                  <Icon size={18} />
                </span>
                <div>
                  <strong>{title}</strong>
                  <small>{desc}</small>
                </div>
              </li>
            ))}
          </ul>
        </aside>

        <div className="auth-panel">
          <Card className="auth-card">
            <header className="auth-card-head">
              <div className="auth-avatar-badge" aria-hidden="true">
                <Lock size={22} />
              </div>
              <h1>Sign in to your account</h1>
              <p>Enter your campus email and password to continue</p>
            </header>

            <div className="auth-card-body">
              {sessionNotice && <Notice error>{sessionNotice}</Notice>}

              {activeUser && (
                <Notice>
                  Signed in as <strong>{activeUser.username}</strong> ({activeUser.useremail}).{' '}
                  <Link to={routes.dashboard}>Go to dashboard</Link>
                </Notice>
              )}

              <form className="auth-form" onSubmit={handleSubmit} noValidate>
                <FormField id="login-email" label="Email address" error={fieldErrors.email}>
                  <div className="input-icon-wrap">
                    <Mail size={16} aria-hidden="true" />
                    <Input
                      ref={emailRef}
                      id="login-email"
                      name="email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      placeholder="student@chitkara.edu.in"
                      value={email}
                      onChange={e => handleEmailChange(e.target.value)}
                      onBlur={() => handleBlur('email')}
                      aria-invalid={Boolean(fieldErrors.email)}
                      aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
                      disabled={busy}
                      required
                    />
                  </div>
                </FormField>

                <FormField id="login-password" label="Password" error={fieldErrors.password}>
                  <div className="password-control">
                    <div className="input-icon-wrap">
                      <Lock size={16} aria-hidden="true" />
                      <Input
                        ref={passwordRef}
                        id="login-password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        placeholder="Enter your password"
                        value={password}
                        onChange={e => handlePasswordChange(e.target.value)}
                        onBlur={() => handleBlur('password')}
                        aria-invalid={Boolean(fieldErrors.password)}
                        aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
                        disabled={busy}
                        required
                      />
                    </div>
                    <Button
                      className="password-toggle-btn"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      title={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPassword(visible => !visible)}
                      disabled={busy}
                    >
                      {showPassword ? (
                        <EyeOff size={18} aria-hidden="true" />
                      ) : (
                        <Eye size={18} aria-hidden="true" />
                      )}
                    </Button>
                  </div>
                </FormField>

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

                <Button
                  variant="primary"
                  type="submit"
                  className="auth-submit-btn"
                  disabled={busy}
                  aria-busy={busy}
                >
                  {busy ? (
                    <>
                      <LoaderCircle size={17} className="spin" aria-hidden="true" />
                      <span>Signing in…</span>
                    </>
                  ) : (
                    <>
                      <LogIn size={17} aria-hidden="true" />
                      <span>Sign in</span>
                    </>
                  )}
                </Button>

                <div className="auth-switch-link auth-divider">
                  Don’t have a campus account?{' '}
                  <Link to={routes.signup} state={location.state}>
                    Create an account
                  </Link>
                </div>
              </form>
            </div>
          </Card>
        </div>
      </div>
    </section>
  )
}
