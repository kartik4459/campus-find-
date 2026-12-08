import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/core'
import { approved, workflows, type Claim } from '../../api/workflows'
import { routes } from '../../app/routes'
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
} from '../../components/ui'

interface Message {
  id: string
  message: string
  recipientEmail: string
  read: boolean
  itemId?: string
  chatId?: string
  type?: string
  matchingFoundId?: string
  date?: string
  timestamp?: string
}

type NotifTab = 'all' | 'unread' | 'action' | 'messages' | 'activity'

function claimTone(status: string): 'found' | 'danger' | 'warning' | 'neutral' {
  if (approved.includes(status) || status === 'Recovered') return 'found'
  if (status === 'Rejected') return 'danger'
  if (status.startsWith('Pending') || status === 'More Info Requested') return 'warning'
  return 'neutral'
}

export function DashboardInbox({
  email,
  section = 'all',
}: {
  email: string
  section?: 'all' | 'notifications' | 'claims'
}) {
  const [inbox, setInbox] = useState<{ claims: Claim[]; messages: Message[] }>()
  const [selected, select] = useState<Claim | null>(null)
  const [revision, refresh] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [decision, decide] = useState('Approve')
  const [notifTab, setNotifTab] = useState<NotifTab>('all')

  const showNotifs = section !== 'claims'
  const showClaims = section !== 'notifications'

  useEffect(() => {
    const refreshActivity = () => refresh(n => n + 1)
    window.addEventListener('campus-notifications', refreshActivity)
    return () => window.removeEventListener('campus-notifications', refreshActivity)
  }, [])

  useEffect(() => {
    const c = new AbortController()
    Promise.all([
      showClaims ? workflows(email, c.signal) : undefined,
      showNotifs ? api<{ notifications: Message[] }>(
        'notifications?email=' + encodeURIComponent(email),
        'GET',
        undefined,
        c.signal,
      ) : undefined,
    ])
      .then(([flow, result]) => {
        if (!c.signal.aborted) {
          setInbox({
            claims: flow?.claims ?? [],
            messages: (result?.notifications ?? [])
              .filter(n => n.recipientEmail?.trim().toLowerCase() === email.trim().toLowerCase())
              .sort((a, b) => {
                const ta = new Date(a.timestamp || a.date || 0).getTime() || 0
                const tb = new Date(b.timestamp || b.date || 0).getTime() || 0
                return tb - ta
              }),
          })
        }
      })
      .catch(() => {
        if (!c.signal.aborted) setError('Could not load account activity.')
      })
    return () => c.abort()
  }, [email, revision, showClaims, showNotifs])

  async function run(work: () => Promise<unknown>) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await work()
      select(null)
      window.dispatchEvent(new Event('campus-notifications'))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed.')
    } finally {
      setBusy(false)
    }
  }

  async function review(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!selected) return
    const claim = selected
    const fields = new FormData(e.currentTarget)
    const text = String(fields.get('details') || '').trim()
    const submitted = claim.claimedByEmail.toLowerCase() === email
    const status = submitted
      ? 'Pending Founder Approval'
      : decision === 'Reject'
        ? 'Rejected'
        : decision === 'Request information'
          ? 'More Info Requested'
          : 'Approved & Meeting Scheduled'
    const extraData = submitted
      ? { providedProof: text }
      : decision === 'Reject'
        ? { rejectionReason: text }
        : decision === 'Request information'
          ? { founderFeedback: text }
          : decision === 'Schedule collection'
            ? { meetingDetails: { location: fields.get('location'), time: fields.get('time'), note: text } }
            : {}
    await run(async () => {
      await api('claims/' + encodeURIComponent(claim.claimId), 'PATCH', { status, extraData })
      await api('notifications', 'POST', {
        recipientEmail: submitted ? claim.reporterEmail : claim.claimedByEmail,
        senderEmail: email,
        claimId: claim.claimId,
        itemId: claim.itemId,
        itemName: claim.itemName,
        type: submitted
          ? 'claim_request'
          : decision === 'Reject'
            ? 'claim_rejected'
            : decision === 'Request information'
              ? 'more_info_requested'
              : 'claim_approved',
        message: [claim.itemName, status, submitted ? '' : text].filter(Boolean).join(' · '),
      })
    })
  }

  const feedback = error && (
    <ErrorState
      retry={() => {
        setError('')
        refresh(n => n + 1)
      }}
    >
      {error}
    </ErrorState>
  )

  const filteredMessages =
    inbox?.messages.filter(n => {
      const isUnread = n.read !== true
      const isMsg = n.type === 'chat_message' || n.type === 'chat_start' || Boolean(n.chatId)
      const isAction =
        n.type === 'claim_request' ||
        n.type === 'more_info_requested' ||
        n.type === 'owner_notification'
      const isActivity =
        n.type === 'claim_approved' ||
        n.type === 'claim_rejected' ||
        n.type === 'item_recovered' ||
        n.type === 'recovery_arranged'
      if (notifTab === 'unread') return isUnread
      if (notifTab === 'messages') return isMsg
      if (notifTab === 'action') return isAction
      if (notifTab === 'activity') return isActivity
      return true
    }) || []


  return (
    <>
      {!selected && feedback}
      {!inbox ? (
        !error && <LoadingState>Loading account activity…</LoadingState>
      ) : (
        <>
          {showNotifs && (
            <section id="notifications-section">
              <Card>
                <header>
                  <h2>Notification center</h2>
                  <div className="report-actions">
                    <Badge>{inbox.messages.filter(m => !m.read).length} unread</Badge>
                    {!!inbox.messages.length && (
                      <Button
                        variant="danger"
                        disabled={busy}
                        onClick={() => {
                          if (confirm('Clear your notifications?'))
                            run(() => api('notifications?email=' + encodeURIComponent(email), 'DELETE'))
                        }}
                      >
                        Clear all
                      </Button>
                    )}
                  </div>
                </header>

                <div className="report-actions" role="tablist" aria-label="Filter notifications">
                  {(
                    [
                      ['all', 'All'],
                      ['unread', 'Unread'],
                      ['action', 'Action needed'],
                      ['messages', 'Messages'],
                      ['activity', 'Activity'],
                    ] as const
                  ).map(([key, label]) => (
                    <Button
                      key={key}
                      role="tab"
                      aria-selected={notifTab === key}
                      variant={notifTab === key ? 'primary' : 'secondary'}
                      onClick={() => setNotifTab(key)}
                    >
                      {label}
                    </Button>
                  ))}
                </div>

                {filteredMessages.length ? (
                  <div className="notif-list">
                    {filteredMessages.map(n => (
                      <div className={`row ${!n.read ? 'row-unread' : ''}`.trim()} key={n.id}>
                        <div className="row-main">
                          <div className="row-title-line">
                            <Badge tone={n.read ? 'neutral' : 'warning'}>
                              {n.read ? 'Read' : 'Unread'}
                            </Badge>
                            {(n.date || n.timestamp) && (
                              <small>{n.date || new Date(n.timestamp!).toLocaleString()}</small>
                            )}
                          </div>
                          <p className="notif-text">{n.message}</p>
                        </div>
                        <div className="report-actions">
                          {n.chatId && (
                            <Link
                              className="action action-primary"
                              to={routes.chat + '?chatId=' + encodeURIComponent(n.chatId)}
                            >
                              Open chat
                            </Link>
                          )}
                          {n.itemId && (
                            <Link
                              className="action"
                              to={routes.matches + '?id=' + encodeURIComponent(n.itemId)}
                            >
                              View matches
                            </Link>
                          )}
                          {!n.read && (
                            <Button
                              disabled={busy}
                              onClick={() =>
                                run(() => api('notifications/' + encodeURIComponent(n.id) + '/read', 'PATCH'))
                              }
                            >
                              Mark read
                            </Button>
                          )}
                          <Button
                            disabled={busy}
                            onClick={() =>
                              run(() => api('notifications/' + encodeURIComponent(n.id), 'DELETE'))
                            }
                          >
                            Dismiss
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState>
                    {inbox.messages.length ? 'No notifications in this category.' : 'No notifications.'}
                  </EmptyState>
                )}
              </Card>
            </section>
          )}

          {showClaims &&
            ['Received claims', 'Submitted claims'].map((title, i) => {
              const list = inbox.claims.filter(
                c => (i ? c.claimedByEmail : c.reporterEmail)?.toLowerCase() === email,
              )
              return (
                <Card key={title}>
                  <header>
                    <h2>{title}</h2>
                    <Badge>{list.length}</Badge>
                  </header>
                  {list.length ? (
                    list.map(c => (
                      <div className="row" key={c.claimId}>
                        <div className="row-main">
                          <strong>{c.itemName || c.itemId}</strong>
                          <small>
                            {i ? `Finder: ${c.reporterEmail}` : `Claimant: ${c.claimedByEmail}`}
                          </small>
                        </div>
                        <Badge tone={claimTone(c.status)}>{c.status}</Badge>
                        <Button
                          onClick={() => {
                            decide('Approve')
                            select(c)
                          }}
                        >
                          View claim
                        </Button>
                      </div>
                    ))
                  ) : (
                    <EmptyState>No {title.toLowerCase()}.</EmptyState>
                  )}
                </Card>
              )
            })}
        </>
      )}

      {selected && (
        <Modal
          title="Ownership claim"
          close={() => {
            if (!busy) select(null)
          }}
        >
          <div className="report-stack">
            <div className="row-title-line">
              <strong>{selected.itemName || selected.itemId}</strong>
              <Badge tone={claimTone(selected.status)}>{selected.status}</Badge>
            </div>
            <div className="review-panel">
              <strong>Submitted proof</strong>
              <p>{selected.providedProof || 'No details provided.'}</p>
            </div>
            {(selected.founderFeedback || selected.rejectionReason) && (
              <p>{selected.founderFeedback || selected.rejectionReason}</p>
            )}
            {selected.meetingDetails && (
              <p>
                <strong>Meeting:</strong> {Object.values(selected.meetingDetails).join(' · ')}
              </p>
            )}
            {feedback}
            {approved.includes(selected.status) && (
              <Link
                className="action action-primary"
                to={
                  selected.chatId
                    ? routes.chat + '?chatId=' + encodeURIComponent(selected.chatId)
                    : routes.matches + '?id=' + encodeURIComponent(selected.lostItemId || selected.itemId)
                }
              >
                Open approved match
              </Link>
            )}
            {((selected.reporterEmail?.toLowerCase() === email &&
              ![...approved, 'Recovered', 'Rejected'].includes(selected.status)) ||
              (selected.claimedByEmail?.toLowerCase() === email &&
                selected.status === 'More Info Requested')) && (
              <form className="report-stack" onSubmit={review}>
                {selected.reporterEmail.toLowerCase() === email && (
                  <Select
                    aria-label="Claim decision"
                    value={decision}
                    onChange={e => decide(e.target.value)}
                  >
                    {['Approve', 'Schedule collection', 'Request information', 'Reject'].map(v => (
                      <option key={v}>{v}</option>
                    ))}
                  </Select>
                )}
                {decision === 'Schedule collection' && (
                  <>
                    <label>
                      Meeting location
                      <Input required name="location" />
                    </label>
                    <label>
                      Meeting time
                      <Input required name="time" type="datetime-local" />
                    </label>
                  </>
                )}
                <label>
                  {selected.claimedByEmail.toLowerCase() === email
                    ? 'Updated identifying details'
                    : 'Message'}
                  <textarea
                    name="details"
                    className="control"
                    required={
                      selected.claimedByEmail.toLowerCase() === email ||
                      ['Request information', 'Reject'].includes(decision)
                    }
                  />
                </label>
                <Button type="submit" variant="primary" disabled={busy}>
                  Save decision
                </Button>
              </form>
            )}
          </div>
        </Modal>
      )}
    </>
  )
}
