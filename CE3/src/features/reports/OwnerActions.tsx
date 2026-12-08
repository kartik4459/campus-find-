import { useEffect, useState } from 'react'
import { api } from '../../api/core'
import type { Report } from '../../api/reports'
import { eligible, recover, workflows, type Workflows } from '../../api/workflows'
import { Button, ErrorState, LoadingState } from '../../components/ui'

export function OwnerActions({ report, email, done }: { report: Report; email: string; done: () => void }) {
  const ownsReport = report.postedByEmail?.trim().toLowerCase() === email.trim().toLowerCase()
  const [flow, setFlow] = useState<Workflows>()
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState(false)
  const [revision, retry] = useState(0)

  useEffect(() => {
    if (!ownsReport) return
    const controller = new AbortController()
    workflows(email, controller.signal)
      .then(result => {
        if (!controller.signal.aborted) setFlow(result)
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError('Could not load recovery information.')
      })
    return () => controller.abort()
  }, [email, ownsReport, revision])

  async function act(remove: boolean) {
    if (busy || !ownsReport || (!remove && (!flow || !eligible(report, flow)))) return
    if (!window.confirm(remove ? 'Delete this report and its related records?' : 'Confirm you received this item?')) return

    setBusy(true)
    setActionError('')
    try {
      if (remove) await api('reports/' + encodeURIComponent(report.id), 'DELETE')
      else if (flow) await recover(report, flow)
      done()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Operation failed.')
    } finally {
      setBusy(false)
    }
  }

  if (!ownsReport) return null

  return (
    <>
      <div className="report-actions">
        <Button variant="danger" disabled={busy} onClick={() => act(true)}>Delete report</Button>
        {flow && eligible(report, flow) && (
          <Button disabled={busy} onClick={() => act(false)}>Confirm receipt</Button>
        )}
      </div>
      {!flow && !loadError && <LoadingState>Checking recovery status…</LoadingState>}
      {loadError && (
        <ErrorState retry={() => {
          setLoadError('')
          retry(n => n + 1)
        }}>
          {loadError}
        </ErrorState>
      )}
      {actionError && <ErrorState>{actionError}</ErrorState>}
    </>
  )
}
