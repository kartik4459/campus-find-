import { useEffect, useState, type Key, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Activity, ClipboardList, FileText, Hourglass, LayoutDashboard, ShieldCheck, Users } from 'lucide-react'
import { deleteAccount, listAccounts, setAccountBanned, type Account } from '../api/accounts'
import { api } from '../api/core'
import { listReports, type Report } from '../api/reports'
import { approved, type Claim } from '../api/workflows'
import { routes } from '../app/routes'
import { useAuth } from '../app/AuthContext'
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

type Tab = 'overview' | 'reports' | 'users' | 'claims'

function AdminStatCard({
  label,
  value,
  detail,
  icon: Icon,
  tone = '',
}: {
  label: string
  value: number
  detail: string
  icon: typeof Users
  tone?: string
}) {
  return (
    <Card className="admin-stat-card">
      <div className="stat-card-content">
        <div className={`stat-icon-box ${tone}`.trim()}>
          <Icon size={20} aria-hidden="true" />
        </div>
        <div>
          <p>{label}</p>
          <strong className="stat">{value}</strong>
          <small>{detail}</small>
        </div>
      </div>
    </Card>
  )
}

function AdminTable<T>({
  columns,
  rows,
  rowKey,
  emptyMessage,
  ariaLabel,
}: {
  columns: { key: string; label: string; render: (row: T) => ReactNode }[]
  rows: T[]
  rowKey: (row: T) => Key
  emptyMessage: string
  ariaLabel: string
}) {
  const pageSize = 10
  const [page, setPage] = useState(0)
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize))
  const visiblePage = Math.min(page, pageCount - 1)
  const pageRows = rows.slice(visiblePage * pageSize, (visiblePage + 1) * pageSize)

  useEffect(() => {
    setPage(current => Math.min(current, pageCount - 1))
  }, [pageCount])

  if (!rows.length) return <EmptyState>{emptyMessage}</EmptyState>
  return (
    <div>
      <div className="table-wrap admin-table-wrap" role="region" tabIndex={0} aria-label={ariaLabel}>
        <table className="data-table">
          <thead><tr>{columns.map(column => <th key={column.key}>{column.label}</th>)}</tr></thead>
          <tbody>
            {pageRows.map(row => (
              <tr key={rowKey(row)}>{columns.map(column => <td key={column.key}>{column.render(row)}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > pageSize && (
        <nav className="admin-pagination" aria-label="Table pages">
          <span>Showing {visiblePage * pageSize + 1}–{Math.min((visiblePage + 1) * pageSize, rows.length)} of {rows.length}</span>
          <div>
            <Button disabled={visiblePage === 0} onClick={() => setPage(visiblePage - 1)}>Previous</Button>
            <span aria-live="polite">Page {visiblePage + 1} of {pageCount}</span>
            <Button disabled={visiblePage >= pageCount - 1} onClick={() => setPage(visiblePage + 1)}>Next</Button>
          </div>
        </nav>
      )}
    </div>
  )
}

export function Admin() {
  const { user: adminUser } = useAuth()
  const [data, setData] = useState<{ users: Account[]; reports: Report[]; claims: Claim[] }>()
  const [error, fail] = useState('')
  const [revision, reload] = useState(0)
  const [tab, setTab] = useState<Tab>('overview')

  const [query, search] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [reportStatusFilter, setReportStatusFilter] = useState('')

  const [userQuery, setUserQuery] = useState('')
  const [userStatusFilter, setUserStatusFilter] = useState('')

  const [claimQuery, setClaimQuery] = useState('')
  const [claimStatusFilter, setClaimStatusFilter] = useState('')

  const [active, setActive] = useState<{
    label: string
    detail?: string
    run: () => Promise<unknown>
    onSuccess?: () => void
  } | null>(null)
  const [selectedReport, setSelectedReport] = useState<Report | null>(null)
  const [selectedUser, setSelectedUser] = useState<Account | null>(null)
  const [selectedClaim, setSelectedClaim] = useState<Claim | null>(null)
  const [claimNote, setClaimNote] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!adminUser?.isAdmin) return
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
  }, [adminUser?.isAdmin, revision])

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
      active.onSuccess?.()
      setActive(null)
      reload(n => n + 1)
    } catch (err) {
      fail(err instanceof Error ? err.message : 'Operation failed.')
    } finally {
      setBusy(false)
    }
  }

  function moderateClaim(claim: Claim, nextStatus: string) {
    const note = claimNote.trim()
    const extraData =
      nextStatus === 'Rejected'
        ? { rejectionReason: note || 'Moderated by administrator.' }
        : nextStatus === 'More Info Requested'
          ? { founderFeedback: note || 'Administrator requested additional verification details.' }
          : {}
    return api('claims/' + encodeURIComponent(claim.claimId), 'PATCH', {
      status: nextStatus,
      extraData,
    })
  }

  function confirmClaimModeration(claim: Claim, nextStatus: string) {
    setActive({
      label: `${nextStatus} claim ${claim.claimId}`,
      detail: `This will change the ownership claim status to “${nextStatus}”.`,
      run: () => moderateClaim(claim, nextStatus),
      onSuccess: () => {
        setSelectedClaim(null)
        setClaimNote('')
      },
    })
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
          <div className="admin-workspace">
            <nav className="admin-section-nav" aria-label="Admin sections">
              <span className="admin-nav-label">Workspace</span>
              <button className={tab === 'overview' ? 'active' : ''} aria-current={tab === 'overview' ? 'page' : undefined} onClick={() => setTab('overview')}>
                <LayoutDashboard size={18} aria-hidden="true" /> Overview
              </button>
              <button className={tab === 'reports' ? 'active' : ''} aria-current={tab === 'reports' ? 'page' : undefined} onClick={() => setTab('reports')}>
                <ClipboardList size={18} aria-hidden="true" /> Reports <span>{data.reports.length}</span>
              </button>
              <button className={tab === 'users' ? 'active' : ''} aria-current={tab === 'users' ? 'page' : undefined} onClick={() => setTab('users')}>
                <Users size={18} aria-hidden="true" /> Users <span>{data.users.length}</span>
              </button>
              <button className={tab === 'claims' ? 'active' : ''} aria-current={tab === 'claims' ? 'page' : undefined} onClick={() => setTab('claims')}>
                <ShieldCheck size={18} aria-hidden="true" /> Claims <span>{data.claims.length}</span>
              </button>
            </nav>
            <div className="admin-workspace-content">
            {tab === 'overview' && (
              <div className="report-stack">
                <section aria-label="Dashboard overview" className="stat-grid admin-overview-stats">
                  <AdminStatCard label="Total users" value={data.users.length} detail={`${data.users.filter(u => u.banned).length} suspended`} icon={Users} />
                  <AdminStatCard label="Total reports" value={data.reports.length} detail={`${data.reports.filter(r => r.type === 'lost').length} lost · ${data.reports.filter(r => r.type === 'found').length} found`} icon={FileText} tone="stat-icon-lost" />
                  <AdminStatCard label="Pending reports" value={data.reports.filter(r => r.status?.trim().toLowerCase().startsWith('pending')).length} detail="Marked pending by the reports API" icon={Hourglass} tone="stat-icon-warning" />
                  <AdminStatCard label="Pending claims" value={data.claims.filter(c => c.status.startsWith('Pending') || c.status === 'More Info Requested').length} detail="Awaiting ownership review" icon={Activity} tone="stat-icon-found" />
                </section>
                <Card className="admin-activity-card">
                  <header>
                    <div>
                      <h2>Recent activity</h2>
                      <p className="admin-section-description">Latest changes across CampusFind</p>
                    </div>
                  </header>
                  <EmptyState>The available APIs do not provide a recent activity feed yet.</EmptyState>
                </Card>
              </div>
            )}

            {tab === 'reports' && (
              <Card>
                <header>
                  <h2>Report management</h2>
                </header>
                <div className="admin-management-summary">{data.reports.length} reports available</div>
                <div className="report-filters">
                  <SearchField label="Search reports" value={query} onChange={e => search(e.target.value)} placeholder="Search item, ID, zone, reporter" />
                  <Select aria-label="Report type" value={typeFilter} onChange={e => setTypeFilter(e.target.value)}>
                    <option value="">All types</option><option value="lost">lost</option><option value="found">found</option>
                  </Select>
                  <Select aria-label="Report status" value={reportStatusFilter} onChange={e => setReportStatusFilter(e.target.value)}>
                    <option value="">All statuses</option>{reportStatuses.map(status => <option key={status} value={status}>{status}</option>)}
                  </Select>
                </div>
                <AdminTable
                  rows={reports || []}
                  rowKey={report => report.id}
                  emptyMessage="No matching reports."
                  ariaLabel="Report table. Scroll horizontally to view all columns."
                  columns={[
                    { key: 'item', label: 'Item & ID', render: r => <div className="cell-primary"><strong>{r.itemName}</strong><small>{r.id}</small></div> },
                    { key: 'type', label: 'Type', render: r => <Badge tone={r.type}>{r.type}</Badge> },
                    { key: 'reporter', label: 'Reporter', render: r => <div className="cell-primary"><strong>{r.postedBy || 'Unknown'}</strong><small>{r.postedByEmail || '—'}</small></div> },
                    { key: 'zone', label: 'Zone & Date', render: r => <div className="cell-primary"><strong>{r.zone || 'Campus'}</strong><small>{r.date || 'No date'}</small></div> },
                    { key: 'status', label: 'Status', render: r => <Badge tone={r.status === 'Recovered' ? 'found' : 'neutral'}>{r.status || 'Open'}</Badge> },
                    { key: 'actions', label: 'Actions', render: r => {
                      const isRecovered = r.status === 'Recovered'
                      const nextStatus = isRecovered ? 'Searching' : 'Recovered'
                      return <div className="report-actions">
                        <Button onClick={() => setSelectedReport(r)}>Details</Button>
                        <Button onClick={() => setActive({ label: `Mark ${r.itemName} as ${nextStatus}`, run: () => api('reports', 'POST', { ...r, contactName: r.contactName || r.postedBy || 'Campus Student', contactEmail: r.contactEmail || r.postedByEmail || '', status: nextStatus }) })}>{isRecovered ? 'Reopen' : 'Mark recovered'}</Button>
                        <Button variant="danger" onClick={() => setActive({ label: 'Delete report ' + r.itemName, detail: 'This also removes related claims, chats, and notifications.', run: () => api('reports/' + encodeURIComponent(r.id), 'DELETE') })}>Delete</Button>
                      </div>
                    } },
                  ]}
                />
              </Card>
            )}

            {tab === 'users' && (
              <Card>
                <header><h2>User management</h2></header>
                <div className="admin-management-summary">{data.users.length} accounts available</div>
                <div className="report-filters">
                  <SearchField label="Search users" value={userQuery} onChange={e => setUserQuery(e.target.value)} placeholder="Search name, email, student ID, department" />
                  <Select aria-label="User status" value={userStatusFilter} onChange={e => setUserStatusFilter(e.target.value)}>
                    <option value="">All accounts</option><option value="active">Active students</option><option value="banned">Suspended</option><option value="admin">Administrators</option>
                  </Select>
                </div>
                <AdminTable
                  rows={users || []}
                  rowKey={account => account.useremail}
                  emptyMessage="No matching user accounts."
                  ariaLabel="User table. Scroll horizontally to view all columns."
                  columns={[
                    { key: 'student', label: 'Student', render: u => <div className="cell-primary"><strong>{u.username}</strong><small>{u.useremail}</small></div> },
                    { key: 'student-id', label: 'Student ID', render: u => u.studentId || '—' },
                    { key: 'department', label: 'Department', render: u => u.department || '—' },
                    { key: 'status', label: 'Status', render: u => <Badge tone={u.isAdmin ? 'warning' : u.banned ? 'danger' : 'found'}>{u.isAdmin ? 'Administrator' : u.banned ? 'Suspended' : 'Student'}</Badge> },
                    { key: 'actions', label: 'Actions', render: u => {
                      const isSelf = u.useremail?.trim().toLowerCase() === adminUser.useremail
                      return <div className="report-actions">
                        <Button onClick={() => setSelectedUser(u)}>Details</Button>
                        {!u.isAdmin && !isSelf && <>
                        <Button onClick={() => setActive({ label: (u.banned ? 'Restore ' : 'Suspend ') + u.useremail, detail: u.banned ? 'This restores sign-in access for this account.' : 'Suspended users cannot sign in or keep an active session.', run: () => setAccountBanned(u.useremail, !u.banned) })}>{u.banned ? 'Restore' : 'Suspend'}</Button>
                        <Button variant="danger" onClick={() => setActive({ label: 'Delete account ' + u.useremail, detail: 'This permanently deletes the user account.', run: () => deleteAccount(u.useremail) })}>Delete</Button>
                        </>}
                      </div>
                    } },
                  ]}
                />
              </Card>
            )}

            {tab === 'claims' && (
              <Card>
                <header><h2>Ownership claims</h2></header>
                <div className="report-filters">
                  <SearchField label="Search claims" value={claimQuery} onChange={e => setClaimQuery(e.target.value)} placeholder="Search claim ID, item, claimant, reporter" />
                  <Select aria-label="Claim status" value={claimStatusFilter} onChange={e => setClaimStatusFilter(e.target.value)}>
                    <option value="">All statuses</option><option value="pending">Pending / Info Requested</option><option value="approved">Approved / Recovered</option><option value="rejected">Rejected</option>
                  </Select>
                </div>
                <AdminTable
                  rows={claims || []}
                  rowKey={claim => claim.claimId}
                  emptyMessage="No matching claims."
                  ariaLabel="Ownership claims table. Scroll horizontally to view all columns."
                  columns={[
                    { key: 'claim', label: 'Claim & Item', render: c => <div className="cell-primary"><strong>{c.itemName || c.itemId}</strong><small>{c.claimId}</small></div> },
                    { key: 'claimant', label: 'Claimant', render: c => c.claimedByEmail },
                    { key: 'reporter', label: 'Reporter', render: c => c.reporterEmail },
                    { key: 'status', label: 'Status', render: c => <Badge tone={approved.includes(c.status) || c.status === 'Recovered' ? 'found' : c.status === 'Rejected' ? 'danger' : 'warning'}>{c.status}</Badge> },
                    { key: 'actions', label: 'Actions', render: c => <Button onClick={() => { fail(''); setClaimNote(''); setSelectedClaim(c) }}>Inspect</Button> },
                  ]}
                />
              </Card>
            )}
            </div>
          </div>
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

        {selectedUser && (
          <Modal title="User details" close={() => setSelectedUser(null)}>
            <div className="report-stack">
              <div className="row-title-line">
                <div className="cell-primary">
                  <strong>{selectedUser.username}</strong>
                  <small>{selectedUser.useremail}</small>
                </div>
                <Badge tone={selectedUser.isAdmin ? 'warning' : selectedUser.banned ? 'danger' : 'found'}>
                  {selectedUser.isAdmin ? 'Administrator' : selectedUser.banned ? 'Suspended' : 'Active'}
                </Badge>
              </div>
              <div className="admin-user-details">
                <div><span>Student ID</span><strong>{selectedUser.studentId || 'Not provided'}</strong></div>
                <div><span>Department</span><strong>{selectedUser.department || 'Not provided'}</strong></div>
                <div><span>Contact phone</span><strong>{selectedUser.contactPhone || 'Not provided'}</strong></div>
                <div><span>Role</span><strong>{selectedUser.isAdmin ? 'Administrator' : 'Student'}</strong></div>
              </div>
              <div className="report-actions">
                <Button onClick={() => setSelectedUser(null)}>Close</Button>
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
                  onClick={() => confirmClaimModeration(selectedClaim, 'Approved & Meeting Scheduled')}
                >
                  Approve
                </Button>
                <Button
                  disabled={busy}
                  onClick={() => confirmClaimModeration(selectedClaim, 'More Info Requested')}
                >
                  Request info
                </Button>
                <Button
                  disabled={busy}
                  onClick={() => confirmClaimModeration(selectedClaim, 'Pending Founder Approval')}
                >
                  Reset pending
                </Button>
                <Button
                  variant="danger"
                  disabled={busy}
                  onClick={() => confirmClaimModeration(selectedClaim, 'Rejected')}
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
