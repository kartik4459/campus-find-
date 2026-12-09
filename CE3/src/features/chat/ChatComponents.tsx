import { Link } from 'react-router-dom'
import { MessageCircle, Search } from 'lucide-react'
import type { Account } from '../../api/accounts'
import { linkedClaim, type Conversation } from '../../api/conversations'
import type { Claim } from '../../api/workflows'
import { Badge, Card, EmptyState, SearchField } from '../../components/ui'

function initials(name: string) {
  return name.trim().split(/\s+/).map(part => part[0] || '').join('').slice(0, 2).toUpperCase() || '?'
}

export function ConversationAvatar({ name, className = '' }: { name: string; className?: string }) {
  return <span className={`conversation-avatar ${className}`.trim()} aria-hidden="true">{initials(name)}</span>
}

function displayNameFor(email: string | undefined, accounts: Account[]) {
  if (!email) return 'Unknown student'
  const found = accounts.find(account => account.useremail?.trim().toLowerCase() === email.trim().toLowerCase())
  return found?.username || email.split('@')[0]
}

function formatActivityTime(value?: string) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const now = new Date()
  const sameDay = date.toDateString() === now.toDateString()
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (sameDay) return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday'
  if (date.getFullYear() === now.getFullYear()) {
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' })
  }
  return date.toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' })
}

function otherParticipant(chat: Conversation, currentEmail: string) {
  const owner = chat.lostUserEmail?.trim().toLowerCase() === currentEmail
  return owner ? chat.finderEmail : chat.lostUserEmail
}

export function ConversationSidebar({
  conversations,
  claims,
  accounts,
  currentEmail,
  activeId,
  search,
  onSearchChange,
  allCount,
  unreadCount,
}: {
  conversations: Conversation[]
  claims: Claim[]
  accounts: Account[]
  currentEmail: string
  activeId: string | null
  search: string
  onSearchChange: (value: string) => void
  allCount: number
  unreadCount: (chat: Conversation) => number
}) {
  return (
    <Card className="conversation-sidebar">
      <header className="conversation-sidebar-heading">
        <div>
          <h2>Messages</h2>
          <small>Conversations about your matches</small>
        </div>
        <Badge>{allCount}</Badge>
      </header>
      {allCount > 0 && (
        <div className="chat-search">
          <SearchField
            label="Search conversations"
            placeholder="Search students or items"
            value={search}
            onChange={event => onSearchChange(event.target.value)}
          />
        </div>
      )}
      <div className="thread-list" aria-label="Conversation list">
        {conversations.length ? (
          conversations.map(chat => {
            const email = otherParticipant(chat, currentEmail)
            const name = displayNameFor(email, accounts)
            const claim = linkedClaim(chat, claims)
            const lastMessage = chat.messages?.[chat.messages.length - 1]
            const timestamp = lastMessage?.timestamp || chat.updatedAt || chat.createdAt
            const itemName = chat.lostItemName || chat.foundItemName || claim?.itemName ||
              (chat.lostItemId ? `Item ${chat.lostItemId}` : 'Match conversation')
            const unread = unreadCount(chat)

            return (
              <Link
                className="thread-link"
                aria-current={activeId === chat.chatId ? 'page' : undefined}
                to={'?chatId=' + encodeURIComponent(chat.chatId)}
                key={chat.chatId}
              >
                <ConversationAvatar name={name} />
                <div className="thread-content">
                  <div className="thread-head">
                    <strong>{name}</strong>
                    <time className="thread-time" dateTime={timestamp || undefined}>
                      {formatActivityTime(timestamp)}
                    </time>
                  </div>
                  <div className="thread-context-row">
                    <small className="thread-item-name">{itemName}</small>
                    {unread > 0 && <Badge tone="warning">{unread} unread</Badge>}
                  </div>
                  <small className="thread-preview">
                    {lastMessage?.text || 'No messages yet'}
                  </small>
                </div>
              </Link>
            )
          })
        ) : (
          <EmptyState>
            {allCount ? 'No conversations match your search.' : 'No conversations yet.'}
          </EmptyState>
        )}
      </div>
    </Card>
  )
}

export function NoConversationSelected() {
  return (
    <Card className="chat-empty-state">
      <div className="chat-empty-icon" aria-hidden="true"><MessageCircle size={26} /></div>
      <h2>Select a conversation</h2>
      <p>Choose a match from your messages to see the conversation here.</p>
      <small><Search size={14} aria-hidden="true" /> Search conversations by student or item</small>
    </Card>
  )
}
