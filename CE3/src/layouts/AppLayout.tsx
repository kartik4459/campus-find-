import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Bell,
  Menu,
  MessagesSquare,
  Moon,
  Shield,
  Sun,
  Zap,
} from 'lucide-react'
import { api } from '../api/core'
import type { Conversation } from '../api/conversations'
import type { Student } from '../app/session'
import { useAuth } from '../app/AuthContext'
import { navigation, routes } from '../app/routes'
import { currentTheme, toggleTheme, type ThemeMode } from '../app/theme'
import logoImg from '../assets/campusfind-logo.png'
import { Badge, Button, EmptyState, ErrorState, Modal, Notice } from '../components/ui'

export { PageLayout } from './PageLayout'

interface AppNotification {
  id: string
  message: string
  recipientEmail: string
  read?: boolean
  itemId?: string
  chatId?: string
  type?: string
  date?: string
  timestamp?: string
}

function initialsOf(name?: string) {
  if (!name) return 'U'
  return (
    name
      .trim()
      .split(/\s+/)
      .map(part => part[0] || '')
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'U'
  )
}

function Brand() {
  return (
    <Link className="brand" to={routes.home}>
      <img src={logoImg} alt="CampusFind logo" className="brand-logo-img" />
      <span>CampusFind</span>
    </Link>
  )
}

function Navigation({
  student,
  onSelect,
  unreadChats = 0,
  compact = false,
}: {
  student: Student | null
  onSelect?: () => void
  unreadChats?: number
  compact?: boolean
}) {
  const links: { to: string; label: string; icon: typeof Zap; admin?: boolean }[] = [...navigation]
  if (student) links.push({ to: routes.chat, label: 'Messages', icon: MessagesSquare })
  if (student?.isAdmin) links.push({ to: routes.admin, label: 'Admin', icon: Shield, admin: true })

  return (
    <nav aria-label={compact ? 'Top navigation' : 'Campus navigation'} className={compact ? 'top-nav-links' : 'drawer-nav-links'}>
      {links.map(({ to, label, icon: Icon, admin }) => (
        <NavLink
          key={to}
          end
          to={to}
          onClick={onSelect}
          className={({ isActive }) =>
            `nav-item-link ${isActive ? 'active' : ''} ${admin ? 'nav-admin-link' : ''}`.trim()
          }
        >
          <Icon aria-hidden="true" />
          <span>{label}</span>
          {to === routes.chat && unreadChats > 0 && (
            <span className="nav-count" aria-label={`${unreadChats} unread messages`}>
              {unreadChats}
            </span>
          )}
        </NavLink>
      ))}
    </nav>
  )
}

export function Sidebar({ unreadChats = 0 }: { unreadChats?: number }) {
  const { user } = useAuth()
  return (
    <aside className="sidebar">
      <Brand />
      <Navigation student={user} unreadChats={unreadChats} />
    </aside>
  )
}

