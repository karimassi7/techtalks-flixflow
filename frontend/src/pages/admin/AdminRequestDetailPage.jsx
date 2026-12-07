import { ArrowLeft, CheckCircle2, Clock, Mail, Play, RefreshCw, SearchX } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { RepairTicket } from '../../components/RepairTicket.jsx'
import { StatusTimeline } from '../../components/StatusTimeline.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Alert, EmptyState, LoadingRegion, Skeleton } from '../../components/ui/Feedback.jsx'
import { Field } from '../../components/ui/Field.jsx'
import { useToast } from '../../hooks/useToast.js'
import { getRepairRequestById } from '../../services/adminService.js'
import { issueQuotation, startDiagnosis } from '../../services/quotationService.js'
import { postStatusUpdate, trackByReference } from '../../services/statusService.js'
import '../../styles/admin.css'
import '../../styles/requests.css'
import { getApiErrorMessage } from '../../utils/error.js'
import { formatDateTime, formatMoney, formatStatus, initials } from '../../utils/format.js'
import { getStatusMeta, NEXT_ADMIN_STATUS } from '../../utils/statuses.js'

const EMPTY_QUOTE = { diagnosis: '', estimatedCost: '', notes: '' }

const STAFF_STATUS_COPY = {
  received: 'New request. Inspect the device and send a quote.',
  diagnosis: 'Diagnosis in progress. Send a quote when you know the fix.',
  awaiting_quote_approval: 'Quote sent. Waiting for the customer to approve.',
  quotation_approved: 'Customer approved the quote. You can start the repair.',
  quotation_rejected: 'Customer declined the quote. Send a revised one or arrange pickup.',
  repairing: 'Repair in progress.',
  testing: 'Testing the repair.',
  ready_for_pickup: 'Waiting for the customer to collect the device.',
  delivered: 'Collected by the customer. This repair is closed.',
}

function validateQuote(values) {
  const errors = {}
  if (!values.diagnosis.trim()) {
    errors.diagnosis = 'Write what you found. The customer sees this.'
  }
  const cost = Number(values.estimatedCost)
  if (values.estimatedCost === '' || !Number.isFinite(cost) || cost < 0) {
    errors.estimatedCost = 'Enter a price of 0 or more.'
  }
  return errors
}

function QuoteForm({ status, busy, onSubmit, onStartDiagnosis }) {
  const [values, setValues] = useState(EMPTY_QUOTE)
  const [submitted, setSubmitted] = useState(false)
  const errors = validateQuote(values)
  const show = (name) => (submitted ? errors[name] : undefined)

  function change(event) {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSubmitted(true)
    if (Object.keys(errors).length) return
    const ok = await onSubmit(values)
    if (ok) {
      setValues(EMPTY_QUOTE)
      setSubmitted(false)
    }
  }

  return (
    <form className="form-stack next-step-form" onSubmit={handleSubmit} noValidate>
      <Field id="quote-diagnosis" label="Diagnosis" error={show('diagnosis')}>
        <textarea
          className="input"
          name="diagnosis"
          rows={4}
          value={values.diagnosis}
          onChange={change}
          maxLength={2000}
          placeholder="Screen digitizer cracked; display panel OK."
        />
      </Field>
      <Field id="quote-cost" label="Price" error={show('estimatedCost')}>
        {(controlProps) => (
          <div className="input-affix">
            <span className="input-prefix" aria-hidden="true">$</span>
            <input
              {...controlProps}
              className="input"
              name="estimatedCost"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={values.estimatedCost}
              onChange={change}
              placeholder="0.00"
            />
          </div>
        )}
      </Field>
      <Field id="quote-notes" label="Note to customer" optional>
        <input
          className="input"
          name="notes"
          value={values.notes}
          onChange={change}
          maxLength={2000}
          placeholder="Parts arrive tomorrow"
        />
      </Field>
      <Button type="submit" variant="primary" block loading={busy === 'quotation'} disabled={Boolean(busy)}>
        {status === 'quotation_rejected' ? 'Send revised quote' : 'Send quote'}
      </Button>
      {status === 'received' && (
        <Button variant="ghost" block icon={Play} onClick={onStartDiagnosis} loading={busy === 'diagnosis'} disabled={Boolean(busy)}>
          Start diagnosis first
        </Button>
      )}
    </form>
  )
}

