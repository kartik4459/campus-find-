import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, KeyRound, LogOut, Pencil, ShieldCheck, UserRound } from 'lucide-react'
import { useAuth } from '../app/AuthContext'
import { routes } from '../app/routes'
import { Button, Card, LoadingState, Modal, Notice } from '../components/ui'
import { PageLayout } from '../layouts/PageLayout'

export function AccountSettings() {
  const { user, loading, logout } = useAuth()
  const [confirmLogout, setConfirmLogout] = useState(false)
  const navigate = useNavigate()

  function confirmSignOut() {
    logout()
    setConfirmLogout(false)
    navigate(routes.home, {
      replace: true,
      state: { notice: 'You have been signed out.' },
    })
  }

  return (
    <PageLayout
      title="Account settings"
      subtitle="Manage your CampusFind profile, password recovery, and sign-in session."
    >
      {loading ? (
        <LoadingState>Loading account settings…</LoadingState>
      ) : !user ? (
        <Notice error>
          You’re signed out. <Link to={routes.login}>Sign in</Link> to manage your account settings.
        </Notice>
      ) : (
        <div className="settings-page-stack">
          <Card className="settings-card">
            <div className="settings-card-icon" aria-hidden="true"><UserRound size={19} /></div>
            <div className="settings-card-copy">
              <h2>Profile information</h2>
              <p>Update your name, contact phone, and department or course.</p>
              <small>{user.username} · {user.useremail}</small>
            </div>
            <Link className="action action-ghost settings-card-action" to={routes.profile}>
              <Pencil size={15} aria-hidden="true" /> Edit profile <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </Card>

          <Card className="settings-card">
            <div className="settings-card-icon" aria-hidden="true"><KeyRound size={19} /></div>
            <div className="settings-card-copy">
              <h2>Password</h2>
              <p>Direct password changes aren’t available in the current account API.</p>
              <small>Request a password reset to set a new password.</small>
            </div>
            <Link className="action action-ghost settings-card-action" to={routes.forgotPassword}>
              Reset password <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </Card>

          <Card className="settings-card settings-session-card">
            <div className="settings-card-icon" aria-hidden="true"><ShieldCheck size={19} /></div>
            <div className="settings-card-copy">
              <h2>Sign out</h2>
              <p>End your CampusFind session on this browser.</p>
            </div>
            <Button variant="danger" className="settings-card-action" onClick={() => setConfirmLogout(true)}>
              <LogOut size={16} aria-hidden="true" /> Sign out
            </Button>
          </Card>
        </div>
      )}

      {confirmLogout && (
        <Modal title="Sign out of CampusFind?" close={() => setConfirmLogout(false)}>
          <div className="report-stack">
            <p>You’ll need to sign in again to access your reports, messages, and account settings.</p>
            <div className="profile-form-actions">
              <Button variant="danger" onClick={confirmSignOut}>
                <LogOut size={16} aria-hidden="true" /> Sign out
              </Button>
              <Button onClick={() => setConfirmLogout(false)}>Cancel</Button>
            </div>
          </div>
        </Modal>
      )}
    </PageLayout>
  )
}
