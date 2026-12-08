import { api } from './core'
import type { Report } from './reports'
import type { Student } from '../app/session'
import type { Chat } from './workflows'

export interface RankedMatch {
  candidate:Report; score:number; reasons:string[];
  breakdown:Record<string,{matchPct:number;pts:number;maxPts:number}>
}
export function findMatches(id:Report['id'],signal:AbortSignal) {
  return api<{matches:RankedMatch[]}>('matching/find-matches','POST',{targetItemId:id},signal)
}
export async function contactMatch(user:Student,target:Report,item:Report,proof:string,phone:string,actionId:string) {
  const finder = item.type === 'found'
  const recipient = item.postedByEmail || item.contactEmail
  if (!recipient || recipient.toLowerCase() === user.useremail) throw new Error('Choose another student’s report.')
  const claimId = 'CLM-'+actionId
  if (finder) await api('claims','POST',{claimId,itemId:item.id,lostItemId:target.id,foundItemId:item.id,
    itemName:item.itemName,claimedBy:user.username,claimedByEmail:user.useremail,reporter:item.postedBy || item.contactName,
    reporterEmail:recipient,providedProof:proof,status:'Pending Founder Approval',date:new Date().toLocaleDateString()})
  await api('notifications','POST',{id:'NOTIF-'+actionId,recipientEmail:recipient,senderName:user.username,senderEmail:user.useremail,
    senderPhone:phone,itemId:item.id,itemName:item.itemName,date:new Date().toLocaleString(),
    ...(finder ? {type:'claim_request',claimId,message:user.username+' submitted ownership evidence for '+item.itemName} :
      {type:'owner_notification',matchingFoundId:target.id,message:user.username+' reported finding '+item.itemName+': '+proof})})
}
export async function chatForMatch(target:Report,item:Report,score:number) {
  const lost = target.type === 'lost' ? target : item
  const found = target.type === 'found' ? target : item
  const pair = new URLSearchParams({lostItemId:String(lost.id),foundItemId:String(found.id)})
  const {chat} = await api<{chat:Chat|null}>('chats?'+pair,'GET')
  if (chat) return chat.chatId
  const chatId = 'CHAT-'+encodeURIComponent(lost.id)+'_'+encodeURIComponent(found.id)
  await api('chats','POST',{chatId,lostItemId:lost.id,foundItemId:found.id,lostUserEmail:lost.postedByEmail,
    finderEmail:found.postedByEmail,lostItemName:lost.itemName,foundItemName:found.itemName,lostZone:lost.zone,
    foundZone:found.zone,matchScore:score,status:'Verification Pending',createdAt:new Date().toISOString(),messages:[]})
  return chatId
}
