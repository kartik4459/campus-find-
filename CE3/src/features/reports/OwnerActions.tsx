import { useEffect, useState } from 'react'
import { api } from '../../api/core'
import type {Report} from '../../api/reports'
import { eligible, recover, workflows, type Workflows } from '../../api/workflows'
import { Button, ErrorState, LoadingState } from '../../components/ui'

export function OwnerActions({report,email,done}:{report:Report;email:string;done:()=>void}) {
  const [flow,setFlow] = useState<Workflows>()
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  const [revision,retry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    workflows(email,controller.signal).then(setFlow).catch(() => {if (!controller.signal.aborted) setError('Could not load recovery information.')})
    return () => controller.abort()
  },[email,revision])
  async function act(remove:boolean) {
    if (busy || report.postedByEmail?.trim().toLowerCase() !== email) return
    if (!window.confirm(remove ? 'Delete this report and its related records?' : 'Confirm you received this item?')) return
    setBusy(true); setError('')
    try {
      if (remove) await api('reports/'+encodeURIComponent(report.id),'DELETE')
      else if (flow) await recover(report,flow)
      done()
    } catch(err) {setError(err instanceof Error ? err.message : 'Operation failed.')} finally {setBusy(false)}
  }
  return <><div className="report-actions">
    <Button variant="danger" disabled={busy} onClick={() => act(true)}>Delete report</Button>
    {flow && eligible(report,flow) && <Button disabled={busy} onClick={() => act(false)}>Confirm receipt</Button>}</div>
    {!flow && !error && <LoadingState>Checking recovery status…</LoadingState>}
    {error && <ErrorState retry={() => {setError('');retry(n=>n+1)}}>{error}</ErrorState>}</>
}
