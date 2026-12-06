import {
  ArrowLeft,
  ClipboardList,
  FilePlus2,
  Play,
  RefreshCw,
  Send,
  UserRound,
  Wrench,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { StatusTimeline } from '../../components/StatusTimeline.jsx'
import { getRepairRequestById } from '../../services/adminService.js'
import { issueQuotation, startDiagnosis } from '../../services/quotationService.js'
import { postStatusUpdate, trackByReference } from '../../services/statusService.js'
import '../../styles/admin.css'
import '../../styles/requests.css'
import { getApiErrorMessage } from '../../utils/error.js'

const EMPTY_QUOTATION = { diagnosis: '', estimatedCost: '', notes: '' }

const NEXT_REPAIR_STATUSES = {
  quotation_approved: { status: 'repairing', label: 'Start repair' },
  repairing: { status: 'testing', label: 'Move to testing' },
  testing: { status: 'ready_for_pickup', label: 'Mark ready for pickup' },
  ready_for_pickup: { status: 'delivered', label: 'Mark delivered' },
}

function formatDate(value) {
  if (!value) {
    return '—'
  }
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString()
}

function formatStatus(status) {
  return String(status ?? '')
    .split('_')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

function DetailItem({ label, value }) {
  return (
    <div className="detail-item">
      <span className="detail-label">{label}</span>
      <span className="detail-value">{value || '—'}</span>
    </div>
  )
}

export function AdminRequestDetailPage() {
  const { requestId } = useParams()
  const location = useLocation()
  const routeRequest = location.state?.request
  const [request, setRequest] = useState(() =>
    String(routeRequest?.id) === String(requestId) ? routeRequest : null,
  )
  const [loading, setLoading] = useState(() => !routeRequest)
  const [error, setError] = useState('')
  const [reloadTick, setReloadTick] = useState(0)
  const [tracking, setTracking] = useState(null)
  const [trackingError, setTrackingError] = useState('')
  const [quotation, setQuotation] = useState(EMPTY_QUOTATION)
  const [actionError, setActionError] = useState('')
  const [actionNotice, setActionNotice] = useState('')
  const [activeAction, setActiveAction] = useState('')
  const [latestQuotation, setLatestQuotation] = useState(null)
  const [statusNote, setStatusNote] = useState('')

  useEffect(() => {
    if (String(routeRequest?.id) === String(requestId) && reloadTick === 0) {
      return undefined
    }

    let cancelled = false
    setLoading(true)
    setError('')

    getRepairRequestById(requestId)
      .then((data) => {
        if (!cancelled) {
          setRequest(data)
        }
      })
      .catch((loadError) => {
        if (!cancelled) {
          setRequest(null)
          setError(getApiErrorMessage(loadError, 'Could not load this repair request.'))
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
  }, [requestId, routeRequest, reloadTick])

  async function refreshTracking(referenceNumber = request?.reference_number) {
    if (!referenceNumber) {
      return
    }
    try {
      const result = await trackByReference(referenceNumber)
      setTracking(result)
      setTrackingError('')
      setRequest((current) =>
        current
          ? {
              ...current,
              current_status: result.current_status,
              status_updated_at: result.status_updated_at,
            }
          : current,
      )
    } catch (trackingLoadError) {
      setTrackingError(
        getApiErrorMessage(trackingLoadError, 'Could not load status history.'),
      )
    }
  }

  useEffect(() => {
    if (request?.reference_number) {
      refreshTracking(request.reference_number)
    }
  }, [request?.reference_number])

  function changeQuotationField(event) {
    const { name, value } = event.target
    setQuotation((current) => ({ ...current, [name]: value }))
  }

  async function handleStartDiagnosis() {
    setActionError('')
    setActionNotice('')
    setActiveAction('diagnosis')
    try {
      const updated = await startDiagnosis(request.id)
      setRequest((current) => ({ ...current, ...updated }))
      setActionNotice('Diagnosis started. Record the findings and issue a quotation.')
      await refreshTracking()
    } catch (actionLoadError) {
      setActionError(
        getApiErrorMessage(actionLoadError, 'Could not start the diagnosis.'),
      )
    } finally {
      setActiveAction('')
    }
  }

  async function handleIssueQuotation(event) {
    event.preventDefault()
    setActionError('')
    setActionNotice('')

    if (!quotation.diagnosis.trim()) {
      setActionError('Enter the technician diagnosis before issuing a quotation.')
      return
    }
    if (
      quotation.estimatedCost === '' ||
      !Number.isFinite(Number(quotation.estimatedCost)) ||
      Number(quotation.estimatedCost) < 0
    ) {
      setActionError('Enter a valid estimated cost of zero or more.')
      return
    }

    setActiveAction('quotation')
    try {
      const created = await issueQuotation(request.id, quotation)
      setLatestQuotation(created)
      setRequest((current) => ({
        ...current,
        current_status: created.current_status,
      }))
      setQuotation(EMPTY_QUOTATION)
      setActionNotice(
        `Quotation revision ${created.revision_no} was issued and is awaiting the customer's decision.`,
      )
      await refreshTracking()
    } catch (actionLoadError) {
      setActionError(
        getApiErrorMessage(actionLoadError, 'Could not issue the quotation.'),
      )
    } finally {
      setActiveAction('')
    }
  }

  async function handleAdvanceStatus() {
    const next = NEXT_REPAIR_STATUSES[request.current_status]
    if (!next) {
      return
    }

    setActionError('')
    setActionNotice('')
    setActiveAction('status')
    try {
      const updated = await postStatusUpdate(request.id, {
        status: next.status,
        note: statusNote.trim() || null,
      })
      setTracking(updated)
      setStatusNote('')
      setRequest((current) => ({
        ...current,
        current_status: updated.current_status,
        status_updated_at: updated.status_updated_at,
      }))
      setActionNotice(`${formatStatus(next.status)} was recorded in the status history.`)
    } catch (actionLoadError) {
      setActionError(
        getApiErrorMessage(actionLoadError, 'Could not update the repair status.'),
      )
    } finally {
      setActiveAction('')
    }
  }

  if (loading && !request) {
    return (
      <section className="admin-page">
        <div className="state-box" role="status">
          <p className="state-box-title">Loading repair request...</p>
        </div>
      </section>
    )
  }

  if (error || !request) {
    return (
      <section className="admin-page">
        <div className="state-box" role="alert">
          <p className="state-box-title">Repair request unavailable</p>
          <p className="state-box-text">
            {error || 'This repair request could not be found.'}
          </p>
          <div className="detail-state-actions">
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => setReloadTick((tick) => tick + 1)}
            >
              <RefreshCw size={15} aria-hidden="true" />
              <span>Retry</span>
            </button>
            <Link to="/admin/requests" className="btn btn--primary">
              Back to requests
            </Link>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="admin-page admin-request-detail">
      <div className="page-header">
        <div>
          <Link to="/admin/requests" className="detail-back-link">
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Back to requests</span>
          </Link>
          <h1 className="page-title">{request.reference_number}</h1>
          <p className="page-subtitle">Submitted {formatDate(request.created_at)}</p>
        </div>
        <span className="status-badge status-badge--neutral">
          {formatStatus(request.current_status)}
        </span>
      </div>

      <div className="admin-detail-grid">
        <article className="request-card">
          <h2 className="detail-section-title">
            <UserRound size={18} aria-hidden="true" />
            Customer
          </h2>
          <div className="detail-grid">
            <DetailItem label="Name" value={request.customer?.full_name} />
            <DetailItem label="Email" value={request.customer?.email} />
          </div>
        </article>

        <article className="request-card">
          <h2 className="detail-section-title">
            <Wrench size={18} aria-hidden="true" />
            Device
          </h2>
          <div className="detail-grid">
            <DetailItem label="Type" value={request.device_type} />
            <DetailItem label="Brand" value={request.device_brand} />
            <DetailItem label="Model" value={request.device_model} />
          </div>
        </article>
      </div>

      <article className="request-card">
        <div className="detail-section-header">
          <h2 className="detail-section-title">
            <ClipboardList size={18} aria-hidden="true" />
            Request details
          </h2>
          <span className="detail-meta">
            Last updated {formatDate(request.status_updated_at)}
          </span>
        </div>
        <div className="detail-problem">
          <span className="detail-label">Reported problem</span>
          <p>{request.problem_description}</p>
        </div>
      </article>

      <article className="request-card admin-workflow-card">
        <div className="detail-section-header">
          <h2 className="detail-section-title">
            <FilePlus2 size={18} aria-hidden="true" />
            Diagnosis &amp; quotation
          </h2>
          <span className="detail-meta">Admin actions</span>
        </div>

        {actionError && (
          <div className="form-alert form-alert--error" role="alert">
            {actionError}
          </div>
        )}
        {actionNotice && (
          <div className="form-alert form-alert--success" role="status">
            {actionNotice}
          </div>
        )}

        {request.current_status === 'received' && (
          <div className="admin-action-panel">
            <p>
              Start the technical assessment before recording the diagnosis and
              sending a quotation to the customer.
            </p>
            <button
              type="button"
              className="btn btn--primary"
              onClick={handleStartDiagnosis}
              disabled={Boolean(activeAction)}
            >
              <Play size={16} aria-hidden="true" />
              <span>
                {activeAction === 'diagnosis' ? 'Starting diagnosis...' : 'Start diagnosis'}
              </span>
            </button>
          </div>
        )}

        {(request.current_status === 'diagnosis' ||
          request.current_status === 'quotation_rejected') && (
          <form className="admin-action-form" onSubmit={handleIssueQuotation} noValidate>
            <p className="detail-muted">
              {request.current_status === 'quotation_rejected'
                ? 'The prior quotation was rejected. Issue a revised quotation for customer review.'
                : 'Record the diagnosis and estimated cost for customer approval.'}
            </p>
            <label className="form-group">
              <span className="form-label">Technician diagnosis</span>
              <textarea
                className="form-textarea admin-textarea"
                name="diagnosis"
                value={quotation.diagnosis}
                onChange={changeQuotationField}
                minLength={1}
                maxLength={2000}
                required
              />
            </label>
            <div className="admin-form-row">
              <label className="form-group">
                <span className="form-label">Estimated cost (USD)</span>
                <input
                  className="form-input"
                  name="estimatedCost"
                  value={quotation.estimatedCost}
                  onChange={changeQuotationField}
                  type="number"
                  min="0"
                  max="99999999.99"
                  step="0.01"
                  required
                />
              </label>
              <label className="form-group">
                <span className="form-label">Notes (optional)</span>
                <input
                  className="form-input"
                  name="notes"
                  value={quotation.notes}
                  onChange={changeQuotationField}
                  maxLength={2000}
                />
              </label>
            </div>
            <button type="submit" className="btn btn--primary" disabled={Boolean(activeAction)}>
              <Send size={16} aria-hidden="true" />
              <span>{activeAction === 'quotation' ? 'Issuing quotation...' : 'Issue quotation'}</span>
            </button>
          </form>
        )}

        {request.current_status === 'awaiting_quote_approval' && (
          <p className="detail-muted">
            The quotation is awaiting the customer&apos;s approval or rejection.
          </p>
        )}

        {latestQuotation && (
          <div className="admin-quotation-summary">
            <strong>Latest quotation: revision {latestQuotation.revision_no}</strong>
            <span>${Number(latestQuotation.estimated_cost).toFixed(2)} · Pending customer decision</span>
          </div>
        )}
      </article>

      <article className="request-card admin-workflow-card">
        <div className="detail-section-header">
          <h2 className="detail-section-title">
            <ClipboardList size={18} aria-hidden="true" />
            Repair status
          </h2>
          <span className="detail-meta">Tracked by reference number</span>
        </div>

        {NEXT_REPAIR_STATUSES[request.current_status] && (
          <div className="admin-action-panel admin-action-panel--inline">
            <div>
              <p>
                Next documented stage: <strong>{formatStatus(NEXT_REPAIR_STATUSES[request.current_status].status)}</strong>
              </p>
              <label className="admin-status-note">
                <span className="sr-only">Optional status update note</span>
                <input
                  className="form-input"
                  value={statusNote}
                  onChange={(event) => setStatusNote(event.target.value)}
                  placeholder="Optional update note"
                  maxLength={2000}
                />
              </label>
            </div>
            <button
              type="button"
              className="btn btn--primary"
              onClick={handleAdvanceStatus}
              disabled={Boolean(activeAction)}
            >
              <Send size={16} aria-hidden="true" />
              <span>
                {activeAction === 'status'
                  ? 'Updating status...'
                  : NEXT_REPAIR_STATUSES[request.current_status].label}
              </span>
            </button>
          </div>
        )}

        {request.current_status === 'delivered' && (
          <p className="detail-muted">This repair has been marked as delivered.</p>
        )}
        {request.current_status === 'received' && (
          <p className="detail-muted">Start diagnosis before progressing the repair workflow.</p>
        )}
        {request.current_status === 'diagnosis' && (
          <p className="detail-muted">Issue a quotation before progressing the repair workflow.</p>
        )}
        {request.current_status === 'quotation_rejected' && (
          <p className="detail-muted">Issue a revised quotation before progressing the repair workflow.</p>
        )}

        {trackingError && (
          <div className="form-alert form-alert--error" role="alert">
            {trackingError}
          </div>
        )}
        {tracking ? (
          <StatusTimeline entries={tracking.statuses} />
        ) : (
          <p className="detail-muted">Loading status history...</p>
        )}
      </article>
    </section>
  )
}
