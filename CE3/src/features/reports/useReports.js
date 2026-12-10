import { useEffect, useState } from 'react'
import { listReports } from '../../api/reports'

export function useReports(email) {
  const [state, setState] = useState({})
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
