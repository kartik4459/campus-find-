import { useState } from 'react'
import { MapPin, Pin, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react'
import map from '../../assets/map2.jpg'
import { Badge, Button, Card, EmptyState, Input, Modal, SearchField, Select } from '../../components/ui'
import { campusPins } from './campusPins'

export function CampusMap() {
  const [pins, setPins] = useState(campusPins)
  const [zoom, setZoom] = useState(1)
  const [query, search] = useState('')
  const [category, filter] = useState('')
  const [status, setStatus] = useState('')
  const [placing, place] = useState(false)
  const [cursor, setCursor] = useState({ x: 50, y: 50 })
  const [point, setPoint] = useState<{ x: number; y: number } | null>(null)
  const [selected, select] = useState<(typeof pins)[number] | null>(null)

  const visible = pins.filter(
    p =>
      (!category || p.category === category) &&
      (!status || status === p.status) &&
      [p.name, p.description, p.location].join(' ').toLowerCase().includes(query.toLowerCase()),
  )

  return (
    <div className="map-split-grid">
      <Card>
        <header>
          <h2>Reported map items</h2>
          <Badge>{visible.length} items</Badge>
        </header>
        <div className="report-filters">
          <SearchField
            label="Search map pins"
            placeholder="Search pins or locations"
            value={query}
            onChange={e => search(e.target.value)}
          />
          <Select aria-label="Map category" value={category} onChange={e => filter(e.target.value)}>
            <option value="">All categories</option>
            {[...new Set(pins.map(p => p.category))].map(c => (
              <option key={c}>{c}</option>
            ))}
          </Select>
          <Select aria-label="Map report type" value={status} onChange={e => setStatus(e.target.value)}>
            <option value="">Lost and found</option>
            <option value="lost">Lost</option>
            <option value="found">Found</option>
          </Select>
        </div>

        {visible.length ? (
          <div className="map-pin-list">
            {visible.map(p => (
              <button
                key={p.id}
                type="button"
                className={`map-pin-item ${p.status === 'lost' ? 'pin-lost' : 'pin-found'}`}
                onClick={() => select(p)}
              >
                <div className="row-title-line">
                  <strong>{p.name}</strong>
                  <Badge tone={p.status === 'lost' ? 'lost' : 'found'}>{p.status}</Badge>
                </div>
                <small>
                  {p.category} · {p.location} · {p.date}
                </small>
              </button>
            ))}
          </div>
        ) : (
          <EmptyState>No map pins match your filters.</EmptyState>
        )}
      </Card>

      <Card>
        <header>
          <div>
            <h2>
              <MapPin size={18} aria-hidden="true" /> Campus Map
            </h2>
            <small className="chat-meta">
              {placing
                ? 'Click the map or use the arrow keys and Enter to place a found-item pin.'
                : 'Click a pin for details or zoom to explore zones.'}
            </small>
          </div>
          <div className="report-actions">
            <Button
              variant={placing ? 'danger' : 'found'}
              aria-pressed={placing}
              onClick={() => {
                setCursor({ x: 50, y: 50 })
                place(!placing)
              }}
            >
              {placing ? 'Cancel pin' : 'Place a found-item pin'}
            </Button>
          </div>
        </header>

        <div className="map-legend">
          <span>
            <span className="legend-dot legend-found" />
            Found &amp; Awaiting Pickup
          </span>
          <span>
            <span className="legend-dot legend-lost" />
            Reported Lost
          </span>
          <div className="report-actions" style={{ marginLeft: 'auto' }}>
            <Button aria-label="Zoom out" disabled={zoom <= 1} onClick={() => setZoom(zoom - 0.5)}>
              <ZoomOut size={15} aria-hidden="true" />
            </Button>
            <Button onClick={() => setZoom(1)}>
              <RotateCcw size={14} aria-hidden="true" /> Reset
            </Button>
            <Button aria-label="Zoom in" disabled={zoom >= 3} onClick={() => setZoom(zoom + 0.5)}>
              <ZoomIn size={15} aria-hidden="true" />
            </Button>
          </div>
        </div>

        <div className="map-scroll" tabIndex={0} aria-label="Scrollable campus map">
          <div className="pin-layer" style={{ width: zoom * 100 + '%' }}>
            <img src={map} alt="Campus map" />
            {placing && (
              <button
                className="placement"
                aria-label={`Choose pin position, ${cursor.x}% across and ${cursor.y}% down`}
                onKeyDown={event => {
                  const offsets: Record<string, [number, number]> = {
                    ArrowLeft: [-5, 0],
                    ArrowRight: [5, 0],
                    ArrowUp: [0, -5],
                    ArrowDown: [0, 5],
                  }
                  const offset = offsets[event.key]
                  if (!offset) return
                  event.preventDefault()
                  setCursor(current => ({
                    x: Math.min(95, Math.max(5, current.x + offset[0])),
                    y: Math.min(95, Math.max(5, current.y + offset[1])),
                  }))
                }}
                onClick={e => {
                  const r = e.currentTarget.getBoundingClientRect()
                  setPoint(
                    e.detail
                      ? { x: (100 * (e.clientX - r.left)) / r.width, y: (100 * (e.clientY - r.top)) / r.height }
                      : cursor,
                  )
                }}
              >
                <span className="map-pin pin-found" style={{ left: cursor.x + '%', top: cursor.y + '%' }}>
                  <Pin size={14} aria-hidden="true" />
                </span>
              </button>
            )}
            {!placing &&
              visible.map(p => (
                <button
                  className={`map-pin ${p.status === 'lost' ? 'pin-lost' : 'pin-found'}`}
                  style={{ left: p.x + '%', top: p.y + '%' }}
                  key={p.id}
                  aria-label={p.name}
                  onClick={() => select(p)}
                >
                  <Pin size={14} />
                </button>
              ))}
          </div>
        </div>
      </Card>

      {selected && (
        <Modal title={selected.name} close={() => select(null)}>
          <div className="report-stack">
            <div className="row-title-line">
              <Badge tone={selected.status === 'lost' ? 'lost' : 'found'}>{selected.status}</Badge>
              <Badge>{selected.category}</Badge>
              <small>{selected.location}</small>
            </div>
            <p>{selected.description}</p>
            <small>
              Reported by {selected.reportedBy} · {selected.date}
            </small>
          </div>
        </Modal>
      )}

      {point && (
        <Modal title="Found-item map pin" close={() => setPoint(null)}>
          <form
            className="report-stack"
            onSubmit={e => {
              e.preventDefault()
              const data = new FormData(e.currentTarget)
              const item = {
                ...point,
                id: Date.now(),
                name: String(data.get('name')),
                description: String(data.get('description')),
                location: String(data.get('location')),
                category: String(data.get('category')),
                status: 'found',
                reportedBy: 'You',
                date: new Date().toLocaleDateString(),
              }
              setPins([...pins, item])
              setPoint(null)
              place(false)
              search('')
              filter('')
              setStatus('found')
              select(item)
            }}
          >
            {['name', 'category', 'location', 'description'].map(k => (
              <label key={k}>
                {k.charAt(0).toUpperCase() + k.slice(1)}
                <Input required name={k} />
              </label>
            ))}
            <Button variant="primary" type="submit">
              Save pin
            </Button>
          </form>
        </Modal>
      )}
    </div>
  )
}
