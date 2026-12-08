import { useEffect, useState } from 'react'
import { findMatches } from '../../api/matches'
import type { Report } from '../../api/reports'
import { ErrorState, LoadingState } from '../../components/ui'

export function MatchTotal({reports}:{reports:Report[]}) {
  const [total,setTotal] = useState<number>()
  const [error,fail] = useState(false)
  const [revision,retry] = useState(0)
  useEffect(()=>{
    const controller = new AbortController()
    setTotal(undefined);fail(false)
    async function count() {
      let sum=0
      for(const report of reports) {
        const {matches}=await findMatches(report.id,controller.signal)
        sum+=matches.filter(m=>m.score>=40).length
      }
      if(!controller.signal.aborted) setTotal(sum)
    }
    count().catch(()=>{if(!controller.signal.aborted) fail(true)})
    return ()=>controller.abort()
  },[reports,revision])
  return error ? <ErrorState retry={()=>retry(n=>n+1)}>Count unavailable</ErrorState> :
    total===undefined ? <LoadingState>Counting…</LoadingState> : <strong className="stat">{total}</strong>
}
