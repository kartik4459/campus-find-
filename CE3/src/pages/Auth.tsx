import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useOutletContext } from 'react-router-dom'
import { Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react'
import { login, signup } from '../api/accounts'
import { consumeSessionNotice, saveSession, type Student } from '../app/session'
import { routes } from '../app/routes'
import { Button, Card, Input, FormField, Select, ErrorState, Notice } from '../components/ui'

export const departments: readonly [string, string][] = [
  ['Computer Science', 'Computer Science & IT'],
  ['Engineering', 'Engineering (Mech/Elec/Civil)'],
  ['Business & MBA', 'Business & Administration'],
  ['Sciences', 'Natural Sciences'],
  ['Humanities & Arts', 'Humanities & Arts'],
  ['Medicine', 'Medicine & Health Sciences'],
  ['Other', 'Other Course'],
]

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_RE = /^\+?[0-9\s-]{8,}$/

export function Auth({ register = false }: { register?: boolean }) {
  const activeUser = useOutletContext<Student | null>()
  const [visible, show] = useState(false)
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [error, setError] = useState('')
  const [sessionNotice, setSessionNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    const expired = consumeSessionNotice()
    if (expired) setSessionNotice(expired)
  }, [location.key])

  const checks = [
    password.length >= 8,
    /[a-z]/i.test(password),
    /\d/.test(password),
    /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password),
  ]
  const score = checks.filter(Boolean).length
  const strengthLabel =
    score === 0 ? 'Too weak' : score <= 2 ? 'Moderate' : score === 3 ? 'Good' : 'Strong'
  const strengthColor =
    score === 0
      ? 'var(--danger)'
      : score <= 2
        ? 'var(--warning)'
        : score === 3
          ? 'var(--lost)'
          : 'var(--found)'

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const data = new FormData(event.currentTarget)
    const value = (key: string) => String(data.get(key) || '').trim()
    setError('')

    const email = value('email').toLowerCase()
    const studentId = value('studentId')
    const department = value('department')

    if (!EMAIL_RE.test(email)) {
      setError('Enter a valid email address.')
      return
    }
    if (!studentId || (register && studentId.length < 4)) {
      setError(register ? 'Student ID must be at least 4 characters long.' : 'Enter your Student ID.')
      return
    }
    if (!department) {
      setError('Select your department or course.')
      return
    }

    if (register) {
      const name = value('name')
      const phone = value('phone')
      if (name.length < 2) {
        setError('Full name must be at least 2 characters long.')
        return
      }
      if (!PHONE_RE.test(phone)) {
        setError('Enter a valid phone number with at least eight digits.')
        return
      }
      if (!checks.every(Boolean) || password !== String(data.get('confirm') || '')) {
        setError('Meet all password requirements and confirm the same password.')
        return
      }
    } else if (!password) {
      setError('Enter your password.')
      return
    }

    setBusy(true)
    try {
      const { user } = register
        ? await signup({
            username: value('name'),
            useremail: email,
            userpassword: password,
            contactPhone: value('phone'),
            studentId,
            department,
          })
        : await login({ email, password, studentId, department })
      saveSession(user, { remember: register ? true : remember })
      const dest = location.state?.from
      navigate(typeof dest === 'string' && /^\/(?![/\\])/.test(dest) ? dest : routes.home, {
        replace: true,
        state: {
          notice: register
            ? 'Account created. You’re signed in.'
            : 'Welcome back, ' + user.username + '.',
        },
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="auth-viewport" aria-label={register ? 'Create account' : 'Sign in'}>
      <div className="auth-panel">
        <Card>
          <header className="auth-card-head">
            <div className="auth-avatar-badge" aria-hidden="true">
              {register ? <ShieldCheck size={24} /> : <Lock size={24} />}
            </div>
            <h2>{register ? 'Create your account' : 'Sign in to your account'}</h2>
            <p>
              {register
                ? 'Join CampusFind Lost & Found'
                : 'Enter your campus credentials to sign in'}
            </p>
          </header>

          <div className="report-stack">
            {sessionNotice && <Notice error>{sessionNotice}</Notice>}
            {activeUser && (
              <Notice>
                Signed in as <strong>{activeUser.username}</strong> ({activeUser.useremail}).{' '}
                <Link to={routes.dashboard}>Go to dashboard</Link>
              </Notice>
            )}
            <form className="report-stack" onSubmit={submit} noValidate>
              {register && (
                <FormField id="name" label="Full name">
                  <Input
                    name="name"
                    id="name"
                    autoComplete="name"
                    placeholder="e.g. Alex Morgan"
                    required
                    minLength={2}
                  />
                </FormField>
              )}
              <FormField id="email" label="Email address">
                <Input
                  name="email"
                  id="email"
                  type="email"
                  autoComplete="username"
                  placeholder="student@chitkara.edu.in"
                  required
                />
              </FormField>
              {register && (
                <FormField id="phone" label="Contact phone">
                  <Input
                    name="phone"
                    id="phone"
                    type="tel"
                    autoComplete="tel"
                    placeholder="+91 98765 43210"
                    required
                  />
                </FormField>
              )}
              <div className="account-grid">
                <FormField id="studentId" label="Student ID">
                  <Input
                    id="studentId"
                    name="studentId"
                    placeholder="STU-2026-0891"
                    required
                    minLength={register ? 4 : undefined}
                  />
                </FormField>
                <FormField id="department" label="Department / course">
                  <Select id="department" name="department" defaultValue="" required>
                    <option value="" disabled>
                      Select department
                    </option>
                    {departments.map(([v, l]) => (
                      <option value={v} key={v}>
                        {l}
                      </option>
                    ))}
                  </Select>
                </FormField>
              </div>
              <FormField id="password" label="Password">
                <div className="password-control">
                  <Input
                    id="password"
                    name="password"
                    type={visible ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    autoComplete={register ? 'new-password' : 'current-password'}
                    placeholder="••••••••"
                    required
                  />
                  <Button
                    aria-label={visible ? 'Hide password' : 'Show password'}
                    onClick={() => show(!visible)}
                  >
                    {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                  </Button>
                </div>
              </FormField>
              {register ? (
                <>
                  <div className="password-strength-box">
                    <div className="strength-header">
                      <span>Password security requirements</span>
                      <strong style={{ color: strengthColor }}>{strengthLabel}</strong>
                    </div>
                    <div className="strength-track">
                      <div
                        className="strength-fill"
                        style={{
                          width: `${(score / 4) * 100}%`,
                          backgroundColor: strengthColor,
                        }}
                      />
                    </div>
                    <ul className="password-rules">
                      {['8+ characters', 'Letter (a-z)', 'Number (0-9)', 'Special character'].map(
                        (label, i) => (
                          <li key={label} className={checks[i] ? 'met' : ''}>
                            {checks[i] ? '✓ ' : '○ '}
                            {label}
                          </li>
                        ),
                      )}
                    </ul>
                  </div>
                  <FormField id="confirm" label="Confirm password">
                    <Input
                      id="confirm"
                      name="confirm"
                      type={visible ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Re-enter your password"
                      required
                    />
                  </FormField>
                </>
              ) : (
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={e => setRemember(e.target.checked)}
                  />
                  <span>Remember me on this browser</span>
                </label>
              )}
              {error && <ErrorState>{error}</ErrorState>}
              <Button variant="primary" type="submit" disabled={busy}>
                {busy
                  ? register
                    ? 'Creating account…'
                    : 'Signing in…'
                  : register
                    ? 'Create account'
                    : 'Sign in'}
              </Button>
              <div className="auth-switch-link">
                <Link to={register ? routes.login : routes.signup} state={location.state}>
                  {register ? 'Already registered? Sign in here' : 'Create a campus account'}
                </Link>
              </div>
            </form>
          </div>
        </Card>
      </div>
    </section>
  )
}
