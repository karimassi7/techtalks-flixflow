import { ArrowLeft, Bot, ClipboardList, RefreshCw } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { StatusBadge } from '../../components/StatusBadge.jsx'
import { StatusTimeline } from '../../components/StatusTimeline.jsx'
import { decideQuotation } from '../../services/quotationService.js'
import { getRepairRequestDetail } from '../../services/repairRequestService.js'
import '../../styles/auth.css'
import '../../styles/catalogue.css'
import '../../styles/requests.css'
import { getApiErrorMessage } from '../../utils/error.js'

const AI_POLL_INTERVAL_MS = 4000
const AI_POLL_MAX_ATTEMPTS = 15

const CONFIDENCE_TONE = {
  low: 'danger',
  medium: 'warning',
  high: 'success',
}

function formatDateTime(value) {
  if (!value) {
    return '—'
  }
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString()
}

function capitalize(value) {
  if (typeof value !== 'string' || !value) {
    return ''
  }
  const cleaned = value.replaceAll('_', ' ')
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1)
}

function formatAmount(value, currency = 'USD') {
  if (value === null || value === undefined) {
    return null
  }
  const number = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(number)) {
    return null
  }
  const rounded = Number.isInteger(number) ? String(number) : number.toFixed(2)
  return currency === 'USD' ? `$${rounded}` : `${currency} ${rounded}`
}

function formatEstimate(minimum, maximum, unit = 'hours') {
  const min = minimum ?? null
  const max = maximum ?? null
  if (min === null && max === null) {
    return 'Not available'
  }
  if (min !== null && max !== null) {
    return min === max ? `${min} ${unit}` : `${min}–${max} ${unit}`
  }
  if (min !== null) {
    return `From ${min} ${unit}`
  }
  return `Up to ${max} ${unit}`
}

function formatCostRange(cost) {
  if (!cost) {
    return 'Not available'
  }
  const minimum = formatAmount(cost.minimum, cost.currency)
  const maximum = formatAmount(cost.maximum, cost.currency)
  if (minimum && maximum) {
    return minimum === maximum ? minimum : `${minimum} – ${maximum}`
  }
  if (minimum) {
    return `From ${minimum}`
  }
  if (maximum) {
    return `Up to ${maximum}`
  }
  return 'Not available'
}

function DetailItem({ label, value, children }) {
  return (
    <div className="detail-item">
      <span className="detail-label">{label}</span>
      {children ?? <span className="detail-value">{value}</span>}
    </div>
  )
}

