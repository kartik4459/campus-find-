import { Link } from 'react-router-dom'
import { Archive, CircleCheck, FolderOpen, PlusCircle, ScanSearch, Search } from 'lucide-react'
import { routes } from '../app/routes'
import { useAuth } from '../app/AuthContext'
import { Badge, Card, EmptyState, ErrorState, LoadingState } from '../components/ui'
import { DashboardInbox } from '../features/reports/DashboardInbox'
import { MatchTotal } from '../features/reports/MatchTotal'
import { useReports } from '../features/reports/useReports'
import { PageLayout } from '../layouts/AppLayout'

export function SignInPrompt() {
  return (
    <EmptyState>
      Sign in to access your campus account. <Link to={routes.login}>Sign in</Link>
    </EmptyState>
  )
}

export function ReportActions() {
  return (
    <div className="report-actions">
      <Link className="action action-lost" to={routes.report}>
        <PlusCircle size={15} aria-hidden="true" /> Report lost item
      </Link>
      <Link className="action action-found" to={routes.report + '?type=found'}>
        <PlusCircle size={15} aria-hidden="true" /> Report found item
      </Link>
    </div>
  )
}

export function Dashboard() {
  const { user } = useAuth()
  return (
    <PageLayout
      title="Dashboard"
      subtitle="Manage notifications, ownership claims, and your submitted reports."
    >
      {user ? <Summary email={user.useremail} name={user.username} /> : <SignInPrompt />}
    </PageLayout>
  )
}

function Summary({ email, name }: { email: string; name: string }) {
  const { data, error, retry } = useReports(email)
  const recent = [...(data ?? [])]
    .sort((a, b) => {
      const time = (report: NonNullable<typeof data>[number]) => {
        const value = Date.parse(report.createdAt || report.date || '')
        return Number.isFinite(value) ? value : Number.NEGATIVE_INFINITY
      }
      return time(b) - time(a)
    })
    .slice(0, 6)

  return (
    <div className="report-stack">
      <section className="summary-banner">
        <div>
          <h2>Welcome back, {name}</h2>
          <p>Here’s what’s happening with your lost &amp; found reports and ownership claims.</p>
        </div>
        <ReportActions />
      </section>

      {data && (
        <div className="stat-grid">
          <Card>
            <div className="stat-card-content">
              <div className="stat-icon-box stat-icon-lost">
                <Search size={19} aria-hidden="true" />
              </div>
              <div>
                <p>Lost reports</p>
                <strong className="stat">{data.filter(r => r.type === 'lost').length}</strong>
              </div>
            </div>
          </Card>
          <Card>
            <div className="stat-card-content">
              <div className="stat-icon-box stat-icon-found">
                <Archive size={19} aria-hidden="true" />
              </div>
              <div>
                <p>Found reports</p>
                <strong className="stat">{data.filter(r => r.type === 'found').length}</strong>
              </div>
            </div>
          </Card>
          <Card>
            <div className="stat-card-content">
              <div className="stat-icon-box stat-icon-warning">
                <CircleCheck size={19} aria-hidden="true" />
              </div>
              <div>
                <p>Recovered</p>
                <strong className="stat">{data.filter(r => r.status === 'Recovered').length}</strong>
              </div>
            </div>
          </Card>
          <Card>
            <div className="stat-card-content">
              <div className="stat-icon-box">
                <ScanSearch size={19} aria-hidden="true" />
              </div>
              <div>
                <p>Potential matches</p>
                <MatchTotal reports={data} />
              </div>
            </div>
          </Card>
        </div>
      )}

      <div className="dashboard-columns">
        <div className="dashboard-col">
          <DashboardInbox email={email} key={email + '-notifs'} section="notifications" />

          <Card>
            <header>
              <h2>Recent reports</h2>
              <Link className="action" to={routes.mine}>
                <FolderOpen size={15} aria-hidden="true" /> My reports
              </Link>
            </header>
            {error ? (
              <ErrorState retry={retry}>{error}</ErrorState>
            ) : !data ? (
              <LoadingState>Loading your reports…</LoadingState>
            ) : recent.length ? (
              recent.map(r => (
                <Link className="row" key={r.id} to={routes.matches + '?id=' + encodeURIComponent(r.id)}>
                  <div className="row-main">
                    <strong>{r.itemName}</strong>
                    <small>
                      {r.zone || 'Campus'} · {r.date || 'No date'}
                    </small>
                  </div>
                  <Badge tone={r.type}>{r.type}</Badge>
                  {r.status && <Badge>{r.status}</Badge>}
                </Link>
              ))
            ) : (
              <EmptyState>Your reports will appear here after submission.</EmptyState>
            )}
          </Card>
        </div>

        <div className="dashboard-col">
          <DashboardInbox email={email} key={email + '-claims'} section="claims" />
        </div>
      </div>
    </div>
  )
}
