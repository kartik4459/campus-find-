import { useId, type KeyboardEvent, type Ref } from 'react'
import { LoaderCircle, Send } from 'lucide-react'
import type { Message } from '../../api/conversations'
import { Button, EmptyState, Textarea } from '../../components/ui'

type GroupPosition = 'single' | 'start' | 'middle' | 'end'

function sameMessageGroup(previous: Message | undefined, current: Message) {
  if (!previous || previous.senderId === 'SYSTEM' || current.senderId === 'SYSTEM') return false
  if (previous.senderId.trim().toLowerCase() !== current.senderId.trim().toLowerCase()) return false
  const previousTime = Date.parse(previous.timestamp)
  const currentTime = Date.parse(current.timestamp)
  return Number.isFinite(previousTime) && Number.isFinite(currentTime) &&
    Math.abs(currentTime - previousTime) <= 5 * 60 * 1000
}

function messageTime(timestamp: string) {
  const date = new Date(timestamp)
  return Number.isNaN(date.getTime()) ? timestamp : date.toLocaleString()
}

export function MessageBubble({
  message,
  mine,
  showSender = true,
  groupPosition = 'single',
}: {
  message: Message
  mine: boolean
  showSender?: boolean
  groupPosition?: GroupPosition
}) {
  const system = message.senderId === 'SYSTEM'
  const className = [
    'bubble',
    'message-bubble',
    mine ? 'mine' : '',
    system ? 'bubble-system' : '',
    `group-${groupPosition}`,
  ].filter(Boolean).join(' ')

  return (
    <article className={className}>
      {!system && showSender && <strong>{mine ? 'You' : message.senderName || message.senderId}</strong>}
      <p>{message.text}</p>
      <small>
        <time dateTime={message.timestamp}>{messageTime(message.timestamp)}</time>
        {mine && message.read && ' · Read'}
      </small>
    </article>
  )
}

export function MessageList({
  messages,
  currentUserEmail,
  containerRef,
}: {
  messages: Message[]
  currentUserEmail: string
  containerRef?: Ref<HTMLElement>
}) {
  return (
    <section
      ref={containerRef}
      className="messages"
      role="log"
      aria-label="Message history"
      aria-live="polite"
      aria-relevant="additions text"
    >
      {messages.length ? (
        messages.map((message, index) => {
          const previous = messages[index - 1]
          const next = messages[index + 1]
          const groupedWithPrevious = sameMessageGroup(previous, message)
          const groupedWithNext = sameMessageGroup(message, next)
          const groupPosition: GroupPosition = groupedWithPrevious
            ? groupedWithNext ? 'middle' : 'end'
            : groupedWithNext ? 'start' : 'single'
          const mine = message.senderId.trim().toLowerCase() === currentUserEmail.trim().toLowerCase()

          return (
            <MessageBubble
              key={message.id}
              message={message}
              mine={mine}
              showSender={!groupedWithPrevious}
              groupPosition={groupPosition}
            />
          )
        })
      ) : (
        <EmptyState>No messages yet. Send the first message to get started.</EmptyState>
      )}
    </section>
  )
}

export function MessageComposer({
  value,
  onChange,
  onSend,
  sending = false,
  disabled = false,
  error,
  placeholder = 'Write a message…',
  textareaRef,
}: {
  value: string
  onChange: (value: string) => void
  onSend: () => void
  sending?: boolean
  disabled?: boolean
  error?: string
  placeholder?: string
  textareaRef?: Ref<HTMLTextAreaElement>
}) {
  const inputId = useId()
  const hasMessage = Boolean(value.trim())

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (
      event.key === 'Enter' &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault()
      if (hasMessage && !sending) onSend()
    }
  }

  return (
    <form
      className="message-composer"
      onSubmit={event => {
        event.preventDefault()
        if (hasMessage && !sending) onSend()
      }}
    >
      <label htmlFor={inputId}>Message</label>
      <div className="message-composer-row">
        <Textarea
          ref={textareaRef}
          id={inputId}
          rows={2}
          value={value}
          onChange={event => onChange(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-describedby={`${inputId}-hint${error ? ` ${inputId}-error` : ''}`}
          disabled={sending || disabled}
        />
        <Button
          variant="primary"
          type="submit"
          disabled={!hasMessage || sending || disabled}
          aria-busy={sending}
        >
          {sending ? <LoaderCircle size={17} className="spin" aria-hidden="true" /> : <Send size={17} aria-hidden="true" />}
          <span>{sending ? 'Sending…' : 'Send'}</span>
        </Button>
      </div>
      <small id={`${inputId}-hint`} className="message-composer-hint">
        Press Enter to send · Shift+Enter for a new line
      </small>
      {sending && <small className="message-send-status" role="status">Sending message…</small>}
      {error && <small id={`${inputId}-error`} className="message-send-error" role="alert">{error}</small>}
    </form>
  )
}
