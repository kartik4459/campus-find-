import { lazy, Suspense } from 'react'
import { ForgotPassword } from './pages/ForgotPassword'
import { Login } from './pages/Login'
import { Signup } from './pages/Signup'
import { Profile } from './pages/Profile'
import { AccountSettings } from './pages/AccountSettings'
import { Matches } from './pages/Matches'
import { MyReports } from './pages/MyReports'
import { ReportForm } from './pages/ReportForm'
import { CampusDirectory } from './pages/CampusDirectory'
import { Dashboard } from './pages/Dashboard'
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AppLayout, PageLayout } from './layouts/AppLayout'
import { Directory, Overview } from './pages/Workspace'
import { legacyRoutes, routes } from './app/routes'
import { EmptyState, LoadingState } from './components/ui'
import { AuthProvider, useAuth } from './app/AuthContext'

const Admin = lazy(() => import('./pages/Admin').then(module => ({ default: module.Admin })))
const ChatPage = lazy(() => import('./pages/Chat').then(module => ({ default: module.ChatPage })))

function LegacyRedirect({ to, found }: { to: string; found: boolean }) {
  const { search, hash } = useLocation()
  const params = new URLSearchParams(search)
  if (found && !params.has('type')) params.set('type', 'found')
  return <Navigate replace to={{ pathname: to, search: params.toString(), hash }} />
}

export function Protected({ children, admin = false }: { children: React.ReactNode; admin?: boolean }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <LoadingState>Restoring your session…</LoadingState>
  if (!user) {
    return (
      <Navigate
        replace
        to={routes.login}
        state={{ from: location.pathname + location.search + location.hash }}
      />
    )
  }
  if (admin && !user.isAdmin) {
    return (
      <PageLayout title="Access restricted">
        <div className="report-stack">
          <EmptyState>
            Administrator permissions are required to access the Admin console.
          </EmptyState>
          <div className="report-actions">
            <Link className="action" to={routes.dashboard}>
              Return to dashboard
            </Link>
            <Link className="action" to={routes.home}>
              Return to home
            </Link>
          </div>
        </div>
      </PageLayout>
    )
  }
  return children
}

function Unavailable({ planned = false }: { planned?: boolean }) {
  return (
    <PageLayout title={planned ? 'Page awaiting migration' : 'Page unavailable'}>
      <div className="report-actions">
        <Link className="action action-primary" to={routes.home}>
          Return to home
        </Link>
        <Link className="action" to={routes.directory}>
          Explore reports
        </Link>
      </div>
    </PageLayout>
  )
}

// Contributors register completed screens here; only shipped screens enter navigation.
const screens = new Map<string, React.ReactNode>([
  [routes.login, <Login key="login" />],
  [routes.signup, <Signup key="signup" />],
  [routes.profile, <Profile key="profile" />],
  [routes.settings, <AccountSettings key="settings" />],
  [routes.forgotPassword, <ForgotPassword key="forgot-password" />],
  [
    routes.chat,
    <Protected>
      <Suspense fallback={<LoadingState>Loading messages?</LoadingState>}>
        <ChatPage />
      </Suspense>
    </Protected>,
  ],
  [
    routes.admin,
    <Protected admin>
      <Suspense fallback={<LoadingState>Loading the admin console?</LoadingState>}>
        <Admin />
      </Suspense>
    </Protected>,
  ],
  [routes.matches, <Matches />],
  [
    routes.mine,
    <Protected>
      <MyReports />
    </Protected>,
  ],
  [
    routes.report,
    <Protected>
      <ReportForm />
    </Protected>,
  ],
  [routes.map, <CampusDirectory />],
  [
    routes.dashboard,
    <Protected>
      <Dashboard />
    </Protected>,
  ],
  [routes.home, <Overview />],
  [routes.directory, <Directory />],
])

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <Routes>
          <Route element={<AppLayout />}>
            {Object.values(routes).map(path => (
              <Route key={path} path={path} element={screens.get(path) ?? <Unavailable planned />} />
            ))}
            {Object.entries(legacyRoutes).map(([alias, to]) => (
              <Route
                key={alias}
                path={alias}
                element={<LegacyRedirect to={to} found={alias === 'report-found.html'} />}
              />
            ))}
            <Route path="*" element={<Unavailable />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
