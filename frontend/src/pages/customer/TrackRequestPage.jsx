import { Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { StatusBadge } from '../../components/StatusBadge.jsx'
import { StatusTimeline } from '../../components/StatusTimeline.jsx'
import { trackByReference } from '../../services/statusService.js'
import '../../styles/auth.css'
import '../../styles/catalogue.css'
import { getApiErrorMessage } from '../../utils/error.js'

function formatUpdatedAt(value) {
  if (!value) {
    return ''
  }
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString()
}

export function TrackRequestPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialRef = (searchParams.get('ref') ?? '').trim().toUpperCase()

  const [referenceInput, setReferenceInput] = useState(initialRef)
  const [trackingResult, setTrackingResult] = useState(null)
  const [loading, setLoading] = useState(() => Boolean(initialRef))
  const [error, setError] = useState('')
  const [refreshTick, setRefreshTick] = useState(0)

  useEffect(() => {
    if (!initialRef) {
      return undefined
    }

    let cancelled = false

    trackByReference(initialRef)
      .then((data) => {
        if (!cancelled) {
          setTrackingResult(data)
          setError('')
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setTrackingResult(null)
          if (err?.response?.status === 404) {
            setError(`No repair request found for reference "${initialRef}".`)
          } else {
            setError(
              getApiErrorMessage(err, 'Unable to fetch repair tracking status.'),
            )
          }
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [initialRef, refreshTick])

  function handleSubmit(event) {
    event.preventDefault()
    const cleaned = referenceInput.trim().toUpperCase()
    if (!cleaned) {
      setError('Please enter your repair reference number (e.g. FX-2026-0001).')
      setTrackingResult(null)
      return
    }
    setLoading(true)
    setError('')
    if (cleaned === initialRef) {
      setRefreshTick((tick) => tick + 1)
    } else {
      setSearchParams({ ref: cleaned }, { replace: true })
    }
  }

  return (
    <section className="track-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Track Your Repair</h1>
          <p className="page-subtitle">
            Enter your reference number to check your device&apos;s live status and history.
          </p>
        </div>
      </div>

      <form className="track-search-form" onSubmit={handleSubmit} noValidate>
        <input
          type="text"
          className="track-input"
          aria-label="Repair reference number"
          value={referenceInput}
          onChange={(event) => setReferenceInput(event.target.value)}
          placeholder="FX-2026-0001"
        />
        <button type="submit" className="btn btn--primary" disabled={loading}>
          <Search size={16} aria-hidden="true" />
          <span>{loading ? 'Searching...' : 'Track'}</span>
        </button>
      </form>

      {error && (
        <div className="form-alert form-alert--error" role="alert">
          {error}
        </div>
      )}

      {trackingResult && (
        <article className="track-card">
          <div className="track-card-header">
            <div>
              <h2 className="track-ref">{trackingResult.reference_number}</h2>
              <span className="track-meta">
                Last updated: {formatUpdatedAt(trackingResult.status_updated_at)}
              </span>
            </div>
            <StatusBadge status={trackingResult.current_status} />
          </div>

          <div className="track-device-grid">
            <div>
              <span className="track-device-label">Device Type</span>
              <span className="track-device-value">
                {trackingResult.device_type}
              </span>
            </div>
            <div>
              <span className="track-device-label">Brand</span>
              <span className="track-device-value">
                {trackingResult.device_brand}
              </span>
            </div>
            <div>
              <span className="track-device-label">Model</span>
              <span className="track-device-value">
                {trackingResult.device_model}
              </span>
            </div>
          </div>

          <h3 className="track-section-title">Status History</h3>
          <StatusTimeline entries={trackingResult.statuses} />
        </article>
      )}
    </section>
  )
}
