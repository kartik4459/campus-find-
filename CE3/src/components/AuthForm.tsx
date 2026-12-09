import { forwardRef, useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  Bell,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  LoaderCircle,
  Lock,
  ScanSearch,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react'
import type { PasswordStrength } from '../app/authValidation'
import { departments } from '../app/departments'
import { routes } from '../app/routes'
import type { Student } from '../app/session'
import logoImg from '../assets/campusfind-logo.png'
import { Button, Card, FormField, Input, Notice, Select } from './ui'

interface IconInputFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string
  label: string
  icon: LucideIcon
  error?: string
}

export const IconInputField = forwardRef<HTMLInputElement, IconInputFieldProps>(
  function IconInputField({ id, label, icon: Icon, error, ...inputProps }, ref) {
    return (
      <FormField id={id} label={label} error={error}>
        <div className="input-icon-wrap">
          <Icon size={16} aria-hidden="true" />
          <Input
            ref={ref}
            id={id}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${id}-error` : undefined}
            {...inputProps}
          />
        </div>
      </FormField>
    )
  },
)

export function StudentFields({ prefix, errors, disabled }: {
  prefix: string
  errors: { studentId?: string; department?: string }
  disabled: boolean
}) {
  return (
    <>
      <FormField id={prefix + '-student-id'} label="Student ID" error={errors.studentId}>
        <Input name="studentId" required disabled={disabled} />
      </FormField>
      <FormField id={prefix + '-department'} label="Department" error={errors.department}>
        <Select name="department" required disabled={disabled} defaultValue="">
          <option value="">Select your department</option>
          {departments.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </Select>
      </FormField>
    </>
  )
}

interface PasswordInputFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  id: string
  label: string
  error?: string
  icon?: LucideIcon
}

export const PasswordInputField = forwardRef<HTMLInputElement, PasswordInputFieldProps>(
  function PasswordInputField(
    { id, label, error, icon: Icon = Lock, disabled, ...inputProps },
    ref,
  ) {
    const [visible, setVisible] = useState(false)

    return (
      <FormField id={id} label={label} error={error}>
        <div className="password-control">
          <div className="input-icon-wrap">
            <Icon size={16} aria-hidden="true" />
            <Input
              ref={ref}
              id={id}
              type={visible ? 'text' : 'password'}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? `${id}-error` : undefined}
              disabled={disabled}
              {...inputProps}
            />
          </div>
          <Button
            className="password-toggle-btn"
            aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
            aria-pressed={visible}
            title={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
            onClick={() => setVisible(current => !current)}
            disabled={disabled}
          >
            {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </Button>
        </div>
      </FormField>
    )
  },
)

export function PasswordStrengthMeter({ strength }: { strength: PasswordStrength }) {
  const { rules, score, label, color } = strength

  return (
    <div className="password-strength-box" aria-live="polite">
      <div className="strength-header">
        <span>Password security requirements</span>
        <strong style={{ color }}>{label}</strong>
      </div>
      <div
        className="strength-track"
        role="progressbar"
        aria-label="Password strength"
        aria-valuemin={0}
        aria-valuemax={rules.length}
        aria-valuenow={score}
        aria-valuetext={label}
      >
        <div
          className="strength-fill"
          style={{
            width: `${(score / rules.length) * 100}%`,
            backgroundColor: color,
          }}
        />
      </div>
      <ul className="password-rules">
        {rules.map(rule => (
          <li key={rule.id} className={rule.met ? 'met' : ''}>
            {rule.met ? (
              <CheckCircle2 size={14} aria-hidden="true" />
            ) : (
              <Circle size={14} aria-hidden="true" />
            )}
            <span>{rule.label}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function AuthSubmitButton({
  busy,
  idleLabel,
  loadingLabel,
  icon: Icon,
}: {
  busy: boolean
  idleLabel: string
  loadingLabel: string
  icon: LucideIcon
}) {
  return (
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
          <span>{loadingLabel}</span>
        </>
      ) : (
        <>
          <Icon size={17} aria-hidden="true" />
          <span>{idleLabel}</span>
        </>
      )}
    </Button>
  )
}

const defaultHighlights = [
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

export function AuthSplitLayout({
  ariaLabel,
  badgeIcon: BadgeIcon,
  title,
  subtitle,
  asideHeading,
  asideBody,
  sessionNotice,
  activeUser,
  children,
}: {
  ariaLabel: string
  badgeIcon: LucideIcon
  title: string
  subtitle: string
  asideHeading: string
  asideBody: string
  sessionNotice?: string
  activeUser?: Student | null
  children: ReactNode
}) {
  return (
    <section className="auth-viewport" aria-label={ariaLabel}>
      <div className="auth-login-grid">
        <aside className="auth-brand-aside" aria-label="CampusFind highlights">
          <div className="auth-brand-tag">
            <img src={logoImg} alt="" className="brand-logo-img" aria-hidden="true" />
            <span>CampusFind Portal</span>
          </div>
          <h2>{asideHeading}</h2>
          <p>{asideBody}</p>
          <ul className="auth-feature-list">
            {defaultHighlights.map(({ icon: Icon, tone, title: itemTitle, desc }) => (
              <li key={itemTitle} className="auth-feature-item">
                <span className={`auth-feature-icon tone-${tone}`} aria-hidden="true">
                  <Icon size={18} />
                </span>
                <div>
                  <strong>{itemTitle}</strong>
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
                <BadgeIcon size={22} />
              </div>
              <h1>{title}</h1>
              <p>{subtitle}</p>
            </header>

            <div className="auth-card-body">
              {sessionNotice && <Notice error>{sessionNotice}</Notice>}

              {activeUser && (
                <Notice>
                  Signed in as <strong>{activeUser.username}</strong> ({activeUser.useremail}).{' '}
                  <Link to={routes.dashboard}>Go to dashboard</Link>
                </Notice>
              )}

              {children}
            </div>
          </Card>
        </div>
      </div>
    </section>
  )
}
