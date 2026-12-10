import {api} from './core'

export const approved = ['Approved','Approved & Meeting Scheduled','Verified','Recovery Arranged']
export async function workflows(email, signal) {
  const [claims,chats] = await Promise.all([
    api('claims','GET',undefined,signal),
    api('chats?userEmail='+encodeURIComponent(email),'GET',undefined,signal),
  ])
  return {claims:claims.claims.filter(c => [c.reporterEmail,c.claimedByEmail].some(e => e?.trim().toLowerCase() === email)),chats:chats.chats}
}

export function eligible(report, flow) {
  if (report.type !== 'lost' || report.status === 'Recovered') return false
  return flow.chats.some(c => String(c.lostItemId) === String(report.id) && [...approved,'Recovered'].includes(c.status))
    || flow.claims.some(c => c.claimedByEmail?.toLowerCase() === report.postedByEmail?.toLowerCase() && approved.includes(c.status)
      && ([c.itemId,c.lostItemId,c.targetItemId].some(id => String(id) === String(report.id)) || c.itemName?.toLowerCase() === report.itemName.toLowerCase()))
}
export async function recover(report, flow) {
  if (!eligible(report,flow)) throw new Error('Ownership approval required.')
  const approval = flow.claims.find(c => approved.includes(c.status)
    && c.claimedByEmail?.toLowerCase() === report.postedByEmail?.toLowerCase()
    && [c.lostItemId,c.targetItemId,c.itemId].some(id => String(id) === String(report.id)))
  const foundId = approval?.foundItemId
  const chat = flow.chats.find(c => String(c.lostItemId) === String(report.id)
    && (String(c.foundItemId) === String(foundId) || [...approved,'Recovered'].includes(c.status)))
  async function mark(id) {
    const {report:fresh} = await api('reports/'+encodeURIComponent(id),'GET')
    await api('reports','POST',{...fresh, contactName:fresh.contactName || fresh.postedBy, contactEmail:fresh.contactEmail || fresh.postedByEmail,status:'Recovered'})
  }
  if (chat || foundId) await mark(chat?.foundItemId ?? foundId)
  if (chat) {
    await api('chats/'+encodeURIComponent(chat.chatId)+'/status','PATCH',{status:'Recovered'})
  }
  await mark(report.id)
}
