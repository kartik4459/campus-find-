import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Mail, Phone, ShieldCheck, User, UserPlus } from 'lucide-react'
import { signup } from '../api/accounts'
import { ApiError } from '../api/core'
import {
  evaluatePasswordStrength,
  validateConfirmPassword,
  validateEmail,
  validateFullName,
  validateSignupPassword,
} from '../app/authValidation'
import { useAuthForm } from '../app/useAuthForm'
import { routes } from '../app/routes'
import { consumeSessionNotice, saveSession } from '../app/session'
import { useAuth } from '../app/AuthContext'
import {
  AuthSplitLayout,
  AuthSubmitButton,
  IconInputField,
  PasswordInputField,
  StudentFields,
  PasswordStrengthMeter,
} from '../components/AuthForm'
import { ErrorState } from '../components/ui'

export function Signup() {
  const { user: activeUser } = useAuth()
  const { errors: fieldErrors, refresh, validatedValues, password } = useAuthForm(value => ({
    fullName: validateFullName(value('fullName')),
    email: validateEmail(value('email'), 'university email address'),
    contactPhone: /^\+?[0-9\s-]{8,}$/.test(value('contactPhone').trim()) ? undefined : 'Enter a valid contact phone number.',
    studentId: value('studentId').trim().length >= 4 ? undefined : 'Student ID must be at least 4 characters long.',
    department: value('department') ? undefined : 'Select your department.',
    password: validateSignupPassword(value('password')),
    confirmPassword: validateConfirmPassword(value('password'), value('confirmPassword')),
  }))
  const [submitError, setSubmitError] = useState('')
  const [sessionNotice, setSessionNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const submitting = useRef(false)


  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Create account | CampusFind'
    return () => {
      document.title = previousTitle
    }
  }, [])

  useEffect(() => {
    const expired = consumeSessionNotice()
    if (expired) setSessionNotice(expired)
  }, [location.key])

  const strength = evaluatePasswordStrength(password)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current) return

    const value = validatedValues(event.currentTarget)
    setSubmitError('')
    if (!value) return

    submitting.current = true
    setBusy(true)
    try {
      const response = await signup({
        username: value('fullName').trim(),
        useremail: value('email').trim().toLowerCase(),
        userpassword: value('password'),
        contactPhone: value('contactPhone').trim(),
        studentId: value('studentId').trim(),
        department: value('department'),
      })
      if (!response?.user?.useremail) {
        throw new Error('CampusFind returned an incomplete registration response.')
      }

      saveSession(response.user, { remember: true })
      const dest = (location.state as { from?: unknown } | null)?.from
      navigate(typeof dest === 'string' && /^\/(?![/\\])/.test(dest) ? dest : routes.home, {
        replace: true,
        state: { notice: `Account created. Welcome to CampusFind, ${response.user.username}.` },
      })
    } catch (err) {
      if (
        err instanceof ApiError &&
        (err.status === 409 || /duplicate|already (?:registered|exists|in use)/i.test(err.message))
      ) {
        setSubmitError(/student id/i.test(err.message) ? err.message : 'An account with this university email already exists. Sign in or use another email.')
      } else if (err instanceof ApiError && (err.status === 400 || err.status === 422)) {
        setSubmitError(err.message || 'Some signup details need attention. Check the form and try again.')
      } else if (err instanceof ApiError && err.status >= 500) {
        setSubmitError('CampusFind could not create your account right now. Please try again later.')
      } else if (err instanceof ApiError) {
        setSubmitError(err.message)
      } else if (err instanceof Error && err.message.includes('incomplete registration response')) {
        setSubmitError('CampusFind could not confirm account creation. Please try signing in before submitting again.')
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
      ariaLabel="Create account"
      badgeIcon={ShieldCheck}
      title="Create your account"
      subtitle="Join CampusFind with your university email"
      asideHeading="Help your campus recover lost belongings."
      asideBody="Register with your university email to report lost or found items, verify ownership claims, and chat securely."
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
          id="signup-name"
          name="fullName"
          label="Full name"
          icon={User}
          autoComplete="name"
          placeholder="e.g. Alex Morgan"
          error={fieldErrors.fullName}
          disabled={busy}
          required
        />

        <IconInputField
          id="signup-email"
          name="email"
          label="University email"
          icon={Mail}
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="student@chitkara.edu.in"
          error={fieldErrors.email}
          disabled={busy}
          required
        />

        <IconInputField
          id="signup-phone"
          name="contactPhone"
          label="Contact phone"
          icon={Phone}
          type="tel"
          autoComplete="tel"
          error={fieldErrors.contactPhone}
          disabled={busy}
          required
        />

        <StudentFields prefix="signup" errors={fieldErrors} disabled={busy} />

        <PasswordInputField
          id="signup-password"
          name="password"
          label="Password"
          autoComplete="new-password"
          placeholder="Create a strong password"
          error={fieldErrors.password}
          disabled={busy}
          required
        />

        <PasswordStrengthMeter strength={strength} />

        <PasswordInputField
          id="signup-confirm-password"
          name="confirmPassword"
          label="Confirm password"
          icon={ShieldCheck}
          autoComplete="new-password"
          placeholder="Re-enter your password"
          error={fieldErrors.confirmPassword}
          disabled={busy}
          required
        />

        {submitError && <ErrorState>{submitError}</ErrorState>}

        <AuthSubmitButton
          busy={busy}
          idleLabel="Create account"
          loadingLabel="Creating account…"
          icon={UserPlus}
        />

        <div className="auth-switch-link auth-divider">
          Already have a campus account?{' '}
          <Link to={routes.login} state={location.state}>
            Sign in
          </Link>
        </div>
      </form>
    </AuthSplitLayout>
  )
}
