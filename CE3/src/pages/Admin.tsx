import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, ClipboardList, Hourglass, Users } from 'lucide-react'
import { deleteAccount, listAccounts, setAccountBanned, type Account } from '../api/accounts'
import { api } from '../api/core'
import { listReports, type Report } from '../api/reports'
import { approved, type Claim } from '../api/workflows'
import { routes } from '../app/routes'
import { currentStudent } from '../app/session'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  Modal,
  SearchField,
  Select,
} from '../components/ui'
import { PageLayout } from '../layouts/AppLayout'

type Tab = 'reports' | 'users' | 'claims'

export function Admin() {
  const adminUser = currentStudent()
  const [data, setData] = useState<{ users: Account[]; reports: Report[]; claims: Claim[] }>()
  const [error, fail] = useState('')
  const [revision, reload] = useState(0)
  const [tab, setTab] = useState<Tab>('reports')

  const [query, search] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [reportStatusFilter, setReportStatusFilter] = useState('')

  const [userQuery, setUserQuery] = useState('')
  const [userStatusFilter, setUserStatusFilter] = useState('')

  const [claimQuery, setClaimQuery] = useState('')
  const [claimStatusFilter, setClaimStatusFilter] = useState('')

  const [active, setActive] = useState<{ label: string; detail?: string; run: () => Promise<unknown> } | null>(null)
  const [selectedReport, setSelectedReport] = useState<Report | null>(null)
  const [selectedClaim, setSelectedClaim] = useState<Claim | null>(null)
  const [claimNote, setClaimNote] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const c = new AbortController()
    Promise.all([
      listAccounts(c.signal),
      listReports(c.signal),
      api<{ claims: Claim[] }>('claims', 'GET', undefined, c.signal),
    ])
      .then(([{ users }, reports, { claims }]) => {
        if (!c.signal.aborted) setData({ users, reports, claims })
      })
      .catch(() => {
        if (!c.signal.aborted) fail('Could not load admin records.')
      })
    return () => c.abort()
  }, [revision])

  if (!adminUser?.isAdmin) {
    return (
      <PageLayout title="Access restricted">
        <EmptyState>Administrator permissions are required to access this console.</EmptyState>
      </PageLayout>
    )
  }

  async function confirmAction() {
    if (!active || busy) return
    setBusy(true)
    fail('')
    try {
      await active.run()
      setActive(null)
      reload(n => n + 1)
    } catch (err) {
      fail(err instanceof Error ? err.message : 'Operation failed.')
    } finally {
      setBusy(false)
    }
  }

  async function moderateClaim(claim: Claim, nextStatus: string) {
    if (busy) return
    setBusy(true)
    fail('')
    try {
      const note = claimNote.trim()
      const extraData =
        nextStatus === 'Rejected'
          ? { rejectionReason: note || 'Moderated by administrator.' }
          : nextStatus === 'More Info Requested'
            ? { founderFeedback: note || 'Administrator requested additional verification details.' }
            : {}
      await api('claims/' + encodeURIComponent(claim.claimId), 'PATCH', {
        status: nextStatus,
        extraData,
      })
      setSelectedClaim(null)
      setClaimNote('')
      reload(n => n + 1)
    } catch (err) {
      fail(err instanceof Error ? err.message : 'Could not update claim.')
    } finally {
      setBusy(false)
    }
  }

  const reports = data?.reports.filter(
    r =>
      (!typeFilter || r.type === typeFilter) &&
      (!reportStatusFilter || (r.status || 'Open') === reportStatusFilter) &&
      [r.itemName, r.zone, r.category, r.id, r.postedBy, r.postedByEmail, r.status]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )

  const users = data?.users.filter(
    u =>
      (!userStatusFilter ||
        (userStatusFilter === 'admin' && u.isAdmin) ||
        (userStatusFilter === 'banned' && u.banned) ||
        (userStatusFilter === 'active' && !u.banned && !u.isAdmin)) &&
      [u.username, u.useremail, u.studentId, u.department]
        .join(' ')
        .toLowerCase()
        .includes(userQuery.trim().toLowerCase()),
  )

  const claims = data?.claims.filter(
    c =>
      (!claimStatusFilter ||
        (claimStatusFilter === 'pending' &&
          (c.status.startsWith('Pending') || c.status === 'More Info Requested')) ||
        (claimStatusFilter === 'approved' &&
          (approved.includes(c.status) || c.status === 'Recovered')) ||
        (claimStatusFilter === 'rejected' && c.status === 'Rejected')) &&
      [c.claimId, c.itemName, c.itemId, c.claimedByEmail, c.reporterEmail, c.status]
        .join(' ')
        .toLowerCase()
        .includes(claimQuery.trim().toLowerCase()),
  )

  const feedback = error && (
    <ErrorState
      retry={() => {
        fail('')
        reload(n => n + 1)
      }}
    >
      {error}
    </ErrorState>
  )

  const reportStatuses = data
    ? [...new Set(data.reports.map(r => r.status || 'Open'))].sort()
    : []

  return (
    <PageLayout
      title="Admin Console"
      subtitle="Manage system reports, registered student accounts, and ownership claims."
    >
      <div className="report-stack">
        {!active && !selectedClaim && feedback}
        {!data ? (
          !error && <LoadingState>Loading console…</LoadingState>
        ) : (
          <>
            <div className="stat-grid">
              <Card>
                <div className="stat-card-content">
                  <div className="stat-icon-box">
                    <Users size={20} aria-hidden="true" />
                  </div>
                  <div>
                    <p>Registered users</p>
                    <strong className="stat">
                      {data.users.length} ({data.users.filter(u => u.banned).length} suspended)
                    </strong>
                  </div>
                </div>
              </Card>
              <Card>
                <div className="stat-card-content">
                  <div className="stat-icon-box stat-icon-lost">
                    <ClipboardList size={20} aria-hidden="true" />
                  </div>
                  <div>
                    <p>Lost / found</p>
                    <strong className="stat">
                      {data.reports.filter(r => r.type === 'lost').length} /{' '}
                      {data.reports.filter(r => r.type === 'found').length}
                    </strong>
                  </div>
                </div>
              </Card>
              <Card>
                <div className="stat-card-content">
                  <div className="stat-icon-box stat-icon-warning">
                    <Hourglass size={20} aria-hidden="true" />
                  </div>
                  <div>
                    <p>Pending claims</p>
                    <strong className="stat">
                      {
                        data.claims.filter(
                          c => c.status.startsWith('Pending') || c.status === 'More Info Requested',
                        ).length
                      }
                    </strong>
                  </div>
                </div>
              </Card>
              <Card>
                <div className="stat-card-content">
                  <div className="stat-icon-box stat-icon-found">
                    <CheckCircle2 size={20} aria-hidden="true" />
                  </div>
                  <div>
                    <p>Approved / recovered</p>
                    <strong className="stat">
                      {
                        data.claims.filter(
                          c => approved.includes(c.status) || c.status === 'Recovered',
                        ).length
                      }
                    </strong>
                  </div>
                </div>
              </Card>
            </div>

            <div className="report-actions" role="tablist" aria-label="Admin sections">
              <Button
                role="tab"
                aria-selected={tab === 'reports'}
                variant={tab === 'reports' ? 'primary' : 'secondary'}
                onClick={() => setTab('reports')}
              >
                Reports ({data.reports.length})
              </Button>
              <Button
                role="tab"
                aria-selected={tab === 'users'}
                variant={tab === 'users' ? 'primary' : 'secondary'}
                onClick={() => setTab('users')}
              >
                Users ({data.users.length})
              </Button>
              <Button
                role="tab"
                aria-selected={tab === 'claims'}
                variant={tab === 'claims' ? 'primary' : 'secondary'}
                onClick={() => setTab('claims')}
              >
                Claims ({data.claims.length})
              </Button>
            </div>

            {tab === 'reports' && (
              <Card>
                <header>
                  <h2>System reports</h2>
                </header>
                <div className="report-filters">
                  <SearchField
                    label="Search reports"
                    value={query}
                    onChange={e => search(e.target.value)}
                    placeholder="Search item, ID, zone, reporter"
                  />
                  <Select
                    aria-label="Report type"
                    value={typeFilter}
                    onChange={e => setTypeFilter(e.target.value)}
                  >
                    <option value="">All types</option>
                    <option value="lost">lost</option>
                    <option value="found">found</option>
                  </Select>
                  <Select
                    aria-label="Report status"
                    value={reportStatusFilter}
                    onChange={e => setReportStatusFilter(e.target.value)}
                  >
                    <option value="">All statuses</option>
                    {reportStatuses.map(status => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </Select>
                </div>
                {reports?.length ? (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Item &amp; ID</th>
                          <th>Type</th>
                          <th>Reporter</th>
                          <th>Zone &amp; Date</th>
                          <th>Status</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {reports.map(r => {
                          const isRecovered = r.status === 'Recovered'
                          const nextStatus = isRecovered ? 'Searching' : 'Recovered'
                          return (
                            <tr key={r.id}>
                              <td>
                                <div className="cell-primary">
                                  <strong>{r.itemName}</strong>
                                  <small>{r.id}</small>
                                </div>
                              </td>
                              <td>
                                <Badge tone={r.type}>{r.type}</Badge>
                              </td>
                              <td>
                                <div className="cell-primary">
                                  <strong>{r.postedBy || 'Unknown'}</strong>
                                  <small>{r.postedByEmail || '—'}</small>
                                </div>
                              </td>
                              <td>
                                <div className="cell-primary">
                                  <strong>{r.zone || 'Campus'}</strong>
                                  <small>{r.date || 'No date'}</small>
                                </div>
                              </td>
                              <td>
                                <Badge tone={isRecovered ? 'found' : 'neutral'}>
                                  {r.status || 'Open'}
                                </Badge>
                              </td>
                              <td>
                                <div className="report-actions">
                                  <Button onClick={() => setSelectedReport(r)}>Details</Button>
                                  <Button
                                    onClick={() =>
                                      setActive({
                                        label: `Mark ${r.itemName} as ${nextStatus}`,
                                        run: () =>
                                          api('reports', 'POST', {
                                            ...r,
                                            contactName: r.contactName || r.postedBy || 'Campus Student',
                                            contactEmail: r.contactEmail || r.postedByEmail || '',
                                            status: nextStatus,
                                          }),
                                      })
                                    }
                                  >
                                    {isRecovered ? 'Reopen' : 'Mark recovered'}
                                  </Button>
                                  <Button
                                    variant="danger"
                                    onClick={() =>
                                      setActive({
                                        label: 'Delete report ' + r.itemName,
                                        detail:
                                          'This also removes related claims, chats, and notifications.',
                                        run: () => api('reports/' + encodeURIComponent(r.id), 'DELETE'),
                                      })
                                    }
                                  >
                                    Delete
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyState>No matching reports.</EmptyState>
                )}
              </Card>
            )}

            {tab === 'users' && (
              <Card>
                <header>
                  <h2>Registered users</h2>
                </header>
                <div className="report-filters">
                  <SearchField
                    label="Search users"
                    value={userQuery}
                    onChange={e => setUserQuery(e.target.value)}
                    placeholder="Search name, email, student ID, department"
                  />
                  <Select
                    aria-label="User status"
                    value={userStatusFilter}
                    onChange={e => setUserStatusFilter(e.target.value)}
                  >
                    <option value="">All accounts</option>
                    <option value="active">Active students</option>
                    <option value="banned">Suspended</option>
                    <option value="admin">Administrators</option>
                  </Select>
                </div>
                {users?.length ? (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Student</th>
                          <th>Student ID</th>
                          <th>Department</th>
                          <th>Status</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {users.map(u => {
                          const isSelf = u.useremail?.trim().toLowerCase() === adminUser.useremail
                          return (
                            <tr key={u.useremail}>
                              <td>
                                <div className="cell-primary">
                                  <strong>{u.username}</strong>
                                  <small>{u.useremail}</small>
                                </div>
                              </td>
                              <td>{u.studentId || '—'}</td>
                              <td>{u.department || '—'}</td>
                              <td>
                                <Badge
                                  tone={u.isAdmin ? 'warning' : u.banned ? 'danger' : 'found'}
                                >
                                  {u.isAdmin ? 'Administrator' : u.banned ? 'Suspended' : 'Student'}
                                </Badge>
                              </td>
                              <td>
                                {!u.isAdmin && !isSelf && (
                                  <div className="report-actions">
                                    <Button
                                      onClick={() =>
                                        setActive({
                                          label: (u.banned ? 'Restore ' : 'Suspend ') + u.useremail,
                                          detail: u.banned
                                            ? 'This restores sign-in access for this account.'
                                            : 'Suspended users cannot sign in or keep an active session.',
                                          run: () => setAccountBanned(u.useremail, !u.banned),
                                        })
                                      }
                                    >
                                      {u.banned ? 'Restore' : 'Suspend'}
                                    </Button>
                                    <Button
                                      variant="danger"
                                      onClick={() =>
                                        setActive({
                                          label: 'Delete account ' + u.useremail,
                                          detail: 'This permanently deletes the user account.',
                                          run: () => deleteAccount(u.useremail),
                                        })
                                      }
                                    >
                                      Delete
                                    </Button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyState>No matching user accounts.</EmptyState>
                )}
              </Card>
            )}

            {tab === 'claims' && (
              <Card>
                <header>
                  <h2>Ownership claims</h2>
                </header>
                <div className="report-filters">
                  <SearchField
                    label="Search claims"
                    value={claimQuery}
                    onChange={e => setClaimQuery(e.target.value)}
                    placeholder="Search claim ID, item, claimant, reporter"
                  />
                  <Select
                    aria-label="Claim status"
                    value={claimStatusFilter}
                    onChange={e => setClaimStatusFilter(e.target.value)}
                  >
                    <option value="">All statuses</option>
                    <option value="pending">Pending / Info Requested</option>
                    <option value="approved">Approved / Recovered</option>
                    <option value="rejected">Rejected</option>
                  </Select>
                </div>
                {claims?.length ? (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Claim &amp; Item</th>
                          <th>Claimant</th>
                          <th>Reporter</th>
                          <th>Status</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {claims.map(c => (
                          <tr key={c.claimId}>
                            <td>
                              <div className="cell-primary">
                                <strong>{c.itemName || c.itemId}</strong>
                                <small>{c.claimId}</small>
                              </div>
                            </td>
                            <td>{c.claimedByEmail}</td>
                            <td>{c.reporterEmail}</td>
                            <td>
                              <Badge
                                tone={
                                  approved.includes(c.status) || c.status === 'Recovered'
                                    ? 'found'
                                    : c.status === 'Rejected'
                                      ? 'danger'
                                      : 'warning'
                                }
                              >
                                {c.status}
                              </Badge>
                            </td>
                            <td>
                              <Button
                                onClick={() => {
                                  fail('')
                                  setClaimNote('')
                                  setSelectedClaim(c)
                                }}
                              >
                                Inspect
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyState>No matching claims.</EmptyState>
                )}
              </Card>
            )}
          </>
        )}

        {active && (
          <Modal
            title={active.label + '?'}
            close={() => {
              if (!busy) setActive(null)
            }}
          >
            <div className="report-stack">
              {active.detail && <p>{active.detail}</p>}
              {feedback}
              <div className="report-actions">
                <Button variant="primary" disabled={busy} onClick={confirmAction}>
                  {busy ? 'Applying…' : 'Confirm'}
                </Button>
                <Button disabled={busy} onClick={() => setActive(null)}>
                  Cancel
                </Button>
              </div>
            </div>
          </Modal>
        )}

        {selectedReport && (
          <Modal title={selectedReport.itemName} close={() => setSelectedReport(null)}>
            <div className="report-stack">
              {selectedReport.image && (
                <img
                  className="item-image"
                  src={selectedReport.image}
                  alt={selectedReport.itemName}
                />
              )}
              <div className="item-card-badges">
                <Badge tone={selectedReport.type}>{selectedReport.type}</Badge>
                {selectedReport.status && <Badge>{selectedReport.status}</Badge>}
                {selectedReport.category && <Badge>{selectedReport.category}</Badge>}
              </div>
              <p>
                {[selectedReport.id, selectedReport.color, selectedReport.zone, selectedReport.date]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              <p>{selectedReport.description}</p>
              <small>
                Posted by: {selectedReport.postedBy || '—'} ({selectedReport.postedByEmail || '—'})
              </small>
              <Link className="action action-primary" to={routes.matches + '?id=' + encodeURIComponent(selectedReport.id)}>
                View matches for this report
              </Link>
            </div>
          </Modal>
        )}

        {selectedClaim && (
          <Modal
            title={`Claim ${selectedClaim.claimId}`}
            close={() => {
              if (!busy) setSelectedClaim(null)
            }}
          >
            <div className="report-stack">
              <div className="row-title-line">
                <strong>{selectedClaim.itemName || selectedClaim.itemId}</strong>
                <Badge>{selectedClaim.status}</Badge>
              </div>
              <small>
                Claimant: {selectedClaim.claimedByEmail} · Reporter: {selectedClaim.reporterEmail}
              </small>
              {selectedClaim.providedProof && (
                <div className="review-panel">
                  <strong>Submitted proof</strong>
                  <p>{selectedClaim.providedProof}</p>
                </div>
              )}
              {(selectedClaim.founderFeedback || selectedClaim.rejectionReason) && (
                <p>
                  <strong>Feedback:</strong>{' '}
                  {selectedClaim.founderFeedback || selectedClaim.rejectionReason}
                </p>
              )}
              {selectedClaim.meetingDetails && (
                <p>
                  <strong>Meeting:</strong> {Object.values(selectedClaim.meetingDetails).join(' · ')}
                </p>
              )}
              {feedback}
              <label>
                Moderation note (optional for approve, recommended for info/reject)
                <textarea
                  className="control"
                  value={claimNote}
                  onChange={e => setClaimNote(e.target.value)}
                  placeholder="Enter moderation reason or note..."
                />
              </label>
              <div className="report-actions">
                <Button
                  variant="primary"
                  disabled={busy}
                  onClick={() => void moderateClaim(selectedClaim, 'Approved & Meeting Scheduled')}
                >
                  Approve
                </Button>
                <Button
                  disabled={busy}
                  onClick={() => void moderateClaim(selectedClaim, 'More Info Requested')}
                >
                  Request info
                </Button>
                <Button
                  disabled={busy}
                  onClick={() => void moderateClaim(selectedClaim, 'Pending Founder Approval')}
                >
                  Reset pending
                </Button>
                <Button
                  variant="danger"
                  disabled={busy}
                  onClick={() => void moderateClaim(selectedClaim, 'Rejected')}
                >
                  Reject
                </Button>
              </div>
            </div>
          </Modal>
        )}
      </div>
    </PageLayout>
  )
}
