import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Package } from 'lucide-react'
import { type Report } from '../../api/reports'
import { routes } from '../../app/routes'
import { useAuth } from '../../app/AuthContext'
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
} from '../../components/ui'
import { OwnerActions } from './OwnerActions'
import { useReports } from './useReports'

const initialFilters = { type: '', category: '', status: '' }

type ReportOrder = 'default' | 'newest' | 'name'

function reportTime(report: Report) {
  for (const value of [report.createdAt, report.date]) {
    const parsed = Date.parse(value ?? '')
    if (Number.isFinite(parsed)) return parsed
  }
  return Number.NEGATIVE_INFINITY
}

export function ReportList({ compact = false, email }: { compact?: boolean; email?: string }) {
  const { user: student } = useAuth()
  const { data: rows, error, retry } = useReports(email)
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState(initialFilters)
  const [order, setOrder] = useState<ReportOrder>('default')
  const [selected, select] = useState<Report | null>(null)

  const terms = search.toLowerCase().trim().split(/\s+/).filter(Boolean)
  const hasFilters = terms.length > 0 || Object.values(filters).some(Boolean)
  const filtered = rows?.filter(r => {
    const searchable = [r.itemName, r.description, r.zone, r.category, r.type, r.color, r.date, r.status]
      .join(' ')
      .toLowerCase()
    return (
      terms.every(term => searchable.includes(term)) &&
      (!filters.type || r.type === filters.type) &&
      (!filters.category || r.category === filters.category) &&
      (!filters.status || r.status === filters.status)
    )
  })
  if (order === 'newest') filtered?.sort((a, b) => reportTime(b) - reportTime(a))
  if (order === 'name') filtered?.sort((a, b) => a.itemName.localeCompare(b.itemName))
  const visible = compact ? filtered?.slice(0, 6) : filtered

  return (
    <Card>
      <header>
        <h2>{compact ? 'Recent Campus Reports' : email ? 'Your items' : 'All reports'}</h2>
        {compact ? (
          <Link className="action" to={routes.directory}>
            View all reports ↗
          </Link>
        ) : (
          <SearchField
            label="Search reports"
            placeholder="Search items or locations"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        )}
      </header>

      {!compact && (
        <div className="report-filters">
          {(['type', 'category', 'status'] as const).map(key => (
            <Select
              key={key}
              aria-label={'Filter by ' + key}
              value={filters[key]}
              onChange={e => setFilters({ ...filters, [key]: e.target.value })}
            >
              <option value="">
                All {key === 'category' ? 'categories' : key === 'status' ? 'statuses' : 'types'}
              </option>
              {[...new Set(rows?.map(r => r[key]).filter(Boolean))].sort().map(v => (
                <option key={v}>{v}</option>
              ))}
            </Select>
          ))}
          <Select aria-label="Sort reports" value={order} onChange={e => setOrder(e.target.value as ReportOrder)}>
            <option value="default">Default order</option>
            <option value="newest">Newest first</option>
            <option value="name">Item name A–Z</option>
          </Select>
          {hasFilters && (
            <Button onClick={() => {
              setSearch('')
              setFilters(initialFilters)
              setOrder('default')
            }}>
              Clear search, filters, and sorting
            </Button>
          )}
        </div>
      )}

      {!compact && visible && (
        <p className="item-card-meta" role="status">
          {visible.length} of {rows?.length ?? 0} reports
        </p>
      )}

      {error ? (
        <ErrorState retry={retry}>{error}</ErrorState>
      ) : !visible ? (
        <LoadingState>Loading reports…</LoadingState>
      ) : !visible.length ? (
        <EmptyState>{rows?.length ? 'No matching reports.' : 'No reports yet.'}</EmptyState>
      ) : (
        <div className={compact ? '' : 'report-grid'}>
          {visible.map(r => {
            const isMine =
              Boolean(r.postedByEmail) &&
              r.postedByEmail!.trim().toLowerCase() === student?.useremail
            if (compact) {
              return (
                <div className="row" key={r.id}>
                  <div className="row-main">
                    <strong>{r.itemName}</strong>
                    <small>
                      {r.category || 'Item'} · {r.zone || 'Campus'} · {r.date || 'No date'}
                    </small>
                  </div>
                  <Badge tone={r.type}>{r.type}</Badge>
                  {r.status && (
                    <Badge tone={r.status === 'Recovered' ? 'found' : 'neutral'}>{r.status}</Badge>
                  )}
                  <Button onClick={() => select(r)}>Details</Button>
                </div>
              )
            }
            return (
              <article className="item-card" key={r.id}>
                <div className="item-card-media">
                  {r.image ? (
                    <img className="item-image" src={r.image} alt={r.itemName} loading="lazy" decoding="async" />
                  ) : (
                    <div className="item-image fallback">
                      <Package size={28} aria-hidden="true" />
                    </div>
                  )}
                </div>
                <div className="item-card-badges">
                  <Badge tone={r.type}>{r.type}</Badge>
                  {r.status && (
                    <Badge tone={r.status === 'Recovered' ? 'found' : 'neutral'}>{r.status}</Badge>
                  )}
                  {isMine && <Badge tone="warning">Your report</Badge>}
                </div>
                <h3 className="item-card-title">{r.itemName}</h3>
                <div className="item-card-meta">
                  {[r.category, r.zone, r.date].filter(Boolean).join(' · ')}
                </div>
                <p>{r.description}</p>
                <div className="item-card-footer">
                  <Link to={routes.matches + '?id=' + encodeURIComponent(r.id)}>View matches</Link>
                  <Button onClick={() => select(r)}>Details</Button>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {selected && (
        <Modal title={selected.itemName} close={() => select(null)}>
          <div className="report-stack">
            {selected.image && (
              <img className="item-image" src={selected.image} alt={selected.itemName} />
            )}
            <div className="item-card-badges">
              <Badge tone={selected.type}>{selected.type}</Badge>
              {selected.status && <Badge>{selected.status}</Badge>}
              {selected.category && <Badge>{selected.category}</Badge>}
            </div>
            <p>
              {[selected.color, selected.zone, selected.date].filter(Boolean).join(' · ')}
            </p>
            <p>{selected.description}</p>
            {(selected.postedBy || selected.contactName) && (
              <small className="item-card-meta">Reported by {selected.postedBy || selected.contactName}</small>
            )}
            <Link className="action action-primary" to={routes.matches + '?id=' + encodeURIComponent(selected.id)}>
              View matches
            </Link>
            {email && (
              <OwnerActions
                report={selected}
                email={email}
                done={() => {
                  select(null)
                  retry()
                }}
              />
            )}
          </div>
        </Modal>
      )}
    </Card>
  )
}
