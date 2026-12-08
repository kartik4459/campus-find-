import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Bell,
  Menu,
  MessagesSquare,
  Moon,
  Shield,
  Sun,
  User,
  Zap,
} from 'lucide-react'
import { listAccounts, updateAccount } from '../api/accounts'
import { api } from '../api/core'
import type { Conversation } from '../api/conversations'
import { currentStudent, isAdminEmail, logout, saveSession, type Student } from '../app/session'
import { navigation, routes } from '../app/routes'
import { currentTheme, toggleTheme, type ThemeMode } from '../app/theme'
import logoImg from '../assets/campusfind-logo.png'
import { Badge, Button, EmptyState, ErrorState, FormField, Input, Modal, Notice, Select } from '../components/ui'
import { departments } from '../pages/Auth'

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
  onSelect,
  unreadChats = 0,
  compact = false,
}: {
  onSelect?: () => void
  unreadChats?: number
  compact?: boolean
}) {
  const student = currentStudent()
  const links: { to: string; label: string; icon: typeof Zap; admin?: boolean }[] = [...navigation]
  if (student) links.push({ to: routes.chat, label: 'Messages', icon: MessagesSquare })
  if (student?.isAdmin) links.push({ to: routes.admin, label: 'Admin', icon: Shield, admin: true })

  return (
    <nav aria-label={compact ? 'Top navigation' : 'Campus navigation'} className={compact ? 'top-nav-links' : 'drawer-nav-links'}>
      {links.map(({ to, label, icon: Icon, admin }) => (
        <NavLink
          key={to}
          end={to === routes.home}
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
  return (
    <aside className="sidebar">
      <Brand />
      <Navigation unreadChats={unreadChats} />
    </aside>
  )
}

export function AppLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [notifFilter, setNotifFilter] = useState<'all' | 'unread'>('all')
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [unreadChats, setUnreadChats] = useState(0)
  const [notifBusy, setNotifBusy] = useState(false)
  const [notifError, setNotifError] = useState('')
  const [theme, setTheme] = useState<ThemeMode>(() => currentTheme())
  const { pathname, state } = useLocation()
  const navigate = useNavigate()
  const [, sync] = useState(0)

  useEffect(() => {
    const update = () => sync(n => n + 1)
    const syncTheme = () => setTheme(currentTheme())
    window.addEventListener('storage', update)
    window.addEventListener('campus-session', update)
    window.addEventListener('campus-theme', syncTheme)
    return () => {
      window.removeEventListener('storage', update)
      window.removeEventListener('campus-session', update)
      window.removeEventListener('campus-theme', syncTheme)
    }
  }, [])

  const student = currentStudent()
  const studentEmail = student?.useremail || ''

  // Verify active session against backend users
  useEffect(() => {
    if (!studentEmail) return
    const controller = new AbortController()
    listAccounts(controller.signal)
      .then(({ users }) => {
        if (controller.signal.aborted) return
        const match = users.find(u => u.useremail?.trim().toLowerCase() === studentEmail)
        if (!match) {
          logout('Your account is no longer active. Please sign in again.')
          return
        }
        if (match.banned) {
          logout('This account has been suspended. Contact an administrator.')
          return
        }
        const resolvedAdmin = Boolean(match.isAdmin) || isAdminEmail(studentEmail)
        if (
          match.username !== student?.username ||
          match.contactPhone !== student?.contactPhone ||
          match.studentId !== student?.studentId ||
          match.department !== student?.department ||
          resolvedAdmin !== Boolean(student?.isAdmin)
        ) {
          saveSession({
            username: match.username,
            useremail: studentEmail,
            contactPhone: match.contactPhone,
            studentId: match.studentId,
            department: match.department,
            isAdmin: resolvedAdmin,
          })
        }
      })
      .catch(() => {
        /* Keep cached session if backend is temporarily unreachable */
      })
    return () => controller.abort()
  }, [studentEmail, pathname])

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
              aria-label="Open navigation"
              aria-haspopup="dialog"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(true)}
            >
              <Menu size={20} aria-hidden="true" />
            </Button>
            <Brand />
          </div>

          <div className="navbar-center">
            <Navigation compact unreadChats={unreadChats} />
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
                <Button className="profile-trigger" onClick={() => setProfileOpen(true)}>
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

      <main id="content" className="app-main" tabIndex={-1}>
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
            <Navigation unreadChats={unreadChats} onSelect={() => setDrawerOpen(false)} />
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
                onClick={() => setNotifFilter('all')}
              >
                All ({notifications.length})
              </Button>
              <Button
                variant={notifFilter === 'unread' ? 'primary' : 'secondary'}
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

      {profileOpen && student && (
        <ProfileModal
          student={student}
          close={() => setProfileOpen(false)}
          onSwitchAccount={() => {
            setProfileOpen(false)
            navigate(routes.login)
          }}
          onSignOut={() => {
            setProfileOpen(false)
            logout()
            navigate(routes.home, { replace: true })
          }}
        />
      )}
    </div>
  )
}

function ProfileModal({
  student,
  close,
  onSwitchAccount,
  onSignOut,
}: {
  student: Student
  close: () => void
  onSwitchAccount: () => void
  onSignOut: () => void
}) {
  const [name, setName] = useState(student.username)
  const [phone, setPhone] = useState(student.contactPhone || '')
  const [department, setDepartment] = useState(student.department || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  async function saveProfile(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    const trimmedName = name.trim()
    const trimmedPhone = phone.trim()
    if (trimmedName.length < 2) {
      setError('Full name must be at least 2 characters.')
      return
    }
    if (trimmedPhone && !/^\+?[0-9\s-]{8,}$/.test(trimmedPhone)) {
      setError('Enter a valid phone number with at least 8 digits.')
      return
    }
    setBusy(true)
    setError('')
    setSaved(false)
    try {
      const { user } = await updateAccount({
        useremail: student.useremail,
        username: trimmedName,
        contactPhone: trimmedPhone,
        department: department || student.department,
      })
      saveSession({
        username: user.username || trimmedName,
        useremail: student.useremail,
        contactPhone: user.contactPhone ?? trimmedPhone,
        studentId: user.studentId || student.studentId,
        department: user.department || department,
        isAdmin: student.isAdmin,
      })
      setSaved(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update profile.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title="Campus account" close={() => !busy && close()}>
      <div className="report-stack">
        <div className="profile-summary">
          <span className="avatar-chip avatar-lg" aria-hidden="true">
            <User size={18} />
          </span>
          <div>
            <strong>{student.username}</strong>
            <small>{student.useremail}</small>
            <div className="report-actions">
              <Badge tone={student.isAdmin ? 'warning' : 'found'}>
                {student.isAdmin ? 'Administrator' : 'Student'}
              </Badge>
              {student.studentId && <Badge>{student.studentId}</Badge>}
            </div>
          </div>
        </div>
        <form className="report-stack" onSubmit={saveProfile}>
          <FormField id="profile-name" label="Full name">
            <Input
              id="profile-name"
              required
              minLength={2}
              value={name}
              onChange={e => setName(e.target.value)}
            />
          </FormField>
          <FormField id="profile-phone" label="Contact phone">
            <Input
              id="profile-phone"
              type="tel"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
            />
          </FormField>
          <FormField id="profile-dept" label="Department / course">
            <Select id="profile-dept" value={department} onChange={e => setDepartment(e.target.value)}>
              <option value="">Select department</option>
              {departments.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
          </FormField>
          {error && <ErrorState>{error}</ErrorState>}
          {saved && <Notice>Profile updated.</Notice>}
          <div className="report-actions">
            <Button variant="primary" type="submit" disabled={busy}>
              {busy ? 'Saving…' : 'Save profile'}
            </Button>
            <Button disabled={busy} onClick={onSwitchAccount}>
              Switch account
            </Button>
            <Button variant="danger" disabled={busy} onClick={onSignOut}>
              Sign out
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  )
}

export function PageLayout({
  title,
  subtitle,
  children,
  actions,
}: {
  title: string
  subtitle?: string
  children: ReactNode
  actions?: ReactNode
}) {
  return (
    <article className="page">
      <header className="page-heading">
        <div className="page-heading-text">
          <h1>{title}</h1>
          {subtitle && <p className="page-subtitle">{subtitle}</p>}
        </div>
        {actions && <div className="page-heading-actions">{actions}</div>}
      </header>
      {children}
    </article>
  )
}
