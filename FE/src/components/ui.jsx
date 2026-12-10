import {
  useEffect,
  useRef,
  Children,
  cloneElement,
  isValidElement,
  useId,
  forwardRef,
} from 'react'
import { AlertCircle, CheckCircle2, Inbox, LoaderCircle, Search, X } from 'lucide-react'

export function Button({ variant = 'secondary', className = '', ...props }) {
  return <button type="button" className={`btn btn-${variant} ${className}`.trim()} {...props} />
}

export const Input = forwardRef(
  function Input({ className = '', ...props }, ref) {
    return <input ref={ref} className={`control ${className}`.trim()} {...props} />
  },
)

export function Select({ className = '', ...props }) {
  return <select className={`control ${className}`.trim()} {...props} />
}

export const Textarea = forwardRef(
  function Textarea({ className = '', ...props }, ref) {
    return <textarea ref={ref} className={`control ${className}`.trim()} {...props} />
  },
)

export function SearchField({
  label,
  ...props
}) {
  return (
    <div className="search-field">
      <Search size={16} aria-hidden="true" />
      <Input type="search" aria-label={label} {...props} />
    </div>
  )
}

function bindFieldControl(children, id, errorId, hasError) {
  return Children.map(children, child => {
    if (!isValidElement(child)) return child

    const props = child.props
    const isControl =
      props.id === id ||
      child.type === Input || child.type === Select || child.type === Textarea ||
      child.type === 'input' || child.type === 'select' || child.type === 'textarea'
    if (isControl) {
      const describedBy = [props['aria-describedby'], hasError ? errorId : undefined].filter(Boolean).join(' ')
      return cloneElement(child, {
        id: props.id || id,
        'aria-invalid': hasError,
        'aria-describedby': describedBy || undefined,
      })
    }

    return props.children
      ? cloneElement(child, undefined, bindFieldControl(props.children, id, errorId, hasError))
      : child
  })
}

// Pass the same id to the control. Use the returned message id for aria-describedby.
export function FormField({
  id,
  label,
  error,
  children,
}) {
  const errorId = id + '-error'
  const control = bindFieldControl(children, id, errorId, Boolean(error))

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {control}
      {error && (
        <small id={errorId} role="alert">
          {error}
        </small>
      )}
    </div>
  )
}

export function Card({ children, className = '' }) {
  return <section className={`card ${className}`.trim()}>{children}</section>
}

export function Badge({
  children,
  tone = 'neutral',
}) {
  return <span className={'badge badge-' + tone}>{children}</span>
}

export function Notice({ children, error = false }) {
  return (
    <div className="notice" role={error ? 'alert' : 'status'}>
      {error ? <AlertCircle aria-hidden="true" /> : <CheckCircle2 aria-hidden="true" />}
      <div className="notice-body">{children}</div>
    </div>
  )
}

export function LoadingState({ children }) {
  return (
    <div className="notice state-loading" role="status" aria-live="polite" aria-atomic="true">
      <LoaderCircle className="spin" aria-hidden="true" />
      <div className="notice-body">{children}</div>
    </div>
  )
}

export function EmptyState({ children }) {
  return (
    <div className="notice state-empty" role="status">
      <Inbox aria-hidden="true" />
      <div className="notice-body">{children}</div>
    </div>
  )
}

export function ErrorState({ children, retry }) {
  return (
    <Notice error>
      <span>{children}</span>
      {retry && <Button onClick={retry}>Retry</Button>}
    </Notice>
  )
}

export function Modal({
  title,
  children,
  close,
}) {
  const ref = useRef(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      className="modal"
      ref={ref}
      aria-labelledby={titleId}
      onClick={event => {
        if (event.target === event.currentTarget) close()
      }}
      onCancel={event => {
        event.preventDefault()
        close()
      }}
    >
      <header>
        <h2 id={titleId}>{title}</h2>
        <Button aria-label={'Close ' + title} onClick={close}>
          <X size={18} />
        </Button>
      </header>
      {children}
    </dialog>
  )
}
