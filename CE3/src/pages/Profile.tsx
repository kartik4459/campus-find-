import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { BadgeCheck, GraduationCap, Mail, Pencil, Save, UserRound, X } from 'lucide-react'
import { updateAccount } from '../api/accounts'
import { useAuth } from '../app/AuthContext'
import { departments } from '../app/departments'
import { routes } from '../app/routes'
import { Badge, Button, Card, ErrorState, FormField, Input, LoadingState, Notice, Select } from '../components/ui'
import { PageLayout } from '../layouts/PageLayout'

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .map(part => part[0] || '')
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'U'
}

export function Profile() {
  const { user, loading, updateUser } = useAuth()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [department, setDepartment] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; phone?: string }>({})
  const [saved, setSaved] = useState(false)

  function beginEditing() {
    if (!user) return
    setName(user.username)
    setPhone(user.contactPhone || '')
    setDepartment(user.department || '')
    setFieldErrors({})
    setError('')
    setSaved(false)
    setEditing(true)
  }

  function cancelEditing() {
    if (busy) return
    setEditing(false)
    setFieldErrors({})
    setError('')
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user || busy) return

    const trimmedName = name.trim()
    const trimmedPhone = phone.trim()
    const nextErrors = {
      name: trimmedName.length < 2 ? 'Enter a full name with at least 2 characters.' : undefined,
      phone:
        trimmedPhone && !/^\+?[0-9\s-]{8,}$/.test(trimmedPhone)
          ? 'Enter a valid phone number with at least 8 digits.'
          : undefined,
    }
    setFieldErrors(nextErrors)
    setError('')
    setSaved(false)
    if (nextErrors.name || nextErrors.phone) return

    setBusy(true)
    try {
      const response = await updateAccount({
        useremail: user.useremail,
        username: trimmedName,
        contactPhone: trimmedPhone,
        department,
      })
      const updatedUser = {
        ...user,
        username: response.user.username || trimmedName,
        contactPhone: response.user.contactPhone ?? trimmedPhone,
        department: response.user.department ?? department,
      }
      updateUser(updatedUser)
      setName(updatedUser.username)
      setPhone(updatedUser.contactPhone || '')
      setDepartment(updatedUser.department || '')
      setEditing(false)
      setSaved(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your profile. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <PageLayout
      title="My profile"
      subtitle="View and update the information connected to your CampusFind account."
      actions={user ? (
        <div className="profile-page-actions">
          {!editing && (
            <Button variant="primary" onClick={beginEditing}>
              <Pencil size={16} aria-hidden="true" /> Edit profile
            </Button>
          )}
          <Link className="action action-ghost" to={routes.settings}>Account settings</Link>
        </div>
      ) : undefined}
    >
      {loading ? (
        <LoadingState>Loading your profile…</LoadingState>
      ) : !user ? (
        <Notice error>
          You’re signed out. <Link to={routes.login}>Sign in</Link> to view your profile.
        </Notice>
      ) : (
        <div className="profile-page-stack">
          <Card className="profile-page-card">
            <header className="profile-page-hero">
              <div className="profile-page-avatar" aria-hidden="true">{initials(user.username)}</div>
              <div className="profile-page-identity">
                <p className="eyebrow">CampusFind account</p>
                <h2>{user.username}</h2>
                <span><Mail size={15} aria-hidden="true" /> {user.useremail}</span>
              </div>
              <Badge tone={user.isAdmin ? 'warning' : 'found'}>
                {user.isAdmin ? 'Administrator' : 'Student'}
              </Badge>
            </header>

            {editing ? (
              <form className="profile-edit-form" onSubmit={saveProfile} noValidate>
                <div className="profile-form-grid">
                  <FormField id="profile-full-name" label="Full name" error={fieldErrors.name}>
                    <Input
                      id="profile-full-name"
                      autoComplete="name"
                      value={name}
                      onChange={event => {
                        const value = event.target.value
                        setName(value)
                        if (fieldErrors.name) {
                          setFieldErrors(current => ({
                            ...current,
                            name: value.trim().length < 2
                              ? 'Enter a full name with at least 2 characters.'
                              : undefined,
                          }))
                        }
                      }}
                      aria-invalid={Boolean(fieldErrors.name)}
                      aria-describedby={fieldErrors.name ? 'profile-full-name-error' : undefined}
                      disabled={busy}
                      required
                    />
                  </FormField>
                  <FormField id="profile-email" label="Email address">
                    <Input id="profile-email" type="email" value={user.useremail} readOnly />
                  </FormField>
                  <FormField id="profile-phone" label="Contact phone" error={fieldErrors.phone}>
                    <Input
                      id="profile-phone"
                      type="tel"
                      autoComplete="tel"
                      placeholder="+91 98765 43210"
                      value={phone}
                      onChange={event => {
                        const value = event.target.value
                        setPhone(value)
                        if (fieldErrors.phone) {
                          setFieldErrors(current => ({
                            ...current,
                            phone: value.trim() && !/^\+?[0-9\s-]{8,}$/.test(value.trim())
                              ? 'Enter a valid phone number with at least 8 digits.'
                              : undefined,
                          }))
                        }
                      }}
                      aria-invalid={Boolean(fieldErrors.phone)}
                      aria-describedby={fieldErrors.phone ? 'profile-phone-error' : undefined}
                      disabled={busy}
                    />
                  </FormField>
                  <FormField id="profile-department" label="Department / course">
                    <Select
                      id="profile-department"
                      value={department}
                      onChange={event => setDepartment(event.target.value)}
                      disabled={busy}
                    >
                      <option value="">Select department</option>
                      {department && !departments.some(([value]) => value === department) && (
                        <option value={department}>{department}</option>
                      )}
                      {departments.map(([value, label]) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                    </Select>
                  </FormField>
                </div>
                {error && <ErrorState>{error}</ErrorState>}
                <div className="profile-form-actions">
                  <Button variant="primary" type="submit" disabled={busy} aria-busy={busy}>
                    <Save size={16} aria-hidden="true" /> {busy ? 'Saving…' : 'Save changes'}
                  </Button>
                  <Button onClick={cancelEditing} disabled={busy}>
                    <X size={16} aria-hidden="true" /> Cancel
                  </Button>
                </div>
              </form>
            ) : (
              <>
                {saved && <Notice>Profile updated.</Notice>}
                <div className="profile-details-grid">
                  <div className="profile-detail-item">
                    <span><Mail size={16} aria-hidden="true" /> Email address</span>
                    <strong>{user.useremail}</strong>
                  </div>
                  <div className="profile-detail-item">
                    <span><GraduationCap size={17} aria-hidden="true" /> Student ID</span>
                    <strong>{user.studentId || 'Not added'}</strong>
                  </div>
                  <div className="profile-detail-item">
                    <span><BadgeCheck size={16} aria-hidden="true" /> Department / course</span>
                    <strong>{user.department || 'Not added'}</strong>
                  </div>
                  <div className="profile-detail-item">
                    <span><UserRound size={16} aria-hidden="true" /> Contact phone</span>
                    <strong>{user.contactPhone || 'Not added'}</strong>
                  </div>
                </div>
              </>
            )}
          </Card>
        </div>
      )}
    </PageLayout>
  )
}
