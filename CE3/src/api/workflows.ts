import {api} from './core'
import type {Report} from './reports'

export interface Claim {
  claimId:string; itemId:string; lostItemId?:string; foundItemId?:string; targetItemId?:string; itemName?:string;
  claimedByEmail:string; reporterEmail:string; status:string; providedProof?:string; founderFeedback?:string; rejectionReason?:string; meetingDetails?:Record<string,string>; chatId?:string
}
export interface Chat { chatId:string; lostItemId:string; foundItemId:string; status:string }
export const approved = ['Approved','Approved & Meeting Scheduled','Verified','Recovery Arranged']
export async function workflows(email:string, signal?:AbortSignal) {
  const [claims,chats] = await Promise.all([
    api<{claims:Claim[]}>('claims','GET',undefined,signal),
    api<{chats:Chat[]}>('chats?userEmail='+encodeURIComponent(email),'GET',undefined,signal),
  ])
  return {claims:claims.claims.filter(c => [c.reporterEmail,c.claimedByEmail].some(e => e?.trim().toLowerCase() === email)),chats:chats.chats}
}
export type Workflows = Awaited<ReturnType<typeof workflows>>
export function eligible(report:Report, flow:Workflows) {
  if (report.type !== 'lost' || report.status === 'Recovered') return false
  return flow.chats.some(c => String(c.lostItemId) === String(report.id) && [...approved,'Recovered'].includes(c.status))
    || flow.claims.some(c => c.claimedByEmail?.toLowerCase() === report.postedByEmail?.toLowerCase() && approved.includes(c.status)
      && ([c.itemId,c.lostItemId,c.targetItemId].some(id => String(id) === String(report.id)) || c.itemName?.toLowerCase() === report.itemName.toLowerCase()))
}
export async function recover(report:Report, flow:Workflows) {
  if (!eligible(report,flow)) throw new Error('Ownership approval required.')
  const approval = flow.claims.find(c => approved.includes(c.status)
    && c.claimedByEmail?.toLowerCase() === report.postedByEmail?.toLowerCase()
    && [c.lostItemId,c.targetItemId,c.itemId].some(id => String(id) === String(report.id)))
  const foundId = approval?.foundItemId
  const chat = flow.chats.find(c => String(c.lostItemId) === String(report.id)
    && (String(c.foundItemId) === String(foundId) || [...approved,'Recovered'].includes(c.status)))
  async function mark(id:Report['id']) {
    const {report:fresh} = await api<{report:Report}>('reports/'+encodeURIComponent(id),'GET')
    await api('reports','POST',{...fresh, contactName:fresh.contactName || fresh.postedBy, contactEmail:fresh.contactEmail || fresh.postedByEmail,status:'Recovered'})
  }
  if (chat || foundId) await mark(chat?.foundItemId ?? foundId!)
  if (chat) {
    await api('chats/'+encodeURIComponent(chat.chatId)+'/status','PATCH',{status:'Recovered'})
  }
  await mark(report.id)
}
