export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateFullName(raw) {
  const name = raw.trim()
  if (!name) return 'Enter your full name.'
  if (name.length < 2) return 'Full name must be at least 2 characters long.'
  return undefined
}

export function validateEmail(raw, label = 'campus email address') {
  const email = raw.trim()
  if (!email) return `Enter your ${label}.`
  if (!EMAIL_RE.test(email)) return 'Enter a valid email address (for example, name@campus.edu).'
  return undefined
}

export function validateLoginPassword(raw) {
  if (!raw) return 'Enter your password.'
  return undefined
}

export function evaluatePasswordStrength(password) {
  const rules = [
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

export function validateSignupPassword(password) {
  if (!password) return 'Enter a password.'
  if (!evaluatePasswordStrength(password).isValid) {
    return 'Meet all password security requirements.'
  }
  return undefined
}

export function validateConfirmPassword(
  password,
  confirmPassword,
) {
  if (!confirmPassword) return 'Confirm your password.'
  if (password !== confirmPassword) return 'Passwords do not match.'
  return undefined
}
