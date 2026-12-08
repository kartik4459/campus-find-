import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useOutletContext } from 'react-router-dom'
import { Mail, ShieldCheck, User, UserPlus } from 'lucide-react'
import { signup } from '../api/accounts'
import { ApiError } from '../api/core'
import {
  evaluatePasswordStrength,
  validateConfirmPassword,
  validateEmail,
  validateFullName,
  validateSignupPassword,
} from '../app/authValidation'
import { routes } from '../app/routes'
import { consumeSessionNotice, saveSession, type Student } from '../app/session'
import {
  AuthSplitLayout,
  AuthSubmitButton,
  IconInputField,
  PasswordInputField,
  PasswordStrengthMeter,
} from '../components/AuthForm'
import { ErrorState } from '../components/ui'

type SignupField = 'fullName' | 'email' | 'password' | 'confirmPassword'
type FieldErrors = Partial<Record<SignupField, string>>
type TouchedFields = Record<SignupField, boolean>

export function Signup() {
  const activeUser = useOutletContext<Student | null>()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [touched, setTouched] = useState<TouchedFields>({
    fullName: false,
    email: false,
    password: false,
    confirmPassword: false,
  })
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [submitError, setSubmitError] = useState('')
  const [sessionNotice, setSessionNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const submitting = useRef(false)

  const fullNameRef = useRef<HTMLInputElement>(null)
  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const confirmPasswordRef = useRef<HTMLInputElement>(null)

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

  function validateField(
    field: SignupField,
    values = { fullName, email, password, confirmPassword },
  ): string | undefined {
    switch (field) {
      case 'fullName':
        return validateFullName(values.fullName)
      case 'email':
        return validateEmail(values.email, 'university email address')
      case 'password':
        return validateSignupPassword(values.password)
      case 'confirmPassword':
        return validateConfirmPassword(values.password, values.confirmPassword)
    }
  }

  function handleFullNameChange(value: string) {
    setFullName(value)
    setSubmitError('')
    if (touched.fullName || fieldErrors.fullName) {
      setFieldErrors(prev => ({ ...prev, fullName: validateFullName(value) }))
    }
  }

  function handleEmailChange(value: string) {
    setEmail(value)
    setSubmitError('')
    if (touched.email || fieldErrors.email) {
      setFieldErrors(prev => ({
        ...prev,
        email: validateEmail(value, 'university email address'),
      }))
    }
  }

  function handlePasswordChange(value: string) {
    setPassword(value)
    setSubmitError('')
    setFieldErrors(prev => ({
      ...prev,
      password:
        touched.password || prev.password ? validateSignupPassword(value) : prev.password,
      confirmPassword:
        touched.confirmPassword || prev.confirmPassword
          ? validateConfirmPassword(value, confirmPassword)
          : prev.confirmPassword,
    }))
  }

  function handleConfirmPasswordChange(value: string) {
    setConfirmPassword(value)
    setSubmitError('')
    if (touched.confirmPassword || fieldErrors.confirmPassword) {
      setFieldErrors(prev => ({
        ...prev,
        confirmPassword: validateConfirmPassword(password, value),
      }))
    }
  }

  function handleBlur(field: SignupField) {
    setTouched(prev => ({ ...prev, [field]: true }))
    setFieldErrors(prev => ({
      ...prev,
      [field]: validateField(field),
    }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current) return

    const nextErrors: FieldErrors = {
      fullName: validateFullName(fullName),
      email: validateEmail(email, 'university email address'),
      password: validateSignupPassword(password),
      confirmPassword: validateConfirmPassword(password, confirmPassword),
    }

    setTouched({
      fullName: true,
      email: true,
      password: true,
      confirmPassword: true,
    })
    setFieldErrors(nextErrors)
    setSubmitError('')

    if (nextErrors.fullName) {
      fullNameRef.current?.focus()
      return
    }
    if (nextErrors.email) {
      emailRef.current?.focus()
      return
    }
    if (nextErrors.password) {
      passwordRef.current?.focus()
      return
    }
    if (nextErrors.confirmPassword) {
      confirmPasswordRef.current?.focus()
      return
    }

    submitting.current = true
    setBusy(true)
    try {
      const response = await signup({
        username: fullName.trim(),
        useremail: email.trim().toLowerCase(),
        userpassword: password,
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
        setSubmitError('An account with this university email already exists. Sign in or use another email.')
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
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <IconInputField
          ref={fullNameRef}
          id="signup-name"
          name="fullName"
          label="Full name"
          icon={User}
          autoComplete="name"
          placeholder="e.g. Alex Morgan"
          value={fullName}
          onChange={e => handleFullNameChange(e.target.value)}
          onBlur={() => handleBlur('fullName')}
          error={fieldErrors.fullName}
          disabled={busy}
          required
        />

        <IconInputField
          ref={emailRef}
          id="signup-email"
          name="email"
          label="University email"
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
          id="signup-password"
          name="password"
          label="Password"
          autoComplete="new-password"
          placeholder="Create a strong password"
          value={password}
          onChange={e => handlePasswordChange(e.target.value)}
          onBlur={() => handleBlur('password')}
          error={fieldErrors.password}
          disabled={busy}
          required
        />

        <PasswordStrengthMeter strength={strength} />

        <PasswordInputField
          ref={confirmPasswordRef}
          id="signup-confirm-password"
          name="confirmPassword"
          label="Confirm password"
          icon={ShieldCheck}
          autoComplete="new-password"
          placeholder="Re-enter your password"
          value={confirmPassword}
          onChange={e => handleConfirmPasswordChange(e.target.value)}
          onBlur={() => handleBlur('confirmPassword')}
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
