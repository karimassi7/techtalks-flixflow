import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { StatusBadge } from '../../components/StatusBadge.jsx'
import { StatusTimeline } from '../../components/StatusTimeline.jsx'
import {
  getAdminRequestDetail,
  issueQuotation,
  startDiagnosis,
} from '../../services/adminService.js'
import { postStatusUpdate } from '../../services/statusService.js'
import '../../styles/auth.css'
import '../../styles/catalogue.css'
import '../../styles/requests.css'
import '../../styles/admin.css'
import { getApiErrorMessage } from '../../utils/error.js'
import { STATUS_OPTIONS } from '../../utils/statuses.js'

const QUOTABLE_STATUSES = ['received', 'diagnosis', 'quotation_rejected']
// Statuses that mean repair work has begun (PRD BR-05: needs an approved quotation).
const WORK_STATUSES = ['repairing', 'testing', 'ready_for_pickup', 'delivered']

function formatDateTime(value) {
  if (!value) {
    return ''
  }
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString()
}

function formatAmount(value) {
  const number = Number(value)
  return Number.isFinite(number) ? `$${number.toFixed(2)}` : '-'
}

function DetailItem({ label, value }) {
  return (
    <div className="detail-item">
      <span className="detail-label">{label}</span>
      <span className="detail-value">{value || '-'}</span>
    </div>
  )
}

