import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { PageLayout } from '../layouts/AppLayout'
import { Badge, Button, Card, FormField, Input, ErrorState, Textarea } from '../components/ui'
import { useAuth } from '../app/AuthContext'
import { SignInPrompt } from './Dashboard'
import { routes } from '../app/routes'
import { api } from '../api/core'
import { extractImageFeatures, getDefaultImage } from '../features/reports/image'

const choices = {
  category: ['Electronics', 'Bags', 'Wallets', 'ID Cards', 'Keys', 'Books', 'Clothing', 'Accessories'],
  color: ['Black', 'White', 'Blue', 'Red', 'Green', 'Yellow', 'Brown', 'Grey'],
  zone: ['Library', 'Main Block', 'Cafeteria', 'Hostel', 'Sports Complex', 'Parking', 'Auditorium', 'Laboratory', 'Admin Block'],
}
const steps = ['Item overview', 'Item details', 'Location & date', 'Add photo', 'Review & submit']
const initial = { itemName: '', category: '', color: '', zone: '', date: '', description: '', hiddenDetails: '', contactPhone: '' }

function validateStep(step: number, fields: typeof initial): string | undefined {
  if (step === 0) {
    if (fields.itemName.trim().length < 3) return 'Enter an item name with at least 3 characters.'
    if (!fields.category.trim()) return 'Enter an item category.'
  }
  if (step === 1) {
    if (!fields.color.trim()) return 'Enter the primary color.'
    if (fields.description.trim().length < 10) return 'Enter a description with at least 10 characters.'
  }
  if (step === 2 && !fields.zone.trim()) return 'Enter a campus location.'
}

export function ReportForm() {
  const [params] = useSearchParams()
  const type = params.get('type') === 'found' ? 'found' : 'lost'
  return <Wizard type={type} key={type} />
}