function NextStep({ request, latestQuote, busy, onQuote, onStartDiagnosis, onAdvance }) {
  const [note, setNote] = useState('')
  const status = request.current_status
  const next = NEXT_ADMIN_STATUS[status]

  if (status === 'received' || status === 'diagnosis' || status === 'quotation_rejected') {
    return (
      <>
        <h2 className="next-step-title">{status === 'quotation_rejected' ? 'Send a revised quote' : 'Send a quote'}</h2>
        <p className="next-step-text">The customer approves it before you start the repair.</p>
        <QuoteForm status={status} busy={busy} onSubmit={onQuote} onStartDiagnosis={onStartDiagnosis} />
      </>
    )
  }

  if (status === 'awaiting_quote_approval') {
    return (
      <>
        <div className="next-step-icon next-step-icon--amber">
          <Clock size={18} aria-hidden="true" />
        </div>
        <h2 className="next-step-title">Waiting for the customer</h2>
        <p className="next-step-text">
          {latestQuote
            ? `Quote of ${formatMoney(latestQuote.estimated_cost)} sent. You can start once they approve.`
            : 'The quote is with the customer. You can start once they approve.'}
        </p>
        {request.customer?.email && (
          <Button icon={Mail} block href={`mailto:${request.customer.email}?subject=${encodeURIComponent(`Your repair ${request.reference_number}`)}`}>
            Email customer
          </Button>
        )}
      </>
    )
  }

  if (next) {
    return (
      <form
        className="form-stack"
        onSubmit={async (event) => {
          event.preventDefault()
          const ok = await onAdvance(next, note.trim() || null)
          if (ok) setNote('')
        }}
      >
        <div>
          <h2 className="next-step-title">{next.label}</h2>
          <p className="next-step-text">
            Moves the repair to <strong>{getStatusMeta(next.status).label.toLowerCase()}</strong>. The customer sees this
            right away.
          </p>
        </div>
        <Field id="status-note" label="Note for the customer" optional>
          <input
            className="input"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={2000}
            placeholder={next.status === 'ready_for_pickup' ? 'Open until 7pm today' : 'Replacing the screen now'}
          />
        </Field>
        <Button type="submit" variant="primary" block loading={busy === 'status'}>
          {next.label}
        </Button>
      </form>
    )
  }

  if (status === 'delivered') {
    return (
      <>
        <div className="next-step-icon next-step-icon--accent">
          <CheckCircle2 size={18} aria-hidden="true" />
        </div>
        <h2 className="next-step-title">Repair closed</h2>
        <p className="next-step-text">The customer collected the device. Nothing left to do.</p>
      </>
    )
  }

  return (
    <>
      <h2 className="next-step-title">No standard next step</h2>
      <p className="next-step-text">This request has a custom status: {formatStatus(status)}.</p>
    </>
  )
}

function DetailSkeleton() {
  return (
    <LoadingRegion label="Loading repair request">
      <div className="split">
        <div className="panel ticket">
          <Skeleton width={220} height={34} />
          <Skeleton height={36} />
        </div>
        <div className="panel panel-section stack">
          <Skeleton width={140} height={18} />
          <Skeleton height={96} radius={8} />
          <Skeleton height={40} radius={8} />
        </div>
      </div>
    </LoadingRegion>
  )
}

/**
 * Keyed by id so moving between requests (e.g. back/forward) remounts the page
 * and resets every piece of per-request state, not just the fetched record.
 */
export function AdminRequestDetailPage() {
  const { requestId } = useParams()
  return <AdminRequestDetail key={requestId} requestId={requestId} />
}

