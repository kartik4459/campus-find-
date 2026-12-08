import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Box,
  CheckCircle2,
  Cpu,
  FilePlus2,
  HelpCircle,
  MapPin,
  PieChart,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { currentStudent } from '../app/session'
import { routes } from '../app/routes'
import { Badge, Card, EmptyState, LoadingState } from '../components/ui'
import { ReportList } from '../features/reports/ReportList'
import { useReports } from '../features/reports/useReports'
import { PageLayout } from '../layouts/AppLayout'
import { ReportActions } from './Dashboard'

const workflowSteps = [
  {
    num: '01',
    title: 'Report',
    desc: 'Tell us what you lost or found and add key item details.',
    icon: FilePlus2,
  },
  {
    num: '02',
    title: 'Smart Match',
    desc: 'CampusFind compares attributes across zones, categories, colors, and dates.',
    icon: Cpu,
  },
  {
    num: '03',
    title: 'Verify',
    desc: 'The finder reviews submitted identifying details to confirm true ownership.',
    icon: ShieldCheck,
  },
  {
    num: '04',
    title: 'Recover',
    desc: 'Coordinate safely in private chat and confirm handover with a one-time code.',
    icon: CheckCircle2,
  },
]

const faqs = [
  {
    q: 'I lost something. What should I do?',
    a: 'Create a Lost Item report with the item details, campus zone, and date. If a probable match is found, submit hidden identifying proof to verify ownership.',
  },
  {
    q: 'I found someone’s item. What should I do?',
    a: 'Create a Found Item report with item details and location. When someone claims it, review their hidden details before unlocking chat.',
  },
  {
    q: 'How is ownership verified?',
    a: 'The claimant provides a private identifying detail that is not publicly visible so the finder can confirm whether the claim is genuine.',
  },
  {
    q: 'When can I chat with the other user?',
    a: 'Private match chat unlocks once the ownership claim is approved by the finder.',
  },
  {
    q: 'How do I mark my item as recovered?',
    a: 'During handover, generate the 6-digit handoff code for the finder or confirm receipt in chat to mark both reports Recovered.',
  },
  {
    q: 'Is my contact information protected?',
    a: 'Yes. Coordinate safely inside CampusFind match chat without exposing personal contact details upfront.',
  },
]