export function AppLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [notifFilter, setNotifFilter] = useState<'all' | 'unread'>('all')
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [unreadChats, setUnreadChats] = useState(0)
  const [notifBusy, setNotifBusy] = useState(false)
  const [notifError, setNotifError] = useState('')
  const [theme, setTheme] = useState<ThemeMode>(() => currentTheme())
  const { pathname, hash, state } = useLocation()
  const mainRef = useRef<HTMLElement>(null)
  const previousPath = useRef(pathname)

  useEffect(() => {
    setDrawerOpen(false)
  }, [pathname])

  useEffect(() => {
    if (previousPath.current === pathname) return
    previousPath.current = pathname
    if (!hash) mainRef.current?.focus({ preventScroll: true })
  }, [pathname, hash])
  const navigate = useNavigate()
  const { user: student, logout } = useAuth()

  useEffect(() => {
    const syncTheme = () => setTheme(currentTheme())
    window.addEventListener('campus-theme', syncTheme)
    return () => {
      window.removeEventListener('campus-theme', syncTheme)
    }
  }, [])

  const studentEmail = student?.useremail || ''

  // Load unread notification & message counts when signed in
  useEffect(() => {
    if (!studentEmail) {
      setNotifications([])
      setUnreadChats(0)
      return
    }
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>

    async function loadInboxCounts() {
      try {
        const [notifRes, chatRes] = await Promise.all([
          api<{ notifications: AppNotification[] }>(
            'notifications?email=' + encodeURIComponent(studentEmail),
            'GET',
            undefined,
            controller.signal,
          ),
          api<{ chats: Conversation[] }>(
            'chats?userEmail=' + encodeURIComponent(studentEmail),
            'GET',
            undefined,
            controller.signal,
          ),
        ])
        if (controller.signal.aborted) return
        const userNotifs = notifRes.notifications
          .filter(n => n.recipientEmail?.trim().toLowerCase() === studentEmail)
          .sort((a, b) => {
            const ta = new Date(a.timestamp || a.date || 0).getTime() || 0
            const tb = new Date(b.timestamp || b.date || 0).getTime() || 0
            return tb - ta
          })
        setNotifications(userNotifs)
        const chatUnreadTotal = chatRes.chats.reduce((sum, chat) => {
          const count =
            chat.messages?.filter(
              m => m.senderId !== 'SYSTEM' && m.senderId?.trim().toLowerCase() !== studentEmail && !m.read,
            ).length || 0
          return sum + count
        }, 0)
        setUnreadChats(chatUnreadTotal)
      } catch {
        /* Ignore background badge refresh errors */
      }
      if (!controller.signal.aborted) {
        timer = setTimeout(loadInboxCounts, 12000)
      }
    }

    loadInboxCounts()
    const onRefresh = () => {
      clearTimeout(timer)
      void loadInboxCounts()
    }
    window.addEventListener('campus-notifications', onRefresh)
    window.addEventListener('focus', onRefresh)
    return () => {
      controller.abort()
      clearTimeout(timer)
      window.removeEventListener('campus-notifications', onRefresh)
      window.removeEventListener('focus', onRefresh)
    }
  }, [studentEmail, pathname])

  const unreadNotifs = notifications.filter(n => !n.read).length
  const totalUnread = unreadNotifs + unreadChats

  async function handleNotifAction(work: () => Promise<unknown>) {
    if (notifBusy) return
    setNotifBusy(true)
    setNotifError('')
    try {
      await work()
      window.dispatchEvent(new Event('campus-notifications'))
    } catch (err) {
      setNotifError(err instanceof Error ? err.message : 'Could not update notifications.')
    } finally {
      setNotifBusy(false)
    }
  }

  const visibleNotifs = notifFilter === 'unread' ? notifications.filter(n => !n.read) : notifications

  return (
    <div className="app-shell">
      <a className="skip" href="#content">
        Skip to content
      </a>

      <header className="navbar-custom">
        <div className="navbar-inner">
          <div className="navbar-left">
            <Button
              className="btn-menu"
              aria-label={drawerOpen ? 'Close navigation' : 'Open navigation'}
              aria-haspopup="dialog"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(true)}
            >
              <Menu size={20} aria-hidden="true" />
            </Button>
            <Brand />
          </div>

          <div className="navbar-center">
            <Navigation student={student} compact unreadChats={unreadChats} />
          </div>

          <div className="navbar-right">
            <Button
              className="btn-theme-toggle"
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              onClick={() => setTheme(toggleTheme())}
            >
              {theme === 'light' ? <Moon size={17} aria-hidden="true" /> : <Sun size={17} aria-hidden="true" />}
            </Button>

            {student ? (
              <>
                <Button
                  aria-label={`Notifications (${totalUnread} unread)`}
                  className="icon-badge-btn"
                  onClick={() => {
                    setNotifError('')
                    setNotifOpen(true)
                  }}
                >
                  <Bell size={16} aria-hidden="true" />
                  <span className="hide-sm">Alerts</span>
                  {totalUnread > 0 && <span className="pill-count">{totalUnread}</span>}
                </Button>
                <Button
                  className="profile-trigger"
                  aria-label={`Open profile for ${student.username}`}
                  onClick={() => navigate(routes.profile)}
                >
                  <span className="avatar-chip" aria-hidden="true">
                    {initialsOf(student.username)}
                  </span>
                  <span className="profile-name">{student.username}</span>
                  {student.isAdmin && <Badge tone="warning">Admin</Badge>}
                </Button>
                <Button
                  className="btn-signout"
                  onClick={() => {
                    logout()
                    navigate(routes.home, { replace: true })
                  }}
                >
                  Sign out
                </Button>
              </>
            ) : (
              <div className="auth-nav-actions">
                <Link className="action action-ghost" to={routes.login}>
                  Sign in
                </Link>
                <Link className="action action-primary hide-xs" to={routes.signup}>
                  Create account
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      <main id="content" className="app-main" ref={mainRef} tabIndex={-1}>
        {state?.notice && (
          <div className="page-notice-wrap">
            <Notice>{state.notice}</Notice>
          </div>
        )}
        <Outlet key={student?.useremail || 'guest'} context={student} />
      </main>

      <footer className="site-footer">
        <div className="site-footer-inner">
          <span>© 2026 CampusFind — Campus Lost &amp; Found Matching System</span>
          <div className="footer-links">
            <Link to={routes.directory}>Explore Reports</Link>
            <Link to={routes.map}>Campus Map</Link>
            <Link to={routes.matches}>Match Engine</Link>
          </div>
        </div>
      </footer>

      {drawerOpen && (
        <Modal title="CampusFind Menu" close={() => setDrawerOpen(false)}>
          <div className="report-stack">
            <Navigation student={student} unreadChats={unreadChats} onSelect={() => setDrawerOpen(false)} />
            <div className="drawer-algo-box">
              <strong>
                <Zap size={15} aria-hidden="true" /> Algorithm Active
              </strong>
              <p>
                Multi-attribute comparison matches items across campus zones, categories, colors, dates, and
                descriptions in real time.
              </p>
            </div>
          </div>
        </Modal>
      )}

      {notifOpen && student && (
        <Modal title="Notifications & alerts" close={() => !notifBusy && setNotifOpen(false)}>
          <div className="report-stack">
            <div className="report-actions">
              <Button
                variant={notifFilter === 'all' ? 'primary' : 'secondary'}
                aria-pressed={notifFilter === 'all'}
                onClick={() => setNotifFilter('all')}
              >
                All ({notifications.length})
              </Button>
              <Button
                variant={notifFilter === 'unread' ? 'primary' : 'secondary'}
                aria-pressed={notifFilter === 'unread'}
                onClick={() => setNotifFilter('unread')}
              >
                Unread ({unreadNotifs})
              </Button>
              {notifications.length > 0 && (
                <Button
                  variant="danger"
                  disabled={notifBusy}
                  onClick={() =>
                    handleNotifAction(() =>
                      api('notifications?email=' + encodeURIComponent(student.useremail), 'DELETE'),
                    )
                  }
                >
                  Clear all
                </Button>
              )}
            </div>
            {unreadChats > 0 && (
              <Notice>
                You have {unreadChats} unread chat message{unreadChats === 1 ? '' : 's'}.{' '}
                <Link to={routes.chat} onClick={() => setNotifOpen(false)}>
                  Open messages
                </Link>
              </Notice>
            )}
            {notifError && <ErrorState>{notifError}</ErrorState>}
            {visibleNotifs.length ? (
              <div className="notif-list">
                {visibleNotifs.map(n => (
                  <div className={`row ${!n.read ? 'row-unread' : ''}`.trim()} key={n.id}>
                    <div className="row-main">
                      <div className="row-title-line">
                        <Badge tone={n.read ? 'neutral' : 'warning'}>{n.read ? 'Read' : 'Unread'}</Badge>
                        {(n.date || n.timestamp) && (
                          <small>{n.date || new Date(n.timestamp!).toLocaleString()}</small>
                        )}
                      </div>
                      <p className="notif-text">{n.message}</p>
                    </div>
                    <div className="report-actions">
                      {n.chatId && (
                        <Link
                          className="action action-primary"
                          to={routes.chat + '?chatId=' + encodeURIComponent(n.chatId)}
                          onClick={() => {
                            if (!n.read) {
                              void handleNotifAction(() =>
                                api('notifications/' + encodeURIComponent(n.id) + '/read', 'PATCH'),
                              )
                            }
                            setNotifOpen(false)
                          }}
                        >
                          Open chat
                        </Link>
                      )}
                      {n.itemId && (
                        <Link
                          className="action"
                          to={routes.matches + '?id=' + encodeURIComponent(n.itemId)}
                          onClick={() => setNotifOpen(false)}
                        >
                          View matches
                        </Link>
                      )}
                      {!n.read && (
                        <Button
                          disabled={notifBusy}
                          onClick={() =>
                            handleNotifAction(() =>
                              api('notifications/' + encodeURIComponent(n.id) + '/read', 'PATCH'),
                            )
                          }
                        >
                          Mark read
                        </Button>
                      )}
                      <Button
                        disabled={notifBusy}
                        onClick={() =>
                          handleNotifAction(() =>
                            api('notifications/' + encodeURIComponent(n.id), 'DELETE'),
                          )
                        }
                      >
                        Dismiss
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState>
                {notifFilter === 'unread' ? 'No unread notifications.' : 'No notifications yet.'}
              </EmptyState>
            )}
            <Link to={routes.dashboard + '#notifications-section'} onClick={() => setNotifOpen(false)}>
              Open full notification center in Dashboard
            </Link>
          </div>
        </Modal>
      )}

    </div>
  )
}
