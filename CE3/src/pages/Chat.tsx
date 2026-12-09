import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ShieldCheck } from 'lucide-react'
import { listAccounts, type Account } from '../api/accounts'
import { api } from '../api/core'
import {
  chatPath,
  closeRecovery,
  inbox,
  linkedClaim,
  postSystemMessage,
  sendMessage,
  type Conversation,
} from '../api/conversations'
import { approved, type Claim } from '../api/workflows'
import { routes } from '../app/routes'
import type { Student } from '../app/session'
import { useAuth } from '../app/AuthContext'
import { PageLayout } from '../layouts/AppLayout'
import { ConversationAvatar, ConversationSidebar, NoConversationSelected } from '../features/chat/ChatComponents'
import { MessageComposer, MessageList } from '../features/chat/MessageComponents'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  Modal,
  Select,
  Textarea,
} from '../components/ui'

const MEETING_LOCATIONS = [
  'Student Help Desk (Main Block)',
  'Library Reception Counter',
  'Campus Security Main Office',
  'Cafeteria Information Desk',
  'Department Office',
  'Other',
]

function displayNameFor(email: string | undefined, accounts: Account[]) {
  if (!email) return 'Unknown student'
  const found = accounts.find(a => a.useremail?.trim().toLowerCase() === email.trim().toLowerCase())
  return found?.username || email.split('@')[0]
}

export function ChatPage() {
  const { user: authenticatedUser } = useAuth()
  const user = authenticatedUser!
  const [params] = useSearchParams()
  const id = params.get('chatId')
  const [data, setData] = useState<Awaited<ReturnType<typeof inbox>>>()
  const [accounts, setAccounts] = useState<Account[]>([])
  const [search, setSearch] = useState('')
  const [error, fail] = useState('')
  const [revision, reload] = useState(0)

  useEffect(() => {
    const c = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    async function refresh() {
      try {
        const [result, accountRes] = await Promise.all([
          inbox(user.useremail, c.signal),
          listAccounts(c.signal).catch(() => ({ users: [] as Account[] })),
        ])
        if (!c.signal.aborted) {
          setData(result)
          if (accountRes.users.length) setAccounts(accountRes.users)
          fail('')
        }
      } catch {
        if (!c.signal.aborted) fail('Could not refresh conversations.')
      }
      if (!c.signal.aborted) timer = setTimeout(refresh, 4000)
    }
    refresh()
    return () => {
      c.abort()
      clearTimeout(timer)
    }
  }, [user.useremail, revision])

  const chat = data?.chats.find(c => c.chatId === id)
  const unread = (c: Conversation) =>
    c.messages?.filter(
      m => m.senderId !== 'SYSTEM' && m.senderId?.trim().toLowerCase() !== user.useremail && !m.read,
    ).length || 0
  const unreadCount = chat ? unread(chat) : 0

  useEffect(() => {
    if (!id || !unreadCount) return
    const c = new AbortController()
    api(chatPath(id) + '/read', 'POST', { userEmail: user.useremail }, c.signal)
      .then(() => {
        if (!c.signal.aborted) {
          reload(n => n + 1)
          window.dispatchEvent(new Event('campus-notifications'))
        }
      })
      .catch(() => {
        if (!c.signal.aborted) fail('Could not mark messages read.')
      })
    return () => c.abort()
  }, [id, user.useremail, unreadCount])

  const filteredChats = data?.chats.filter(c => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    const claim = linkedClaim(c, data.claims)
    const otherEmail = c.lostUserEmail?.toLowerCase() === user.useremail ? c.finderEmail : c.lostUserEmail
    const otherName = displayNameFor(otherEmail, accounts)
    return [c.lostItemName, c.foundItemName, claim?.itemName, c.lostItemId, otherEmail, otherName, c.status]
      .join(' ')
      .toLowerCase()
      .includes(q)
  })

  return (
    <PageLayout
      title="Secure Match Chat"
      subtitle="Private, verification-gated recovery coordination between owner and finder."
    >
      {error && <ErrorState retry={() => reload(n => n + 1)}>{error}</ErrorState>}
      {!data ? (
        !error && <LoadingState>Loading conversations…</LoadingState>
      ) : (
        <div className={`chat-layout ${id ? 'has-active-thread' : ''}`}>
          <ConversationSidebar
            conversations={filteredChats || []}
            claims={data.claims}
            accounts={accounts}
            currentEmail={user.useremail}
            activeId={id}
            search={search}
            onSearchChange={setSearch}
            allCount={data.chats.length}
            unreadCount={unread}
          />

          <div className="chat-thread-pane">
            {id && (
              <div className="mobile-thread-back">
                <Link className="action" to={routes.chat}>
                  <ArrowLeft size={16} aria-hidden="true" /> All conversations
                </Link>
              </div>
            )}
            {chat ? (
              <Thread
                key={chat.chatId}
                chat={chat}
                claim={linkedClaim(chat, data.claims)}
                accounts={accounts}
                user={user}
                refresh={() => reload(n => n + 1)}
              />
            ) : id ? (
              <Card>
                <EmptyState>
                  Conversation unavailable for this account.
                </EmptyState>
              </Card>
            ) : <NoConversationSelected />}
          </div>
        </div>
      )}
    </PageLayout>
  )
}

