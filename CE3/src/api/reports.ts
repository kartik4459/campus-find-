export interface Report { id: string | number; itemName: string; type: 'lost' | 'found'; zone?: string; category?: string; description?: string; createdAt?: string; date?: string; color?: string; status?: string; image?: string; postedByEmail?: string; contactEmail?: string; postedBy?: string; contactName?: string }

export async function request(path: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch('/api/' + path, { signal, headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error('CampusFind API returned HTTP ' + response.status)
  return response.json()
}

export async function listReports(signal: AbortSignal, email?: string): Promise<Report[]> {
  const data = await request(email ? 'reports?email=' + encodeURIComponent(email) : 'reports', signal)
  if (!data || typeof data !== 'object' || !('reports' in data) || !Array.isArray(data.reports)
    || !data.reports.every(r => r && ['string','number'].includes(typeof r.id) && typeof r.itemName === 'string' && ['lost','found'].includes(r.type)
      && [r.zone,r.category,r.description].every(value => value == null || typeof value === 'string'))) throw new Error('Unexpected report response')
  return email ? data.reports.filter(r => r.postedByEmail?.trim().toLowerCase() === email.trim().toLowerCase()) : data.reports
}
