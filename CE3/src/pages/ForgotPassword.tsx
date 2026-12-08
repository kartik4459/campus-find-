import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowLeft, KeyRound, LoaderCircle, Mail, Send } from 'lucide-react'
import { requestPasswordReset } from '../api/accounts'
import { routes } from '../app/routes'
import { Button, Card, ErrorState, FormField, Input, Notice } from '../components/ui'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validateEmail(raw: string): string | undefined {
  const email = raw.trim()
  if (!email) return 'Enter your campus email address.'
  if (!EMAIL_RE.test(email)) return 'Enter a valid email address (for example, name@campus.edu).'
  return undefined
}

export function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [touched, setTouched] = useState(false)
  const [emailError, setEmailError] = useState<string | undefined>()
  const [submitError, setSubmitError] = useState('')
  const [sentMessage, setSentMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const emailRef = useRef<HTMLInputElement>(null)
  const location = useLocation()

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Reset password | CampusFind'
    return () => {
      document.title = previousTitle
    }
  }, [])

  function handleChange(value: string) {
    setEmail(value)
    setSubmitError('')
    setSentMessage('')
    if (touched || emailError) {
      setEmailError(validateEmail(value))
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return

    const err = validateEmail(email)
    setTouched(true)
    setEmailError(err)
    setSubmitError('')
    setSentMessage('')

    if (err) {
      emailRef.current?.focus()
      return
    }

    setBusy(true)
    try {
      const response = await requestPasswordReset(email.trim().toLowerCase())
      setSentMessage(
        response?.message ||
          'If an account exists for that email, password reset instructions have been sent.',
      )
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : 'Unable to send password reset request.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="auth-viewport" aria-label="Reset password">
      <div className="auth-panel">
        <Card className="auth-card">
          <header className="auth-card-head">
            <div className="auth-avatar-badge" aria-hidden="true">
              <KeyRound size={22} />
            </div>
            <h1>Reset your password</h1>
            <p>Enter your campus email to request password reset instructions</p>
          </header>

          <div className="auth-card-body">
            <form className="auth-form" onSubmit={handleSubmit} noValidate>
              <FormField id="reset-email" label="Email address" error={emailError}>
                <div className="input-icon-wrap">
                  <Mail size={16} aria-hidden="true" />
                  <Input
                    ref={emailRef}
                    id="reset-email"
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="student@chitkara.edu.in"
                    value={email}
                    onChange={e => handleChange(e.target.value)}
                    onBlur={() => {
                      setTouched(true)
                      setEmailError(validateEmail(email))
                    }}
                    aria-invalid={Boolean(emailError)}
                    aria-describedby={emailError ? 'reset-email-error' : undefined}
                    disabled={busy}
                    required
                  />
                </div>
              </FormField>

              {submitError && <ErrorState>{submitError}</ErrorState>}
              {sentMessage && <Notice>{sentMessage}</Notice>}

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
                    <span>Sending request…</span>
                  </>
                ) : (
                  <>
                    <Send size={17} aria-hidden="true" />
                    <span>Send reset link</span>
                  </>
                )}
              </Button>

              <div className="auth-options-row auth-divider">
                <Link className="auth-inline-link auth-back-link" to={routes.login} state={location.state}>
                  <ArrowLeft size={15} aria-hidden="true" />
                  <span>Back to sign in</span>
                </Link>
                <Link className="auth-inline-link" to={routes.signup} state={location.state}>
                  Create an account
                </Link>
              </div>
            </form>
          </div>
        </Card>
      </div>
    </section>
  )
}