function Wizard({ type }: { type: 'lost' | 'found' }) {
  const { user } = useAuth()
  const [fields, setFields] = useState(initial)
  const [step, setStep] = useState(0)
  const [image, setImage] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [id] = useState(() => 'REP-' + crypto.randomUUID())
  const navigate = useNavigate()
  const photoInput = useRef<HTMLInputElement>(null)

  function field(key: keyof typeof initial, label: string, options: React.InputHTMLAttributes<HTMLInputElement> = {}) {
    const values = choices[key as keyof typeof choices]
    return (
      <FormField id={key} label={label}>
        <Input
          id={key}
          required
          value={fields[key]}
          onChange={e => {
            setFields(current => ({ ...current, [key]: e.target.value }))
            if (error) setError('')
          }}
          list={values ? key + '-options' : undefined}
          {...options}
        />
        {values && (
          <datalist id={key + '-options'}>
            {values.map(v => (
              <option key={v} value={v} />
            ))}
          </datalist>
        )}
      </FormField>
    )
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!user || busy) return
    setError('')
    const validationError = validateStep(step, fields)
    if (validationError) {
      setError(validationError)
      return
    }
    if (step < steps.length - 1) {
      setStep(step + 1)
      return
    }
    setBusy(true)
    try {
      const { report } = await api<{ report: { id: string } }>('reports', 'POST', {
        ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v.trim()])),
        id,
        type,
        postedBy: user.username,
        postedByEmail: user.useremail,
        contactName: user.username,
        contactEmail: user.useremail,
        contactPhone: fields.contactPhone.trim() || user.contactPhone || '',
        image: image || getDefaultImage(fields.category),
        imageFeatures: image ? await extractImageFeatures(image) : null,
        status: 'Searching',
      })
      navigate(routes.matches + '?id=' + encodeURIComponent(report.id), {
        state: { notice: 'Your report was submitted. Possible matches are shown below.' },
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save report.')
    } finally {
      setBusy(false)
    }
  }

  function goToStep(next: number) {
    setError('')
    setStep(next)
  }

  function clearPhotoInput() {
    if (photoInput.current) photoInput.current.value = ''
  }

  function upload(file?: File) {
    if (!file || busy) return
    setError('')
    if (!file.type.startsWith('image/')) {
      clearPhotoInput()
      setError('Choose an image file.')
      return
    }

    const reader = new FileReader()
    setBusy(true)
    const rejectPhoto = () => {
      clearPhotoInput()
      setError('Unable to preview this image. Choose another photo.')
      setBusy(false)
    }
    reader.onload = async () => {
      const source = String(reader.result)
      const preview = new Image()
      preview.src = source
      try {
        await preview.decode()
        setImage(source)
        setBusy(false)
      } catch {
        rejectPhoto()
      }
    }
    reader.onerror = rejectPhoto
    reader.readAsDataURL(file)
  }

  const today = new Date()
  const localDate = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0'),
  ].join('-')

  return (
    <PageLayout
      title={`Submit ${type === 'found' ? 'Found' : 'Lost'} Item Report`}
      subtitle="Enter item details & upload an image so our matching algorithm can find probable matches."
    >
      <div className="wizard-container">
        {!user ? (
          <SignInPrompt />
        ) : (
          <Card>
            <header>
              <div className="row-title-line">
                <Badge tone={type}>{type === 'found' ? 'Found item' : 'Lost item'}</Badge>
                <h2>Step {step + 1} of 5 — {steps[step]}</h2>
              </div>
            </header>

            <div className="wizard-switch-banner">
              <div>
                <strong>{type === 'lost' ? 'Found something instead?' : 'Lost something instead?'}</strong>
                <div className="item-card-meta">
                  {type === 'lost'
                    ? 'Log a found item so the owner can verify and reclaim it.'
                    : 'File a lost item report to search campus matches.'}
                </div>
              </div>
              <Link
                className={`action ${type === 'lost' ? 'action-found' : 'action-lost'}`}
                to={routes.report + (type === 'lost' ? '?type=found' : '')}
              >
                {type === 'lost' ? 'I Found Something' : 'I Lost Something'}
              </Link>
            </div>

            <ol className="form-steps">
              {steps.map((s, i) => (
                <li key={s} aria-current={i === step ? 'step' : undefined}>
                  <Button disabled={busy || i > step} onClick={() => goToStep(i)}>
                    <strong>{i + 1}</strong>
                    <span>{s}</span>
                  </Button>
                </li>
              ))}
            </ol>

            <form className="report-stack" onSubmit={submit}>
              {step === 0 && (
                <>
                  {field('itemName', 'Item name', {
                    minLength: 3,
                    maxLength: 100,
                    placeholder: 'e.g. Black Leather Backpack, iPhone 14 Pro',
                  })}
                  {field('category', 'Category (select or enter your own)', {
                    placeholder: 'Select or type category…',
                  })}
                </>
              )}
              {step === 1 && (
                <>
                  {field('color', 'Primary color', { placeholder: 'e.g. Black, Blue, Silver' })}
                  <FormField id="description" label="Description">
                    <Textarea
                      id="description"
                      required
                      minLength={10}
                      maxLength={500}
                      value={fields.description}
                      onChange={e => {
                        setFields(current => ({ ...current, description: e.target.value }))
                        if (error) setError('')
                      }}
                      placeholder="Describe brand, markings, stickers, or distinguishing features…"
                    />
                  </FormField>
                  {type === 'lost' &&
                    field('hiddenDetails', 'Private identifying details (optional)', {
                      required: false,
                      placeholder: 'Hidden mark or contents only you know',
                    })}
                </>
              )}
              {step === 2 && (
                <>
                  {field('zone', 'Campus location', { placeholder: 'e.g. Library, Main Block' })}
                  {field('date', 'Date', { type: 'date', max: localDate })}
                  {field('contactPhone', 'Contact phone', {
                    type: 'tel',
                    required: false,
                    placeholder: user.contactPhone || '+91 98765 43210',
                  })}
                </>
              )}
              {step === 3 && (
                <>
                  <FormField id="photo" label="Item photo (optional)">
                    <input
                      ref={photoInput}
                      className="control"
                      id="photo"
                      type="file"
                      accept="image/*"
                      disabled={busy}
                      onChange={e => upload(e.target.files?.[0])}
                    />
                  </FormField>
                  {image && (
                    <div className="report-stack">
                      <img className="item-image" src={image} alt="Your upload" />
                      <Button
                        variant="danger"
                        disabled={busy}
                        onClick={() => {
                          setImage('')
                          clearPhotoInput()
                          setError('')
                        }}
                      >
                        Remove photo
                      </Button>
                    </div>
                  )}
                </>
              )}
              {step === 4 && (
                <div className="wizard-review-grid">
                  <div className="row-title-line">
                    <Badge tone={type}>{type}</Badge>
                    <h3>{fields.itemName}</h3>
                  </div>
                  <p>
                    <strong>Details:</strong> {fields.category} · {fields.color} · {fields.zone} ·{' '}
                    {fields.date}
                  </p>
                  <p>{fields.description}</p>
                  {image && <img className="item-image" src={image} alt="Report preview" />}
                  <small className="item-card-meta">
                    Reporting as {user.username} · {user.useremail}
                  </small>
                </div>
              )}
              {error && <ErrorState>{error}</ErrorState>}
              <div className="report-actions">
                <Button disabled={busy || !step} onClick={() => goToStep(step - 1)}>
                  Back
                </Button>
                <Button variant="primary" type="submit" disabled={busy}>
                  {busy ? 'Processing…' : step === 4 ? 'Submit report' : 'Continue'}
                </Button>
              </div>
            </form>
          </Card>
        )}
      </div>
    </PageLayout>
  )
}
