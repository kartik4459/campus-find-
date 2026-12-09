import { useState, type FormEvent } from 'react'

type Errors = Record<string, string | undefined>
type FieldValue = (name: string) => string

// Password managers can update controls without dispatching input or change.
export function useAuthForm(validate: (value: FieldValue) => Errors) {
  const [errors, setErrors] = useState<Errors>({})
  const [password, setPassword] = useState('')

  function read(form: HTMLFormElement) {
    const data = new FormData(form)
    const value = (name: string) => String(data.get(name) ?? '')
    setPassword(value('password'))
    return { value, current: validate(value) }
  }

  function refresh(event: FormEvent<HTMLFormElement>) {
    const { current } = read(event.currentTarget)
    const target = event.target
    const blurred = event.type === 'blur' &&
      (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) ? target.name : ''
    setErrors(previous => Object.fromEntries(Object.entries(current)
      .filter(([name]) => name === blurred || name in previous)))
  }

  function validatedValues(form: HTMLFormElement) {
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