function Thread({
  chat,
  claim,
  accounts,
  user,
  refresh,
}: {
  chat: Conversation
  claim?: Claim
  accounts: Account[]
  user: Student
  refresh: () => void
}) {
  const [draft, write] = useState('')
  const [error, fail] = useState('')
  const [sendError, setSendError] = useState('')
  const [sendingMessage, setSendingMessage] = useState(false)
  const [busy, setBusy] = useState(false)
  const [schedule, plan] = useState(false)
  const [locationChoice, setLocationChoice] = useState(MEETING_LOCATIONS[0])
  const [customLocation, setCustomLocation] = useState('')
  const [code, enter] = useState('')
  const [reviewAction, setReviewAction] = useState<'Request details' | 'Reject' | null>(null)
  const [reviewNote, setReviewNote] = useState('')
  const [updatedProof, setUpdatedProof] = useState('')
  const [confirmReceiptOpen, setConfirmReceiptOpen] = useState(false)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const messagesRef = useRef<HTMLElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const sendingMessageRef = useRef(false)
  const syncedClaimRef = useRef(false)

  const owner = chat.lostUserEmail?.trim().toLowerCase() === user.useremail
  const closed = Boolean(chat.readOnly) || chat.status === 'Recovered' || claim?.status === 'Recovered'
  const rejected = claim?.status === 'Rejected' || chat.status === 'Rejected'
  const verified =
    !closed && !rejected && (approved.includes(claim?.status || '') || approved.includes(chat.status))
  const messagingAllowed = chat.readOnly === false
  const ownershipStatus = claim?.status || (rejected ? 'Rejected' : chat.status || 'Unavailable')
  const ownershipApproved = approved.includes(ownershipStatus)
  const ownershipStatusTone = rejected ? 'danger' : ownershipApproved ? 'found' : 'warning'
  const communicationUnavailableMessage = closed
    ? 'Recovery is complete. This conversation is read-only.'
    : rejected
      ? 'This claim was rejected. CampusFind has not authorized messaging for this conversation.'
      : claim?.status === 'Pending Founder Approval' || chat.status === 'Verification Pending'
        ? 'Ownership review is pending. Messaging is unavailable until the server confirms access.'
        : chat.readOnly
          ? 'The backend marked this conversation as read-only.'
          : 'CampusFind has not provided permission to send messages in this conversation yet.'
  const meeting = chat.recoveryDetails
  const handoff = meeting?.handoffCode || chat.handoffCode
  const path = chatPath(chat.chatId)

  const counterpartEmail = owner ? chat.finderEmail : chat.lostUserEmail
  const counterpartName = displayNameFor(counterpartEmail, accounts)
  const itemTitle = chat.lostItemName || chat.foundItemName || claim?.itemName || chat.lostItemId

  // Keep chat status synced if the linked claim was approved from Dashboard
  useEffect(() => {
    if (
      !syncedClaimRef.current &&
      claim &&
      approved.includes(claim.status) &&
      !approved.includes(chat.status) &&
      chat.status !== 'Recovered'
    ) {
      syncedClaimRef.current = true
      api(path + '/status', 'PATCH', { status: 'Verified' })
        .then(() => refresh())
        .catch(() => {
          syncedClaimRef.current = false
        })
    }
  }, [claim, chat.status, path, refresh])

  // Auto-scroll message history on new messages or thread change
  useEffect(() => {
    const el = messagesRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [chat.chatId, chat.messages?.length])

  // Live countdown ticker for scheduled handovers
  const targetTimeMs =
    meeting?.date && meeting?.time ? new Date(`${meeting.date}T${meeting.time}`).getTime() : Number.NaN
  const hasScheduleTime = !Number.isNaN(targetTimeMs)
  useEffect(() => {
    if (!hasScheduleTime || closed) return
    const timer = setInterval(() => setNowMs(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [hasScheduleTime, closed])

  const countdownRemaining = hasScheduleTime ? targetTimeMs - nowMs : 0
  const formattedCountdown = (() => {
    if (countdownRemaining <= 0) return ''
    const hours = Math.floor(countdownRemaining / (1000 * 60 * 60))
    const mins = Math.floor((countdownRemaining % (1000 * 60 * 60)) / (1000 * 60))
    const secs = Math.floor((countdownRemaining % (1000 * 60)) / 1000)
    return `${String(hours).padStart(2, '0')} : ${String(mins).padStart(2, '0')} : ${String(secs).padStart(2, '0')}`
  })()

  async function run(work: () => Promise<void>): Promise<boolean> {
    if (busy) return false
    setBusy(true)
    fail('')
    try {
      await work()
      window.dispatchEvent(new Event('campus-notifications'))
      return true
    } catch (err) {
      fail(err instanceof Error ? err.message : 'Operation failed.')
      return false
    } finally {
      setBusy(false)
      refresh()
    }
  }

  async function notify(message: string, type: string) {
    await api('notifications', 'POST', {
      recipientEmail: counterpartEmail,
      senderEmail: user.useremail,
      senderName: user.username,
      chatId: chat.chatId,
      itemId: chat.lostItemId,
      itemName: itemTitle,
      type,
      message,
    })
  }

  async function finish() {
    setConfirmReceiptOpen(false)
    await closeRecovery(chat, user.username)
    await notify('Item returned and recovery confirmed for ' + itemTitle + '.', 'item_recovered')
  }

  async function handleFinderDecision(action: 'Approve' | 'Request details' | 'Reject', feedback = '') {
    if (!claim) return
    const status =
      action === 'Approve' ? 'Verified' : action === 'Reject' ? 'Rejected' : 'More Info Requested'
    const claimStatus =
      action === 'Approve'
        ? 'Approved & Meeting Scheduled'
        : action === 'Reject'
          ? 'Rejected'
          : 'More Info Requested'
    await api('claims/' + encodeURIComponent(claim.claimId), 'PATCH', {
      status: claimStatus,
      extraData: action === 'Reject' ? { rejectionReason: feedback } : { founderFeedback: feedback },
    })
    await api(path + '/status', 'PATCH', { status })
    await postSystemMessage(
      chat.chatId,
      action === 'Approve'
        ? `Ownership verified by ${user.username}. Messaging is now unlocked.`
        : action === 'Reject'
          ? `Claim rejected by ${user.username}: "${feedback}"`
          : `${user.username} requested additional details: "${feedback}"`,
    )
    await notify(
      feedback || `Your ownership claim for ${itemTitle} was approved.`,
      action === 'Approve'
        ? 'claim_approved'
        : action === 'Reject'
          ? 'claim_rejected'
          : 'more_info_requested',
    )
    setReviewAction(null)
    setReviewNote('')
  }

  async function sendCurrentDraft() {
    const text = draft.trim()
    if (!text || busy || sendingMessageRef.current) return
    sendingMessageRef.current = true
    setSendingMessage(true)
    setSendError('')
    try {
      const sent = await run(async () => {
        await sendMessage(chat, user, text)
        write('')
        await notify(user.username + ' sent you a message about ' + itemTitle + '.', 'chat_message')
      })
      if (!sent) setSendError('The send action didn’t finish. If the message does not appear, try again.')
    } finally {
      sendingMessageRef.current = false
      setSendingMessage(false)
    }
  }

  const todayStr = new Date().toISOString().split('T')[0]

  return (
    <Card>
      <header>
        <div className="thread-title-with-avatar">
          <ConversationAvatar name={counterpartName} />
          <div>
            <h2>{itemTitle}</h2>
            <small className="chat-meta">
              {owner ? 'Finder' : 'Lost-item owner'}: <strong>{counterpartName}</strong> ({counterpartEmail})
              {chat.matchScore ? ` · ${chat.matchScore}% match` : ''}
            </small>
          </div>
        </div>
        <Badge tone={closed || verified ? 'found' : rejected ? 'danger' : 'warning'}>
          {closed ? 'Recovered' : rejected ? 'Rejected' : verified ? 'Verified' : 'Verification pending'}
        </Badge>
      </header>

      <div className="chat-privacy-note">
        <ShieldCheck size={16} aria-hidden="true" />
        <span>
          Privacy safeguard: Personal phone and email details stay protected until you choose to coordinate a public campus handover.
        </span>
      </div>

      <section className="match-context-card" aria-label="Related match and verification status">
        <div className="match-context-heading">
          <h3>Related match</h3>
          <Badge tone={rejected ? 'danger' : verified ? 'found' : 'warning'}>
            Match: {chat.status || 'Status unavailable'}
          </Badge>
        </div>
        <div className="matched-item-pair">
          <div className="matched-item">
            <small>Lost item</small>
            <strong>{chat.lostItemName || `Report ${chat.lostItemId}`}</strong>
            <span>{chat.lostZone || 'Location unavailable'}</span>
            <small>ID: {chat.lostItemId}</small>
          </div>
          <div className="matched-item">
            <small>Found item</small>
            <strong>{chat.foundItemName || `Report ${chat.foundItemId}`}</strong>
            <span>{chat.foundZone || 'Location unavailable'}</span>
            <small>ID: {chat.foundItemId}</small>
          </div>
        </div>
        <div className="ownership-status-row">
          <span>Ownership verification</span>
          <Badge tone={ownershipStatusTone}>{ownershipStatus}</Badge>
        </div>
        {(claim?.status === 'Pending Founder Approval' || chat.status === 'Verification Pending') && (
          <p className="verification-status-note">The finder is reviewing the submitted ownership details.</p>
        )}
        {claim?.status === 'More Info Requested' && (
          <p className="verification-status-note">The finder requested more ownership details.</p>
        )}
        {rejected && claim?.rejectionReason && (
          <p className="verification-status-note">Reason: {claim.rejectionReason}</p>
        )}
        {ownershipApproved && (
          <p className="verification-status-note">Ownership verification has been approved.</p>
        )}
        <div className="match-context-footer">
          {chat.matchScore !== undefined && <small>Match score: {chat.matchScore}%</small>}
          <Link to={routes.matches + '?id=' + encodeURIComponent(chat.lostItemId)}>View match details</Link>
        </div>
      </section>

      {error && <ErrorState>{error}</ErrorState>}

      {!messagingAllowed && (
        <div className="chat-communication-state" role="status">
          <ShieldCheck size={19} aria-hidden="true" />
          <div>
            <strong>{chat.readOnly ? 'Messaging unavailable' : 'Messaging access not confirmed'}</strong>
            <p>{communicationUnavailableMessage}</p>
          </div>
        </div>
      )}

      {!closed && !rejected && !verified && !owner && claim && (
        <section className="review-panel" aria-label="Ownership review">
          <strong>Submitted ownership evidence</strong>
          <p>{claim.providedProof || 'No identifying details provided.'}</p>
          <div className="report-actions">
            <Button
              variant="found"
              disabled={busy}
              onClick={() => run(() => handleFinderDecision('Approve'))}
            >
              Approve ownership
            </Button>
            <Button
              disabled={busy}
              onClick={() => {
                setReviewNote('')
                setReviewAction('Request details')
              }}
            >
              Request details
            </Button>
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => {
                setReviewNote('')
                setReviewAction('Reject')
              }}
            >
              Reject claim
            </Button>
          </div>
        </section>
      )}

      {!closed && !rejected && !verified && owner && claim?.status === 'More Info Requested' && (
        <section className="review-panel" aria-label="Additional details requested">
          <strong>Finder requested more details</strong>
          <p>{claim.founderFeedback || 'Please share extra identifying details.'}</p>
          <form
            className="report-stack"
            onSubmit={e => {
              e.preventDefault()
              const proof = updatedProof.trim()
              if (!proof) return
              run(async () => {
                await api('claims/' + encodeURIComponent(claim.claimId), 'PATCH', {
                  status: 'Pending Founder Approval',
                  extraData: { providedProof: proof },
                })
                await api(path + '/status', 'PATCH', { status: 'Verification Pending' })
                await postSystemMessage(chat.chatId, `${user.username} submitted updated ownership details.`)
                await notify(`${user.username} updated ownership details for ${itemTitle}.`, 'claim_request')
                setUpdatedProof('')
              })
            }}
          >
            <label>
              Updated identifying details
              <Textarea
                required
                minLength={3}
                value={updatedProof}
                onChange={e => setUpdatedProof(e.target.value)}
                placeholder="Describe unique marks, contents, or serial details..."
              />
            </label>
            <Button variant="primary" type="submit" disabled={busy || !updatedProof.trim()}>
              {busy ? 'Submitting…' : 'Submit updated proof'}
            </Button>
          </form>
        </section>
      )}

      <MessageList
        containerRef={messagesRef}
        messages={chat.messages || []}
        currentUserEmail={user.useremail}
      />

      {messagingAllowed && (
        <>
          <div className="report-actions">
            {[
              ['Suggest meeting spot', 'Where on campus would you like to meet for the handover?'],
              ['Suggest pickup time', 'What time works best for you to meet today or tomorrow?'],
              ['I’m on my way.', 'I’m on my way to the meeting spot now.'],
            ].map(([label, text]) => (
              <Button
                key={label}
                className="quick-chip-btn"
                onClick={() => {
                  write(text)
                  inputRef.current?.focus()
                }}
              >
                {label}
              </Button>
            ))}
          </div>

          <MessageComposer
            value={draft}
            onChange={value => {
              write(value)
              setSendError('')
            }}
            onSend={() => void sendCurrentDraft()}
            sending={sendingMessage}
            disabled={busy && !sendingMessage}
            error={sendError}
            textareaRef={inputRef}
            placeholder="Coordinate a safe public campus handover..."
          />
        </>
      )}

      {verified ? (
        <div className="handover-summary">
            <div className="row-title-line">
              <h3>Item handover</h3>
              {hasScheduleTime && countdownRemaining > 0 && (
                <Badge tone="lost">Recovery in {formattedCountdown}</Badge>
              )}
              {hasScheduleTime && countdownRemaining <= 0 && (
                <Badge tone="warning">Scheduled time passed — confirm handover</Badge>
              )}
            </div>
            {meeting?.location && (
              <p>
                <strong>Scheduled:</strong>{' '}
                {[meeting.location, meeting.date, meeting.time, meeting.notes].filter(Boolean).join(' · ')}
              </p>
            )}

            <div className="report-actions">
              <Button onClick={() => plan(!schedule)}>
                {schedule ? 'Cancel' : meeting?.location ? 'Update handover' : 'Arrange handover'}
              </Button>
            </div>

            {schedule && (
              <form
                className="report-stack"
                onSubmit={e => {
                  e.preventDefault()
                  const formData = new FormData(e.currentTarget)
                  const resolvedLocation =
                    locationChoice === 'Other' ? customLocation.trim() : locationChoice
                  if (!resolvedLocation) {
                    fail('Enter a meeting location.')
                    return
                  }
                  const details = {
                    ...meeting,
                    location: resolvedLocation,
                    date: String(formData.get('date') || ''),
                    time: String(formData.get('time') || ''),
                    notes: String(formData.get('notes') || '').trim(),
                  }
                  run(async () => {
                    await api(path + '/status', 'PATCH', {
                      status: 'Recovery Arranged',
                      recoveryDetails: details,
                    })
                    await postSystemMessage(
                      chat.chatId,
                      `Handover arranged at ${resolvedLocation} on ${details.date} at ${details.time}${details.notes ? ' (' + details.notes + ')' : ''}.`,
                    )
                    plan(false)
                    await notify(
                      `Handover arranged for ${itemTitle} at ${resolvedLocation} on ${details.date} ${details.time}.`,
                      'recovery_arranged',
                    )
                  })
                }}
              >
                <label>
                  Meeting location
                  <Select value={locationChoice} onChange={e => setLocationChoice(e.target.value)}>
                    {MEETING_LOCATIONS.map(loc => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </Select>
                </label>
                {locationChoice === 'Other' && (
                  <label>
                    Custom location
                    <Input
                      required
                      value={customLocation}
                      onChange={e => setCustomLocation(e.target.value)}
                      placeholder="e.g. Main Gate, Block B"
                    />
                  </label>
                )}
                <div className="account-grid">
                  <label>
                    Date
                    <Input name="date" type="date" defaultValue={meeting?.date || todayStr} required />
                  </label>
                  <label>
                    Time
                    <Input name="time" type="time" defaultValue={meeting?.time || '16:30'} required />
                  </label>
                </div>
                <label>
                  Notes
                  <Input
                    name="notes"
                    defaultValue={meeting?.notes || ''}
                    placeholder="Optional meeting instructions"
                  />
                </label>
                <Button variant="primary" type="submit" disabled={busy}>
                  {busy ? 'Saving…' : 'Save handover'}
                </Button>
              </form>
            )}

            {owner ? (
              <div className="report-actions">
                {handoff ? (
                  <strong>Handoff code: {handoff}</strong>
                ) : (
                  <Button
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        const value = String(
                          100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000),
                        )
                        await api(path + '/status', 'PATCH', {
                          status: chat.status,
                          recoveryDetails: { ...meeting, handoffCode: value },
                        })
                        await postSystemMessage(
                          chat.chatId,
                          'Owner generated a secure handoff code. Share it in person only after receiving the item.',
                        )
                      })
                    }
                  >
                    Generate handoff code
                  </Button>
                )}
                <Button variant="found" disabled={busy} onClick={() => setConfirmReceiptOpen(true)}>
                  Confirm receipt
                </Button>
                {meeting?.date && (
                  <Button
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        await api(path + '/status', 'PATCH', {
                          status: 'Verified',
                          recoveryDetails: { ...meeting, date: '', time: '' },
                        })
                        await postSystemMessage(
                          chat.chatId,
                          'Owner indicated the item has not yet been received. Coordination continues.',
                        )
                        await notify('Item has not yet been received.', 'recovery_update')
                      })
                    }
                  >
                    Not received yet
                  </Button>
                )}
              </div>
            ) : (
              <form
                className="report-actions"
                onSubmit={e => {
                  e.preventDefault()
                  if (!handoff || code.trim() !== String(handoff)) {
                    fail('Check the 6-digit handoff code with the owner.')
                    return
                  }
                  void run(finish)
                }}
              >
                <label>
                  Owner’s handoff code
                  <Input
                    value={code}
                    onChange={e => enter(e.target.value)}
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    placeholder="6-digit code"
                    required
                  />
                </label>
                <Button variant="found" disabled={busy} type="submit">
                  Verify return
                </Button>
              </form>
            )}
        </div>
      ) : (
        <EmptyState>
          {closed
            ? 'Recovery is complete. Handover actions are closed.'
            : rejected
              ? `Claim rejected${claim?.rejectionReason ? ': ' + claim.rejectionReason : '.'} Handover actions are unavailable.`
              : owner
                ? 'Handover actions will appear after the ownership review is approved.'
                : 'Review the ownership details before arranging a handover.'}
        </EmptyState>
      )}

      {reviewAction && (
        <Modal
          title={reviewAction}
          close={() => {
            if (!busy) setReviewAction(null)
          }}
        >
          <form
            className="report-stack"
            onSubmit={e => {
              e.preventDefault()
              const trimmed = reviewNote.trim()
              if (!trimmed) return
              void run(() => handleFinderDecision(reviewAction, trimmed))
            }}
          >
            <label>
              {reviewAction === 'Reject' ? 'Reason for rejection' : 'Message for the claimant'}
              <Textarea
                required
                minLength={3}
                value={reviewNote}
                onChange={e => setReviewNote(e.target.value)}
                placeholder={
                  reviewAction === 'Reject'
                    ? 'Explain why the submitted details do not match...'
                    : 'Ask for specific details or marks inside the item...'
                }
              />
            </label>
            <div className="report-actions">
              <Button
                variant={reviewAction === 'Reject' ? 'danger' : 'primary'}
                type="submit"
                disabled={busy || !reviewNote.trim()}
              >
                {busy ? 'Submitting…' : 'Send'}
              </Button>
              <Button disabled={busy} onClick={() => setReviewAction(null)}>
                Cancel
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {confirmReceiptOpen && (
        <Modal title="Confirm item receipt?" close={() => !busy && setConfirmReceiptOpen(false)}>
          <div className="report-stack">
            <p>
              Confirming receipt marks <strong>{itemTitle}</strong> as Recovered and locks this chat as
              read-only.
            </p>
            <div className="report-actions">
              <Button variant="found" disabled={busy} onClick={() => void run(finish)}>
                {busy ? 'Confirming…' : 'Confirm receipt'}
              </Button>
              <Button disabled={busy} onClick={() => setConfirmReceiptOpen(false)}>
                Cancel
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </Card>
  )
}
