import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { chatForMatch, contactMatch, findMatches, type RankedMatch } from '../api/matches'
import { type Report } from '../api/reports'
import { approved, workflows, type Workflows } from '../api/workflows'
import { routes } from '../app/routes'
import type { Student } from '../app/session'
import { useAuth } from '../app/AuthContext'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  Modal,
  Notice,
  Select,
} from '../components/ui'
import { useReports } from '../features/reports/useReports'
import { PageLayout } from '../layouts/AppLayout'

export function Matches() {
  const { data, error, retry } = useReports()
  const [params, setParams] = useSearchParams()
  const { user } = useAuth()
  const mine =
    data?.filter(r => user && r.postedByEmail?.trim().toLowerCase() === user.useremail) || []
  const requestedId = params.get('id')
  const target = requestedId === null ? mine[0] : data?.find(r => String(r.id) === requestedId)

  return (
    <PageLayout
      title="Ranked Probable Matches"
      subtitle="Multi-attribute scoring engine ranks candidates by calculated probability."
    >
      {error ? (
        <ErrorState retry={retry}>{error}</ErrorState>
      ) : !data ? (
        <LoadingState>Loading reports…</LoadingState>
      ) : (
        <div className="report-stack">
          <Card>
            <header>
              <div>
                <h2>Target report</h2>
                <small className="chat-meta">Select an item report to inspect candidate matches.</small>
              </div>
              {target && <Badge tone={target.type}>{target.type}</Badge>}
            </header>
            <Select
              aria-label="Target report"
              value={target?.id ?? ''}
              onChange={e => setParams({ id: e.target.value })}
            >
              <option value="" disabled>
                Select a report
              </option>
              {[
                ['My reports', mine],
                ['Campus reports', data.filter(r => !mine.includes(r))],
              ].map(([label, items]) => (
                <optgroup key={String(label)} label={String(label)}>
                  {(items as Report[]).map(r => (
                    <option key={r.id} value={r.id}>
                      {r.type} · {r.itemName}
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
          </Card>

          {target ? (
            <Results key={String(target.id) + user?.useremail} target={target} user={user} />
          ) : (
            <EmptyState>
              {requestedId !== null && 'That report is unavailable. '}
              Select a campus report or <Link to={routes.report}>report an item</Link>.
            </EmptyState>
          )}
        </div>
      )}
    </PageLayout>
  )
}

function Results({ target, user }: { target: Report; user: Student | null }) {
  const [matches, setMatches] = useState<RankedMatch[]>()
  const [flow, setFlow] = useState<Workflows>()
  const [revision, retry] = useState(0)
  const [flowRevision, refreshFlow] = useState(0)
  const [resultsError, setResultsError] = useState('')
  const [flowError, setFlowError] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [action, setAction] = useState<{ item: Report; id: string } | null>(null)
  const email = user?.useremail
  const navigate = useNavigate()

  useEffect(() => {
    const c = new AbortController()
    setResultsError('')
    findMatches(target.id, c.signal)
      .then(result => {
        if (!c.signal.aborted) setMatches(result.matches)
      })
      .catch(() => {
        if (!c.signal.aborted) setResultsError('Unable to load match results.')
      })
    return () => c.abort()
  }, [target.id, revision])

  useEffect(() => {
    if (!email) return
    const c = new AbortController()
    setFlow(undefined)
    setFlowError('')
    workflows(email, c.signal)
      .then(result => {
        if (!c.signal.aborted) setFlow(result)
      })
      .catch(() => {
        if (!c.signal.aborted) setFlowError('Unable to load claim and chat activity.')
      })
    return () => c.abort()
  }, [email, flowRevision])

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!action || !user || busy) return
    const fields = new FormData(e.currentTarget)
    setBusy(true)
    setError('')
    try {
      await contactMatch(
        user,
        target,
        action.item,
        String(fields.get('proof')).trim(),
        String(fields.get('phone') || ''),
        action.id,
      )
      setAction(null)
      setNotice('Your message has been sent to the reporter.')
      setFlow(undefined)
      refreshFlow(n => n + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {notice && <Notice>{notice}</Notice>}
      {error && !action && <ErrorState>{error}</ErrorState>}
      {resultsError && <ErrorState retry={() => retry(n => n + 1)}>{resultsError}</ErrorState>}
      {flowError && <ErrorState retry={() => refreshFlow(n => n + 1)}>{flowError}</ErrorState>}
      {!matches && !resultsError && <LoadingState>Ranking matches…</LoadingState>}
      {Boolean(matches?.length) && email && !flow && !flowError && (
        <LoadingState>Checking claim and chat activity…</LoadingState>
      )}
      {matches?.length === 0 && <EmptyState>No matching items yet.</EmptyState>}
      {matches?.slice().sort((a, b) => b.score - a.score).map(({ candidate, score, reasons, breakdown }, index) => {
        const lost = target.type === 'lost' ? target : candidate
        const found = target.type === 'found' ? target : candidate
        const claim = flow?.claims.find(
          c =>
            String(c.itemId) === String(found.id) &&
            c.claimedByEmail?.trim().toLowerCase() === lost.postedByEmail?.trim().toLowerCase() &&
            (!c.lostItemId || String(c.lostItemId) === String(lost.id)),
        )
        const participant = !!email && [lost, found].some(r => r.postedByEmail?.trim().toLowerCase() === email.trim().toLowerCase())
        const canContact =
          !!email &&
          !!flow &&
          target.postedByEmail?.trim().toLowerCase() === email.trim().toLowerCase() &&
          candidate.postedByEmail?.trim().toLowerCase() !== email.trim().toLowerCase()

        const scoreClass = score >= 85 ? 'score-high' : score >= 65 ? 'score-good' : ''
        const scoreLabel =
          score >= 90 ? 'Very strong' : score >= 75 ? 'Strong' : score >= 50 ? 'Possible' : 'Weak'

        return (
          <Card key={candidate.id}>
            <header>
              <div className="row-title-line">
                <Badge>Rank {index + 1}</Badge>
                <Badge tone={candidate.type}>{candidate.type}</Badge>
                <h2>{candidate.itemName}</h2>
              </div>
              <strong className={`match-score-pill ${scoreClass}`.trim()}>
                {score}% · {scoreLabel} match
              </strong>
            </header>

            {candidate.image && (
              <img className="item-image" src={candidate.image} alt={candidate.itemName} />
            )}

            <p className="item-card-meta">
              {candidate.category} · {candidate.zone} · {candidate.date}
            </p>
            <p>{candidate.description}</p>

            <details className="faq-item">
              <summary>Why this matched</summary>
              <ul>
                {reasons.map(r => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
              <div className="breakdown-grid">
                {Object.entries(breakdown).map(([key, b]) => (
                  <div className="breakdown-row" key={key}>
                    <div className="insight-bar-label">
                      <span>{key}</span>
                      <span>
                        {b.pts} / {b.maxPts} pts
                      </span>
                    </div>
                    <div className="insight-bar-track">
                      <div
                        className="insight-bar-fill"
                        style={{ width: `${b.maxPts ? Math.round((b.pts / b.maxPts) * 100) : 0}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </details>

            <div className="report-actions" style={{ marginTop: '0.75rem' }}>
              {claim && (
                <Badge
                  tone={
                    [...approved, 'Recovered'].includes(claim.status)
                      ? 'found'
                      : claim.status === 'Rejected'
                        ? 'danger'
                        : 'warning'
                  }
                >
                  {claim.status}
                </Badge>
              )}
              {claim && participant && [...approved, 'Recovered'].includes(claim.status) ? (
                <Button
                  variant="primary"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true)
                    try {
                      navigate(
                        routes.chat +
                          '?chatId=' +
                          encodeURIComponent(await chatForMatch(target, candidate, score)),
                      )
                    } catch {
                      setError('Unable to open chat.')
                    } finally {
                      setBusy(false)
                    }
                  }}
                >
                  Open match chat
                </Button>
              ) : (
                canContact &&
                !claim && (
                  <Button
                    variant="primary"
                    onClick={() => {
                      setError('')
                      setAction({ item: candidate, id: crypto.randomUUID() })
                    }}
                  >
                    {candidate.type === 'found' ? 'Claim item' : 'Notify owner'}
                  </Button>
                )
              )}
              {!user && <Link to={routes.login}>Sign in to contact reporter</Link>}
            </div>
          </Card>
        )
      })}

      {action && (
        <Modal
          title={action.item.type === 'found' ? 'Submit ownership evidence' : 'Notify owner'}
          close={() => {
            if (!busy) setAction(null)
          }}
        >
          <form className="report-stack" onSubmit={send}>
            <label>
              {action.item.type === 'found' ? 'Hidden identifying details' : 'Message'}
              <textarea required minLength={3} className="control" name="proof" />
            </label>
            {action.item.type === 'lost' && (
              <label>
                Contact phone
                <Input type="tel" name="phone" defaultValue={user?.contactPhone} />
              </label>
            )}
            {error && <ErrorState>{error}</ErrorState>}
            <Button disabled={busy} type="submit" variant="primary">
              {busy ? 'Sending…' : 'Send'}
            </Button>
          </form>
        </Modal>
      )}
    </>
  )
}
