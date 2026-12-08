import { useEffect, useState } from 'react'
import { listReports, type Report } from '../../api/reports'

export function useReports(email?: string) {
  const [state, setState] = useState<{ email?: string; data?: Report[]; error?: string }>({})
  const [revision, refresh] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setState({email})
    listReports(controller.signal, email).then(data => {
      if (!controller.signal.aborted) setState({email, data})
    }).catch(() => {
      if (!controller.signal.aborted) setState({email, error: 'Reports are unavailable. Check the API connection.'})
    })
    return () => controller.abort()
  }, [email, revision])
  return {...(state.email === email ? state : {}), retry: () => refresh(n => n + 1)}
}
