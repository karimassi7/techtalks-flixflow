import { ChevronRight, SearchX } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ReferenceTag } from '../../components/RepairProgress.jsx'
import { RepairTicket } from '../../components/RepairTicket.jsx'
import { StatusTimeline } from '../../components/StatusTimeline.jsx'
import { REFERENCE_EXAMPLE, TrackForm } from '../../components/TrackForm.jsx'
import { PageHeader } from '../../components/ui/Controls.jsx'
import { Alert, EmptyState, LoadingRegion, Skeleton } from '../../components/ui/Feedback.jsx'
import { useAuth } from '../../hooks/useAuth.js'
import { trackByReference } from '../../services/statusService.js'
import '../../styles/catalogue.css'
import '../../styles/requests.css'
import { getApiErrorMessage } from '../../utils/error.js'
import { formatDate } from '../../utils/format.js'
import { getRecentRequests } from '../../utils/recentRequests.js'

function TicketSkeleton() {
  return (
    <LoadingRegion label="Looking up your repair">
      <div className="panel ticket">
        <div className="ticket-head">
          <div className="ticket-id">
            <Skeleton width={220} height={34} />
            <Skeleton width={160} height={14} />
          </div>
          <Skeleton width={110} height={28} radius={999} />
        </div>
        <Skeleton height={36} />
      </div>
    </LoadingRegion>
  )
}

export function TrackRequestPage() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const reference = (searchParams.get('ref') ?? '').trim().toUpperCase()

  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(() => Boolean(reference))
  const [error, setError] = useState(null)
  const [refreshTick, setRefreshTick] = useState(0)

  const recent = user?.role === 'customer' ? getRecentRequests(user.id) : []

  useEffect(() => {
    if (!reference) {
      return undefined
    }
    let cancelled = false
    trackByReference(reference)
      .then((data) => {
        if (!cancelled) {
          setResult(data)
          setError(null)
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setResult(null)
          setError(
            err?.response?.status === 404
              ? { notFound: true }
              : { message: getApiErrorMessage(err, 'Check your connection and try again.') },
          )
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
  }, [reference, refreshTick])

  function search(cleaned) {
    setLoading(true)
    setError(null)
    if (cleaned === reference) {
      setRefreshTick((tick) => tick + 1)
    } else {
      setSearchParams({ ref: cleaned }, { replace: true })
    }
  }

  return (
    <div className="track-page">
      <PageHeader
        title="Track a repair"
        description="Enter the reference number from your receipt or confirmation."
      />

      <div className="track-page-form">
        <TrackForm key={reference} initialValue={reference} onSearch={search} loading={loading} size="lg" autoFocus={!reference} />
      </div>

      <div className="track-page-result">
        {loading && <TicketSkeleton />}

        {!loading && error?.notFound && (
          <div className="panel">
            <EmptyState icon={SearchX} title={`No repair found for ${reference}`} compact>
              Check the reference for typos. It looks like {REFERENCE_EXAMPLE}. Still stuck? Message the
              shop on WhatsApp.
            </EmptyState>
          </div>
        )}

        {!loading && error?.message && (
          <Alert tone="error" title="Couldn’t look up that repair">
            {error.message}
          </Alert>
        )}

        {!loading && result && (
          <div className="stack">
            <RepairTicket
              reference={result.reference_number}
              status={result.current_status}
              updatedAt={result.status_updated_at}
              device={[result.device_brand, result.device_model].filter(Boolean).join(' ')}
            />
            <section className="panel panel-section">
              <div className="panel-head">
                <h2 className="panel-title">History</h2>
              </div>
              <StatusTimeline entries={result.statuses} />
            </section>
          </div>
        )}

        {!reference && !loading && recent.length > 0 && (
          <section className="recent">
            <h2 className="recent-title">Your recent requests</h2>
            <ul className="recent-list panel">
              {recent.map((item) => (
                <li key={item.id}>
                  <Link to={`/requests/${item.id}`} className="recent-item">
                    <ReferenceTag value={item.reference_number} size="sm" />
                    <span className="recent-device">
                      {item.device_brand} {item.device_model}
                    </span>
                    <span className="recent-date">{formatDate(item.created_at)}</span>
                    <ChevronRight size={16} aria-hidden="true" className="recent-chevron" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  )
}