export function Overview() {
  const user = currentStudent()
  const { data: reports } = useReports()

  const total = reports?.length ?? 0
  const lostCount = reports?.filter(r => r.type === 'lost').length ?? 0
  const foundCount = reports?.filter(r => r.type === 'found').length ?? 0
  const recoveredCount = reports?.filter(r => r.status === 'Recovered').length ?? 0
  const recoveryPct = total > 0 ? Math.round((recoveredCount / total) * 100) : 0

  const matchSpaceItems = (
    user
      ? reports?.filter(r => r.postedByEmail?.trim().toLowerCase() === user.useremail)
      : reports
  )?.slice(0, 4)

  const categoryCounts = new Map<string, number>()
  for (const r of reports || []) {
    const cat = r.category?.trim() || 'Other'
    categoryCounts.set(cat, (categoryCounts.get(cat) || 0) + 1)
  }
  const topCategories = [...categoryCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)

  return (
    <PageLayout title="CampusFind" subtitle="Smart campus lost and found matching system.">
      <div className="report-stack">
        <section className="landing-hero" aria-label="CampusFind overview">
          <div className="landing-hero-grid">
            <div className="landing-hero-copy">
              <span className="hero-eyebrow">
                <Sparkles size={14} aria-hidden="true" /> Multi-attribute matching algorithm
              </span>
              <h2>
                Reconnect with your lost{' '}
                <span className="hero-highlight">items in seconds.</span>
              </h2>
              <p>
                CampusFind compares category, color, campus zone, dates, and description details to
                connect lost and found items automatically.
              </p>
              <div className="report-actions">
                <Link className="action action-lost" to={routes.report}>
                  <Search size={16} aria-hidden="true" /> Report Lost Item
                </Link>
                <Link className="action action-found" to={routes.report + '?type=found'}>
                  <FilePlus2 size={16} aria-hidden="true" /> Report Found Item
                </Link>
                <Link className="action action-ghost" to={routes.directory}>
                  Explore Reports <ArrowUpRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </div>

            <aside className="hero-match-space" aria-label="My Match Space">
              <header>
                <h3>My Match Space</h3>
                <Badge tone="lost">{user ? 'Your items' : 'Campus feed'}</Badge>
              </header>
              {!reports ? (
                <LoadingState>Loading live items…</LoadingState>
              ) : matchSpaceItems && matchSpaceItems.length ? (
                <div className="hero-match-nodes">
                  {matchSpaceItems.map(item => (
                    <Link
                      key={item.id}
                      to={routes.matches + '?id=' + encodeURIComponent(item.id)}
                      className="hero-match-node"
                    >
                      <div>
                        <strong>{item.itemName}</strong>
                        <small>
                          {item.zone || 'Campus'} · {item.date || item.category}
                        </small>
                      </div>
                      <Badge tone={item.type}>{item.type}</Badge>
                    </Link>
                  ))}
                </div>
              ) : (
                <EmptyState>
                  {user
                    ? 'Submit a report to track live matches here.'
                    : 'No campus reports yet. Sign in or report an item.'}
                </EmptyState>
              )}
              <div className="report-actions">
                <Link to={routes.matches}>Open Match Engine</Link>
                <Link to={routes.map}>
                  <MapPin size={14} aria-hidden="true" /> Campus Map
                </Link>
              </div>
            </aside>
          </div>
        </section>

        <section aria-label="Live statistics">
          <div className="section-head">
            <span className="section-kicker">
              <Activity size={14} aria-hidden="true" /> Live statistics
            </span>
            <h2>Campus Activity at a Glance</h2>
          </div>
          <div className="stat-grid">
            <Card>
              <div className="stat-card-content">
                <div className="stat-icon-box">
                  <PieChart size={20} aria-hidden="true" />
                </div>
                <div>
                  <p>Total Reports</p>
                  <strong className="stat">{total}</strong>
                </div>
              </div>
            </Card>
            <Card>
              <div className="stat-card-content">
                <div className="stat-icon-box stat-icon-lost">
                  <Search size={20} aria-hidden="true" />
                </div>
                <div>
                  <p>Lost Items</p>
                  <strong className="stat">{lostCount}</strong>
                </div>
              </div>
            </Card>
            <Card>
              <div className="stat-card-content">
                <div className="stat-icon-box stat-icon-found">
                  <Box size={20} aria-hidden="true" />
                </div>
                <div>
                  <p>Found Items</p>
                  <strong className="stat">{foundCount}</strong>
                </div>
              </div>
            </Card>
            <Card>
              <div className="stat-card-content">
                <div className="stat-icon-box stat-icon-warning">
                  <ShieldCheck size={20} aria-hidden="true" />
                </div>
                <div>
                  <p>Items Recovered</p>
                  <strong className="stat">{recoveredCount}</strong>
                </div>
              </div>
            </Card>
          </div>
        </section>

        <section aria-label="How CampusFind works">
          <div className="section-head">
            <span className="section-kicker">
              <Cpu size={14} aria-hidden="true" /> Process workflow
            </span>
            <h2>How CampusFind Works</h2>
            <p>Four clear steps connecting lost and found items with attribute matching.</p>
          </div>
          <div className="workflow-grid">
            {workflowSteps.map(step => {
              const Icon = step.icon
              return (
                <article className="workflow-card" key={step.num}>
                  <span className="workflow-step-num">STEP {step.num}</span>
                  <div className="workflow-icon">
                    <Icon size={18} aria-hidden="true" />
                  </div>
                  <h3>{step.title}</h3>
                  <p>{step.desc}</p>
                </article>
              )
            })}
          </div>
        </section>

        <section id="campus-insights-section" aria-label="Campus insights">
          <div className="section-head">
            <span className="section-kicker">
              <BarChart3 size={14} aria-hidden="true" /> Data at a glance
            </span>
            <h2>Campus Insights</h2>
          </div>
          <div className="insights-grid">
            <Card>
              <header>
                <h2>Category Distribution</h2>
                <Badge>{total} reports</Badge>
              </header>
              {topCategories.length ? (
                <div className="insight-bars">
                  {topCategories.map(([cat, count]) => {
                    const pct = total > 0 ? Math.round((count / total) * 100) : 0
                    return (
                      <div className="insight-bar-row" key={cat}>
                        <div className="insight-bar-label">
                          <strong>{cat}</strong>
                          <span>
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="insight-bar-track">
                          <div className="insight-bar-fill" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <EmptyState>Category breakdown appears once reports are submitted.</EmptyState>
              )}
            </Card>

            <Card>
              <header>
                <h2>Campus Report Status</h2>
                <Badge tone="found">{recoveryPct}% recovered</Badge>
              </header>
              <div className="report-stack">
                <div className="insight-bars">
                  {[
                    ['Lost', lostCount, total ? Math.round((lostCount / total) * 100) : 0],
                    ['Found', foundCount, total ? Math.round((foundCount / total) * 100) : 0],
                    ['Recovered', recoveredCount, recoveryPct],
                  ].map(([label, count, pct]) => (
                    <div className="insight-bar-row" key={String(label)}>
                      <div className="insight-bar-label">
                        <strong>{label}</strong>
                        <span>
                          {count} ({pct}%)
                        </span>
                      </div>
                      <div className="insight-bar-track">
                        <div className="insight-bar-fill" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          </div>
        </section>

        <ReportList compact />

        <section aria-label="Quick help">
          <div className="section-head">
            <span className="section-kicker">
              <HelpCircle size={14} aria-hidden="true" /> Quick help
            </span>
            <h2>Frequently Asked Questions</h2>
          </div>
          <div className="faq-list">
            {faqs.map(item => (
              <details className="faq-item" key={item.q}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </PageLayout>
  )
}

export function Directory() {
  return (
    <PageLayout
      title="All Campus Reports"
      subtitle="Explore lost and found items reported across the university."
      actions={<ReportActions />}
    >
      <ReportList />
    </PageLayout>
  )
}
