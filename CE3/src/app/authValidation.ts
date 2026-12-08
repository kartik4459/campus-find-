export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export interface PasswordRule {
  id: string
  label: string
  met: boolean
}

export interface PasswordStrength {
  rules: PasswordRule[]
  score: number
  isValid: boolean
  label: string
  color: string
}

export function validateFullName(raw: string): string | undefined {
  const name = raw.trim()
  if (!name) return 'Enter your full name.'
  if (name.length < 2) return 'Full name must be at least 2 characters long.'
  return undefined
}

export function validateEmail(raw: string, label = 'campus email address'): string | undefined {
  const email = raw.trim()
  if (!email) return `Enter your ${label}.`
  if (!EMAIL_RE.test(email)) return 'Enter a valid email address (for example, name@campus.edu).'
  return undefined
}

export function validateLoginPassword(raw: string): string | undefined {
  if (!raw) return 'Enter your password.'
  return undefined
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  const rules: PasswordRule[] = [
    { id: 'length', label: '8+ characters', met: password.length >= 8 },
    { id: 'letter', label: 'Letter (a-z)', met: /[a-z]/i.test(password) },
    { id: 'number', label: 'Number (0-9)', met: /\d/.test(password) },
    {
      id: 'special',
      label: 'Special character',
      met: /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password),
    },
  ]
  const score = rules.filter(rule => rule.met).length
  const label =
    score === 0 ? 'Too weak' : score <= 2 ? 'Moderate' : score === 3 ? 'Good' : 'Strong'
  const color =
    score === 0
      ? 'var(--danger)'
      : score <= 2
        ? 'var(--warning)'
        : score === 3
          ? 'var(--lost)'
          : 'var(--found)'

  return {
    rules,
    score,
    isValid: score === rules.length,
    label,
    color,
  }
}

export function validateSignupPassword(password: string): string | undefined {
  if (!password) return 'Enter a password.'
  if (!evaluatePasswordStrength(password).isValid) {
    return 'Meet all password security requirements.'
  }
  return undefined
}

export function validateConfirmPassword(
  password: string,
  confirmPassword: string,
): string | undefined {
  if (!confirmPassword) return 'Confirm your password.'
  if (password !== confirmPassword) return 'Passwords do not match.'
  return undefined
}
