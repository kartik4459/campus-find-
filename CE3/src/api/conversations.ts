import { api } from './core'
import type { Chat, Claim } from './workflows'
import type { Student } from '../app/session'
import type { Report } from './reports'

export interface Message {
  id: string
  senderId: string
  senderName: string
  text: string
  timestamp: string
  read: boolean
}

export interface Conversation extends Chat {
  lostUserEmail: string
  finderEmail: string
  lostItemName?: string
  foundItemName?: string
  lostZone?: string
  foundZone?: string
  matchScore?: number
  messages?: Message[]
  readOnly?: boolean
  handoffCode?: string
  createdAt?: string
  updatedAt?: string
  recoveryDetails?: {
    location?: string
    date?: string
    time?: string
    notes?: string
    handoffCode?: string | null
  }
}

export const chatPath = (id: string) => 'chats/' + encodeURIComponent(id)

function lastActivityTime(chat: Conversation): number {
  const lastMsg = chat.messages?.[chat.messages.length - 1]?.timestamp
  const raw = lastMsg || chat.updatedAt || chat.createdAt || ''
  const parsed = new Date(raw).getTime()
  return Number.isNaN(parsed) ? 0 : parsed
}

export async function inbox(email: string, signal: AbortSignal) {
  const normalized = email.trim().toLowerCase()
  const [{ chats }, { claims }] = await Promise.all([
    api<{ chats: Conversation[] }>('chats?userEmail=' + encodeURIComponent(normalized), 'GET', undefined, signal),
    api<{ claims: Claim[] }>('claims', 'GET', undefined, signal),
  ])
  return {
    chats: chats
      .filter(c => [c.finderEmail, c.lostUserEmail].some(e => e?.trim().toLowerCase() === normalized))
      .sort((a, b) => lastActivityTime(b) - lastActivityTime(a)),
    claims: claims.filter(c => [c.reporterEmail, c.claimedByEmail].some(e => e?.trim().toLowerCase() === normalized)),
  }
}

export function linkedClaim(chat: Conversation, claims: Claim[]) {
  const lostEmail = chat.lostUserEmail?.trim().toLowerCase()
  const finderEmail = chat.finderEmail?.trim().toLowerCase()
  return claims.find(
    c =>
      (c.chatId && c.chatId === chat.chatId) ||
      (c.claimedByEmail?.trim().toLowerCase() === lostEmail &&
        c.reporterEmail?.trim().toLowerCase() === finderEmail &&
        (!c.lostItemId || String(c.lostItemId) === String(chat.lostItemId)) &&
        [c.itemId, c.foundItemId].some(id => String(id) === String(chat.foundItemId))),
  )
}

export function sendMessage(chat: Conversation, user: Student, text: string) {
  return api(chatPath(chat.chatId) + '/messages', 'POST', {
    text,
    senderId: user.useremail,
    senderName: user.username,
    read: false,
  })
}

export function postSystemMessage(chatId: string, text: string) {
  return api(chatPath(chatId) + '/messages', 'POST', {
    text,
    senderId: 'SYSTEM',
    senderName: 'CampusFind System',
    read: true,
  })
}

export async function closeRecovery(chat: Conversation, actorName?: string) {
  for (const id of [chat.foundItemId, chat.lostItemId]) {
    if (!id) continue
    try {
      const { report } = await api<{ report: Report }>('reports/' + encodeURIComponent(id), 'GET')
      await api('reports', 'POST', {
        ...report,
        contactName: report.contactName || report.postedBy,
        contactEmail: report.contactEmail || report.postedByEmail,
        status: 'Recovered',
      })
    } catch {
      /* Report may already be archived/deleted; continue closing chat */
    }
  }
  await api(chatPath(chat.chatId) + '/status', 'PATCH', {
    status: 'Recovered',
    recoveryDetails: { ...chat.recoveryDetails, handoffCode: null },
  })
  await postSystemMessage(
    chat.chatId,
    `Item marked as Recovered${actorName ? ' by ' + actorName : ''}. This conversation is now read-only.`,
  )
}