export function AdminRequestDetailPage() {
  const { requestId } = useParams()
  const location = useLocation()
  const customer = location.state?.customer ?? null

  const [request, setRequest] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadTick, setReloadTick] = useState(0)

  const [actionError, setActionError] = useState('')
  const [actionMessage, setActionMessage] = useState('')
  const [busy, setBusy] = useState('')

  const [diagnosis, setDiagnosis] = useState('')
  const [estimatedCost, setEstimatedCost] = useState('')
  const [quoteNotes, setQuoteNotes] = useState('')

  const [statusValue, setStatusValue] = useState('')
  const [statusNote, setStatusNote] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)

    getAdminRequestDetail(requestId)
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
          setError('This repair request was not found.')
        } else {
          setError(getApiErrorMessage(err, 'Unable to load this repair request.'))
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

  const quotations = useMemo(() => {
    const list = request?.quotations ?? []
    return [...list].sort((a, b) => b.revision_no - a.revision_no)
  }, [request])

  const latestQuotation = quotations[0] ?? null
  const hasPendingQuotation = latestQuotation?.decision === 'pending'
  const canStartDiagnosis = request?.current_status === 'received'
  const canIssueQuotation =
    request &&
    QUOTABLE_STATUSES.includes(request.current_status) &&
    !hasPendingQuotation
  const workBlocked =
    WORK_STATUSES.includes(statusValue.trim().toLowerCase()) &&
    latestQuotation?.decision !== 'approved'

  async function runAction(name, action, successMessage, onSuccess) {
    setActionError('')
    setActionMessage('')
    setBusy(name)
    try {
      await action()
      setActionMessage(successMessage)
      if (onSuccess) {
        onSuccess()
      }
      setReloadTick((tick) => tick + 1)
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'The action could not be completed.'))
    } finally {
      setBusy('')
    }
  }

  function handleStartDiagnosis() {
    runAction(
      'diagnosis',
      () => startDiagnosis(requestId),
      'Diagnosis started.',
    )
  }

  function handleIssueQuotation(event) {
    event.preventDefault()
    if (!diagnosis.trim()) {
      setActionError('Please enter the diagnosis.')
      return
    }
    const cost = Number(estimatedCost)
    if (estimatedCost === '' || !Number.isFinite(cost) || cost < 0) {
      setActionError('Please enter a valid estimated cost (0 or more).')
      return
    }
    runAction(
      'quotation',
      () =>
        issueQuotation(requestId, {
          diagnosis: diagnosis.trim(),
          estimatedCost,
          notes: quoteNotes,
        }),
      'Quotation sent to the customer for approval.',
      () => {
        setDiagnosis('')
        setEstimatedCost('')
        setQuoteNotes('')
      },
    )
  }

  function handlePostStatus(event) {
    event.preventDefault()
    if (!statusValue.trim()) {
      setActionError('Please enter a status.')
      return
    }
    if (workBlocked) {
      setActionError(
        'Repair work cannot start until the customer approves the latest quotation.',
      )
      return
    }
    runAction(
      'status',
      () =>
        postStatusUpdate(requestId, {
          status: statusValue.trim(),
          note: statusNote.trim() || null,
        }),
      'Status updated. The customer can see it now.',
      () => {
        setStatusValue('')
        setStatusNote('')
      },
    )
  }

  if (loading && !request) {
    return (
      <section className="admin-page-container">
        <div className="state-box" role="status">
          <p className="state-box-title">Loading repair request...</p>
        </div>
      </section>
    )
  }

  if (!request) {
    return (
      <section className="admin-page-container">
        <div className="state-box" role="alert">
          <p className="state-box-title">Request unavailable</p>
          <p className="state-box-text">{error}</p>
          <Link to="/admin/requests" className="btn btn--ghost">
            Back to requests
          </Link>
        </div>
      </section>
    )
  }

  const analysis = request.ai_analysis?.suggestion ?? null

  return (
    <section className="request-page-container request-detail-page">
      <div className="page-header">
        <div>
          <Link to="/admin/requests" className="detail-back-link">
            Back to requests
          </Link>
          <h1 className="page-title">Request {request.reference_number}</h1>
          <p className="page-subtitle">
            Current status: <StatusBadge status={request.current_status} />
          </p>
        </div>
      </div>

      {error && (
        <div className="form-alert form-alert--error" role="alert">
          {error}
        </div>
      )}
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

      <div className="request-card">
        <h2 className="detail-section-title">Device &amp; Issue</h2>
        <div className="detail-grid">
          {customer && (
            <DetailItem
              label="Customer"
              value={`${customer.full_name} (${customer.email})`}
            />
          )}
          <DetailItem label="Device type" value={request.device_type} />
          <DetailItem label="Brand" value={request.device_brand} />
          <DetailItem label="Model" value={request.device_model} />
        </div>
        <div className="detail-problem">
          <span className="detail-label">Problem description</span>
          <p>{request.problem_description}</p>
        </div>
      </div>

      <div className="request-card">
        <div className="detail-section-header">
          <h2 className="detail-section-title">AI suggestion</h2>
          <span className="detail-meta">{request.ai_analysis_status}</span>
        </div>
        {analysis ? (
          <div className="ai-analysis">
            <p className="ai-summary">{analysis.problem_analysis}</p>
            <div className="ai-block">
              <span className="detail-label">Suggested solution</span>
              <p>{analysis.suggested_solution}</p>
            </div>
            {analysis.possible_causes?.length > 0 && (
              <div className="ai-block">
                <span className="detail-label">Possible causes</span>
                <ul className="ai-list">
                  {analysis.possible_causes.map((cause, index) => (
                    <li key={`${cause}-${index}`}>{cause}</li>
                  ))}
                </ul>
              </div>
            )}
            <p className="ai-disclaimer">
              AI output is a preliminary suggestion only. Confirm it with a
              physical inspection before quoting.
            </p>
          </div>
        ) : (
          <p className="detail-muted">
            {request.ai_analysis_status === 'pending'
              ? 'The AI analysis is still running. Review the request manually if needed.'
              : 'No AI suggestion is available. Review this request manually.'}
          </p>
        )}
      </div>

      {canStartDiagnosis && (
        <div className="request-card admin-action-card">
          <h2 className="detail-section-title">Diagnosis</h2>
          <p className="detail-muted">
            Mark this request as under diagnosis once you start inspecting the
            device.
          </p>
          <div>
            <button
              type="button"
              className="btn btn--primary"
              onClick={handleStartDiagnosis}
              disabled={Boolean(busy)}
            >
              {busy === 'diagnosis' ? 'Starting...' : 'Start diagnosis'}
            </button>
          </div>
        </div>
      )}

      {canIssueQuotation && (
        <div className="request-card">
          <h2 className="detail-section-title">
            {quotations.length > 0 ? 'Issue revised quotation' : 'Issue quotation'}
          </h2>
          <form className="request-form" onSubmit={handleIssueQuotation} noValidate>
            <div className="form-group">
              <label htmlFor="quote-diagnosis" className="form-label">
                Diagnosis
              </label>
              <textarea
                id="quote-diagnosis"
                className="form-textarea"
                rows={4}
                maxLength={2000}
                value={diagnosis}
                onChange={(event) => setDiagnosis(event.target.value)}
              />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="quote-cost" className="form-label">
                  Estimated cost (USD)
                </label>
                <input
                  id="quote-cost"
                  type="number"
                  min="0"
                  step="0.01"
                  className="form-input"
                  value={estimatedCost}
                  onChange={(event) => setEstimatedCost(event.target.value)}
                />
              </div>
            </div>
            <div className="form-group">
              <label htmlFor="quote-notes" className="form-label">
                Notes for the customer (optional)
              </label>
              <textarea
                id="quote-notes"
                className="form-textarea"
                rows={3}
                maxLength={2000}
                value={quoteNotes}
                onChange={(event) => setQuoteNotes(event.target.value)}
              />
            </div>
            <button
              type="submit"
              className="btn btn--primary"
              disabled={Boolean(busy)}
            >
              {busy === 'quotation' ? 'Sending...' : 'Send quotation'}
            </button>
          </form>
        </div>
      )}

      <div className="request-card">
        <div className="detail-section-header">
          <h2 className="detail-section-title">Quotations</h2>
          <span className="detail-meta">
            {quotations.length} {quotations.length === 1 ? 'quotation' : 'quotations'}
          </span>
        </div>
        {hasPendingQuotation && (
          <p className="detail-muted">
            Waiting for the customer to approve or reject the latest quotation.
          </p>
        )}
        {quotations.length === 0 ? (
          <p className="detail-muted">No quotation has been issued yet.</p>
        ) : (
          <div className="quote-list">
            {quotations.map((quotation) => (
              <div key={quotation.id} className="quote-card">
                <div className="quote-header">
                  <span className="quote-revision">
                    Revision {quotation.revision_no}
                  </span>
                  <StatusBadge status={quotation.decision} />
                </div>
                <p>{quotation.diagnosis}</p>
                <p>
                  <strong>{formatAmount(quotation.estimated_cost)}</strong>
                </p>
                {quotation.notes && <p className="detail-muted">{quotation.notes}</p>}
                <p className="detail-meta quote-decision-meta">
                  Issued {formatDateTime(quotation.quotation_date)}
                  {quotation.decided_at
                    ? ` - decided ${formatDateTime(quotation.decided_at)}`
                    : ''}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="request-card">
        <h2 className="detail-section-title">Post status update</h2>
        <form className="request-form" onSubmit={handlePostStatus} noValidate>
          <div className="form-group">
            <label htmlFor="status-value" className="form-label">
              New status
            </label>
            <input
              id="status-value"
              list="status-suggestions"
              className="form-input"
              maxLength={100}
              value={statusValue}
              onChange={(event) => setStatusValue(event.target.value)}
              placeholder="e.g. repairing"
            />
            <datalist id="status-suggestions">
              {STATUS_OPTIONS.map((status) => (
                <option key={status} value={status} />
              ))}
            </datalist>
            {workBlocked && (
              <p className="admin-inline-warning">
                The latest quotation is not approved yet. Repair work cannot
                start until the customer approves it.
              </p>
            )}
          </div>
          <div className="form-group">
            <label htmlFor="status-note" className="form-label">
              Note for the customer (optional)
            </label>
            <textarea
              id="status-note"
              className="form-textarea"
              rows={3}
              maxLength={2000}
              value={statusNote}
              onChange={(event) => setStatusNote(event.target.value)}
            />
          </div>
          <button
            type="submit"
            className="btn btn--primary"
            disabled={Boolean(busy) || workBlocked}
          >
            {busy === 'status' ? 'Saving...' : 'Post update'}
          </button>
        </form>
      </div>

      <div className="request-card">
        <h2 className="detail-section-title">Status history</h2>
        <StatusTimeline entries={request.status_history ?? []} />
      </div>
    </section>
  )
}