export function RequestDetailPage() {
  const { requestId } = useParams()
  const location = useLocation()
  const [request, setRequest] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadTick, setReloadTick] = useState(0)
  const [deciding, setDeciding] = useState(null)
  const [actionError, setActionError] = useState('')
  const [actionMessage, setActionMessage] = useState('')
  const [pollTimedOut, setPollTimedOut] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)

    getRepairRequestDetail(requestId)
      .then((data) => {
        if (cancelled) {
          return
        }
        setRequest(data)
        setError('')
      })
      .catch((err) => {
        if (cancelled) {
          return
        }
        if (err?.response?.status === 404) {
          setError(
            'This repair request was not found, or it does not belong to your account.',
          )
        } else {
          setError(
            getApiErrorMessage(err, 'Unable to load this repair request.'),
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
  }, [requestId, reloadTick])

  const isAnalysisPending = request?.ai_analysis_status === 'pending'

  // Silently re-fetch while the AI analysis is pending, then stop on a result,
  // after a fixed number of attempts, or when the page unmounts.
  useEffect(() => {
    if (!isAnalysisPending) {
      return undefined
    }

    let cancelled = false
    let attempts = 0
    setPollTimedOut(false)

    const timer = setInterval(async () => {
      attempts += 1
      try {
        const data = await getRepairRequestDetail(requestId)
        if (cancelled) {
          return
        }
        setRequest(data)
        if (data.ai_analysis_status !== 'pending') {
          clearInterval(timer)
          return
        }
      } catch {
        // Ignore transient errors; the next tick or a manual refresh retries.
      }
      if (attempts >= AI_POLL_MAX_ATTEMPTS && !cancelled) {
        clearInterval(timer)
        setPollTimedOut(true)
      }
    }, AI_POLL_INTERVAL_MS)

    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [isAnalysisPending, requestId])

  const quotations = useMemo(() => {
    const list = request?.quotations ?? []
    return [...list].sort((a, b) => b.revision_no - a.revision_no)
  }, [request])

  async function handleDecision(quotationId, decision) {
    setActionError('')
    setActionMessage('')
    setDeciding({ quotationId, decision })

    try {
      await decideQuotation(quotationId, decision)
      setActionMessage(
        decision === 'approved'
          ? 'Quotation approved. The shop will continue with your repair.'
          : 'Quotation rejected. The shop may send you a revised quotation.',
      )
      setReloadTick((tick) => tick + 1)
    } catch (err) {
      setActionError(
        getApiErrorMessage(err, 'Unable to update the quotation decision.'),
      )
    } finally {
      setDeciding(null)
    }
  }

  if (loading && !request) {
    return (
      <section className="request-detail-page">
        <div className="state-box" role="status">
          <p className="state-box-title">Loading your repair request...</p>
        </div>
      </section>
    )
  }

  if (error && !request) {
    return (
      <section className="request-detail-page">
        <div className="state-box" role="alert">
          <p className="state-box-title">Request unavailable</p>
          <p className="state-box-text">{error}</p>
          <div className="detail-state-actions">
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => setReloadTick((tick) => tick + 1)}
            >
              <RefreshCw size={15} aria-hidden="true" />
              <span>Retry</span>
            </button>
            <Link to="/" className="btn btn--primary">
              Back to Catalogue
            </Link>
          </div>
        </div>
      </section>
    )
  }

  if (!request) {
    return null
  }

  const suggestion = request.ai_analysis?.suggestion
  const analysisStatus = request.ai_analysis_status
  const justSubmitted = location.state?.justSubmitted

  return (
    <section className="request-page-container request-detail-page">
      <div className="page-header">
        <div>
          <Link to="/" className="detail-back-link">
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Back to catalogue</span>
          </Link>
          <h1 className="page-title">Request {request.reference_number}</h1>
          <p className="page-subtitle">
            Submitted {formatDateTime(request.created_at)}
          </p>
        </div>
        <StatusBadge status={request.current_status} />
      </div>

      {justSubmitted && (
        <div className="form-alert form-alert--success" role="status">
          Request submitted successfully. Save your reference{' '}
          <strong>{request.reference_number}</strong> to track progress.{' '}
          <Link
            to={`/track?ref=${encodeURIComponent(request.reference_number)}`}
            className="auth-link"
          >
            Track now
          </Link>
        </div>
      )}

      {error && (
        <div className="form-alert form-alert--error" role="alert">
          {error}
        </div>
      )}

      <div className="request-card">
        <h2 className="detail-section-title">Device &amp; Issue</h2>
        <div className="detail-grid">
          <DetailItem label="Device type" value={request.device_type} />
          <DetailItem label="Brand" value={request.device_brand} />
          <DetailItem label="Model" value={request.device_model} />
          <DetailItem
            label="Current status"
            value={capitalize(request.current_status)}
          />
        </div>
        <div className="detail-problem">
          <span className="detail-label">Problem description</span>
          <p>{request.problem_description}</p>
        </div>
      </div>

      <div className="request-card">
        <div className="detail-section-header">
          <h2 className="detail-section-title">
            <Bot size={18} aria-hidden="true" />
            AI Analysis
          </h2>
          <span className="detail-meta">{capitalize(analysisStatus)}</span>
        </div>

        {analysisStatus === 'pending' && (
          <p className="detail-muted">
            {pollTimedOut
              ? 'The AI analysis is taking longer than expected. Refresh in a moment to check again; our technicians will review your request either way.'
              : 'Our AI assistant is still reviewing your issue. This page updates automatically.'}
          </p>
        )}

        {analysisStatus === 'failed' && (
          <p className="detail-muted">
            The automated analysis is unavailable right now. Our technicians
            will review your request manually.
          </p>
        )}

        {analysisStatus !== 'pending' &&
          analysisStatus !== 'failed' &&
          !suggestion && (
            <p className="detail-muted">
              No AI details are available for this request.
            </p>
          )}

        {analysisStatus !== 'pending' &&
          analysisStatus !== 'failed' &&
          suggestion && (
            <div className="ai-analysis">
              <p className="ai-summary">{suggestion.problem_analysis}</p>

              {suggestion.possible_causes?.length > 0 && (
                <div className="ai-block">
                  <span className="detail-label">Possible causes</span>
                  <ul className="ai-list">
                    {suggestion.possible_causes.map((cause, index) => (
                      <li key={`${cause}-${index}`}>{cause}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="ai-block">
                <span className="detail-label">Suggested solution</span>
                <p>{suggestion.suggested_solution}</p>
              </div>

              <div className="detail-grid">
                <DetailItem
                  label="Estimated time"
                  value={formatEstimate(
                    suggestion.estimated_repair_time?.minimum,
                    suggestion.estimated_repair_time?.maximum,
                    suggestion.estimated_repair_time?.unit,
                  )}
                />
                <DetailItem
                  label="Estimated cost"
                  value={formatCostRange(suggestion.estimated_cost)}
                />
                <DetailItem label="Confidence">
                  <span
                    className={`status-badge status-badge--${
                      CONFIDENCE_TONE[suggestion.confidence_level] ?? 'neutral'
                    }`}
                  >
                    {capitalize(suggestion.confidence_level)}
                  </span>
                </DetailItem>
              </div>

              {suggestion.additional_information_needed?.length > 0 && (
                <div className="ai-block">
                  <span className="detail-label">
                    Additional information needed
                  </span>
                  <ul className="ai-list">
                    {suggestion.additional_information_needed.map(
                      (item, index) => (
                        <li key={`${item}-${index}`}>{item}</li>
                      ),
                    )}
                  </ul>
                </div>
              )}

              {suggestion.disclaimer && (
                <p className="ai-disclaimer">{suggestion.disclaimer}</p>
              )}
            </div>
          )}
      </div>

      <div className="request-card">
        <div className="detail-section-header">
          <h2 className="detail-section-title">
            <ClipboardList size={18} aria-hidden="true" />
            Quotations
          </h2>
          <span className="detail-meta">
            {quotations.length} {quotations.length === 1 ? 'quotation' : 'quotations'}
          </span>
        </div>

        {actionError && (
          <div className="form-alert form-alert--error" role="alert">
            {actionError}
          </div>
        )}
        {actionMessage && (
          <div className="form-alert form-alert--success" role="status">
            {actionMessage}
          </div>
        )}

        {quotations.length === 0 && (
          <p className="detail-muted">
            No quotation has been issued yet. Our team will prepare one after
            diagnosis.
          </p>
        )}

        <div className="quote-list">
          {quotations.map((quotation) => {
            const isPending = quotation.decision === 'pending'
            const busy = deciding?.quotationId === quotation.id

            return (
              <article key={quotation.id} className="quote-card">
                <div className="quote-header">
                  <div>
                    <span className="quote-revision">
                      Revision {quotation.revision_no}
                    </span>
                    <span className="detail-meta">
                      {formatDateTime(quotation.quotation_date)}
                    </span>
                  </div>
                  <StatusBadge status={quotation.decision} />
                </div>

                <div className="detail-grid">
                  <DetailItem
                    label="Estimated cost"
                    value={formatAmount(quotation.estimated_cost, 'USD') ?? '—'}
                  />
                </div>

                <div className="ai-block">
                  <span className="detail-label">Diagnosis</span>
                  <p>{quotation.diagnosis}</p>
                </div>

                {quotation.notes && (
                  <div className="ai-block">
                    <span className="detail-label">Notes</span>
                    <p>{quotation.notes}</p>
                  </div>
                )}

                {isPending ? (
                  <div className="quote-actions">
                    <button
                      type="button"
                      className="btn btn--primary"
                      disabled={Boolean(deciding)}
                      onClick={() => handleDecision(quotation.id, 'approved')}
                    >
                      {busy && deciding?.decision === 'approved'
                        ? 'Approving...'
                        : 'Approve'}
                    </button>
                    <button
                      type="button"
                      className="btn btn--danger"
                      disabled={Boolean(deciding)}
                      onClick={() => handleDecision(quotation.id, 'rejected')}
                    >
                      {busy && deciding?.decision === 'rejected'
                        ? 'Rejecting...'
                        : 'Reject'}
                    </button>
                  </div>
                ) : (
                  <p className="detail-meta quote-decision-meta">
                    {capitalize(quotation.decision)} on{' '}
                    {formatDateTime(quotation.decided_at)}
                  </p>
                )}
              </article>
            )
          })}
        </div>
      </div>

      <div className="request-card">
        <h2 className="detail-section-title">Status History</h2>
        <StatusTimeline entries={request.status_history ?? []} />
      </div>
    </section>
  )
}
