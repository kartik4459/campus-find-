import { useState } from 'react'

// Password managers can update controls without dispatching input or change.
export function useAuthForm(validate) {
  const [errors, setErrors] = useState({})
  const [password, setPassword] = useState('')

  function read(form) {
    const data = new FormData(form)
    const value = (name) => String(data.get(name) ?? '')
    setPassword(value('password'))
    return { value, current: validate(value) }
  }

  function refresh(event) {
    const { current } = read(event.currentTarget)
    const target = event.target
    const blurred = event.type === 'blur' &&
      (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) ? target.name : ''
    setErrors(previous => Object.fromEntries(Object.entries(current)
      .filter(([name]) => name === blurred || name in previous)))
  }

  function validatedValues(form) {
    const { value, current } = read(form)
    setErrors(current)
    const invalid = Object.keys(current).find(name => current[name])
    if (invalid) {
      const control = form.elements.namedItem(invalid)
      if (control instanceof HTMLElement) control.focus()
      return
    }
    return value
  }

  return { errors, password, refresh, validatedValues }
}