function AdminRequestDetail({ requestId }) {
  const location = useLocation()
  const toast = useToast()
  const routeRequest = String(location.state?.request?.id) === String(requestId) ? location.state.request : null

  const [request, setRequest] = useState(routeRequest)
  const [loading, setLoading] = useState(!routeRequest)
  const [error, setError] = useState('')
  const [reloadTick, setReloadTick] = useState(0)
  const [tracking, setTracking] = useState(null)
  const [trackingError, setTrackingError] = useState('')
  const [busy, setBusy] = useState('')
  const [actionError, setActionError] = useState('')
  const [latestQuote, setLatestQuote] = useState(null)
  // The list page hands over the row it clicked, so the first render needs no fetch.
  const [seededFromList] = useState(Boolean(routeRequest))

  useEffect(() => {
    if (seededFromList && reloadTick === 0) return undefined
    let cancelled = false
    setLoading(true)
    setError('')
    getRepairRequestById(requestId)
      .then((data) => {
        if (!cancelled) setRequest(data)
      })
      .catch((err) => {
        if (!cancelled) {
          setRequest(null)
          setError(getApiErrorMessage(err, 'Check your connection and try again.'))
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [requestId, reloadTick, seededFromList])

  const reference = request?.reference_number

  async function refreshTracking(ref = reference) {
    if (!ref) return
    try {
      const result = await trackByReference(ref)
      setTracking(result)
      setTrackingError('')
      setRequest((current) =>
        current ? { ...current, current_status: result.current_status, status_updated_at: result.status_updated_at } : current,
      )
    } catch (err) {
      setTrackingError(getApiErrorMessage(err, 'Couldn’t load the history.'))
    }
  }

  useEffect(() => {
    if (reference) refreshTracking(reference)
  }, [reference])

  async function runAction(name, action, failure) {
    setActionError('')
    setBusy(name)
    try {
      await action()
      return true
    } catch (err) {
      setActionError(getApiErrorMessage(err, failure))
      return false
    } finally {
      setBusy('')
    }
  }

  function handleStartDiagnosis() {
    return runAction(
      'diagnosis',
      async () => {
        const updated = await startDiagnosis(request.id)
        setRequest((current) => ({ ...current, ...updated }))
        toast.success('Diagnosis started')
        await refreshTracking()
      },
      'Couldn’t start the diagnosis.',
    )
  }

  function handleQuote(values) {
    return runAction(
      'quotation',
      async () => {
        const created = await issueQuotation(request.id, values)
        setLatestQuote(created)
        setRequest((current) => ({ ...current, current_status: created.current_status }))
        toast.success('Quote sent', `${formatMoney(created.estimated_cost)} is waiting for the customer.`)
        await refreshTracking()
      },
      'The quote wasn’t sent.',
    )
  }

  function handleAdvance(next, note) {
    return runAction(
      'status',
      async () => {
        const updated = await postStatusUpdate(request.id, { status: next.status, note })
        setTracking(updated)
        setRequest((current) => ({
          ...current,
          current_status: updated.current_status,
          status_updated_at: updated.status_updated_at,
        }))
        toast.success(`Marked as ${getStatusMeta(next.status).label.toLowerCase()}`)
      },
      'The status wasn’t updated.',
    )
  }

  const backLink = (
    <Link to="/admin/requests" className="back-link">
      <ArrowLeft size={15} aria-hidden="true" />
      All requests
    </Link>
  )

  if (loading && !request) {
    return (
      <div className="detail-page">
        {backLink}
        <DetailSkeleton />
      </div>
    )
  }

  if (error || !request) {
    return (
      <div className="detail-page">
        {backLink}
        <div className="panel">
          <EmptyState
            icon={SearchX}
            title="Couldn’t open this request"
            action={
              <>
                <Button icon={RefreshCw} onClick={() => setReloadTick((tick) => tick + 1)}>
                  Try again
                </Button>
                <Button variant="primary" to="/admin/requests">
                  Back to requests
                </Button>
              </>
            }
          >
            {error || 'It may have been removed.'}
          </EmptyState>
        </div>
      </div>
    )
  }

  return (
    <div className="detail-page">
      {backLink}

      <div className="split">
        <div className="stack">
          <RepairTicket
            reference={request.reference_number}
            status={request.current_status}
            updatedAt={request.status_updated_at}
            device={[request.device_brand, request.device_model].filter(Boolean).join(' ')}
            message={STAFF_STATUS_COPY[request.current_status] ?? null}
          />

          <section className="panel">
            <div className="panel-section customer-row">
              <span className="avatar" aria-hidden="true">
                {initials(request.customer?.full_name)}
              </span>
              <div className="customer-row-text">
                <p className="cell-primary">{request.customer?.full_name ?? 'Unknown customer'}</p>
                {request.customer?.email && (
                  <a className="customer-email" href={`mailto:${request.customer.email}`}>
                    {request.customer.email}
                  </a>
                )}
              </div>
              <span className="panel-meta">Requested {formatDateTime(request.created_at)}</span>
            </div>
            <div className="panel-section">
              <dl className="facts">
                <div>
                  <dt>Device</dt>
                  <dd>{formatStatus(request.device_type)}</dd>
                </div>
                <div>
                  <dt>Brand</dt>
                  <dd>{request.device_brand}</dd>
                </div>
                <div>
                  <dt>Model</dt>
                  <dd>{request.device_model}</dd>
                </div>
              </dl>
              <div className="detail-problem">
                <p className="subheading">Reported problem</p>
                <p className="prose">{request.problem_description}</p>
              </div>
            </div>
          </section>

          <section className="panel panel-section">
            <div className="panel-head">
              <h2 className="panel-title">History</h2>
            </div>
            {trackingError && <Alert tone="error">{trackingError}</Alert>}
            {tracking ? (
              <StatusTimeline entries={tracking.statuses} />
            ) : (
              !trackingError && (
                <div className="stack">
                  <Skeleton width="60%" />
                  <Skeleton width="40%" />
                </div>
              )
            )}
          </section>
        </div>

        <aside className="split-side">
          <section className="panel panel-section next-step" aria-label="Next step">
            {actionError && <Alert tone="error">{actionError}</Alert>}
            <NextStep
              key={request.current_status}
              request={request}
              latestQuote={latestQuote}
              busy={busy}
              onQuote={handleQuote}
              onStartDiagnosis={handleStartDiagnosis}
              onAdvance={handleAdvance}
            />
          </section>
        </aside>
      </div>
    </div>
  )
}
