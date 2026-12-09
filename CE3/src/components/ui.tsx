import {
  useEffect,
  useRef,
  Children,
  cloneElement,
  isValidElement,
  useId,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
  forwardRef,
  type ReactNode,
} from 'react'
import { AlertCircle, CheckCircle2, Inbox, LoaderCircle, Search, X } from 'lucide-react'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'danger' | 'lost' | 'found'
}

export function Button({ variant = 'secondary', className = '', ...props }: ButtonProps) {
  return <button type="button" className={`btn btn-${variant} ${className}`.trim()} {...props} />
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className = '', ...props }, ref) {
    return <input ref={ref} className={`control ${className}`.trim()} {...props} />
  },
)

export function Select({ className = '', ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={`control ${className}`.trim()} {...props} />
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className = '', ...props }, ref) {
    return <textarea ref={ref} className={`control ${className}`.trim()} {...props} />
  },
)

export function SearchField({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <div className="search-field">
      <Search size={16} aria-hidden="true" />
      <Input type="search" aria-label={label} {...props} />
    </div>
  )
}

function bindFieldControl(children: ReactNode, id: string, errorId: string, hasError: boolean): ReactNode {
  return Children.map(children, child => {
    if (!isValidElement(child)) return child

    const props = child.props as { id?: string; children?: ReactNode; 'aria-describedby'?: string }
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
      } as Record<string, unknown>)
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
}: {
  id: string
  label: string
  error?: string
  children: ReactNode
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

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`card ${className}`.trim()}>{children}</section>
}

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: 'lost' | 'found' | 'neutral' | 'warning' | 'danger'
}) {
  return <span className={'badge badge-' + tone}>{children}</span>
}

export function Notice({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return (
    <div className="notice" role={error ? 'alert' : 'status'}>
      {error ? <AlertCircle aria-hidden="true" /> : <CheckCircle2 aria-hidden="true" />}
      <div className="notice-body">{children}</div>
    </div>
  )
}

export function LoadingState({ children }: { children: ReactNode }) {
  return (
    <div className="notice state-loading" role="status" aria-live="polite" aria-atomic="true">
      <LoaderCircle className="spin" aria-hidden="true" />
      <div className="notice-body">{children}</div>
    </div>
  )
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="notice state-empty" role="status">
      <Inbox aria-hidden="true" />
      <div className="notice-body">{children}</div>
    </div>
  )
}

export function ErrorState({ children, retry }: { children: ReactNode; retry?: () => void }) {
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
}: {
  title: string
  children: ReactNode
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current!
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
