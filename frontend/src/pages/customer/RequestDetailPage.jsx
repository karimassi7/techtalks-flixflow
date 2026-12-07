import { ArrowLeft, FileText, RefreshCw, Sparkles, SearchX } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { RepairTicket } from '../../components/RepairTicket.jsx'
import { Badge, StatusBadge } from '../../components/StatusBadge.jsx'
import { StatusTimeline } from '../../components/StatusTimeline.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { ConfirmDialog } from '../../components/ui/Dialog.jsx'
import { Alert, EmptyState, LoadingRegion, Skeleton } from '../../components/ui/Feedback.jsx'
import { Spinner } from '../../components/ui/Spinner.jsx'
import { useAuth } from '../../hooks/useAuth.js'
import { useToast } from '../../hooks/useToast.js'
import { decideQuotation } from '../../services/quotationService.js'
import { getRepairRequestDetail } from '../../services/repairRequestService.js'
import '../../styles/requests.css'
import { getApiErrorMessage } from '../../utils/error.js'
import { formatDate, formatDateTime, formatMoney, formatStatus } from '../../utils/format.js'

const AI_POLL_INTERVAL_MS = 4000
const AI_POLL_MAX_ATTEMPTS = 15

const CONFIDENCE_TONE = { low: 'danger', medium: 'amber', high: 'accent' }

function formatRange(minimum, maximum, format) {
  const min = minimum ?? null
  const max = maximum ?? null
  if (min === null && max === null) return null
  if (min !== null && max !== null) {
    return min === max ? format(min) : `${format(min)} – ${format(max)}`
  }
  return min !== null ? `From ${format(min)}` : `Up to ${format(max)}`
}

function DetailSkeleton() {
  return (
    <LoadingRegion label="Loading your repair">
      <div className="stack">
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
        <div className="panel panel-section stack">
          <Skeleton width={140} height={16} />
          <Skeleton height={14} />
          <Skeleton width="80%" height={14} />
        </div>
      </div>
    </LoadingRegion>
  )
}

/** The one decision this page exists for, shown on the ticket itself. */
function QuoteDecision({ quotation, onDecide, deciding }) {
  const [confirmDecline, setConfirmDecline] = useState(false)
  const amount = formatMoney(quotation.estimated_cost) ?? '—'

  return (
    <div className="quote-decision">
      <div className="quote-decision-text">
        <p className="quote-decision-label">Your quote{quotation.revision_no > 1 ? ` (revision ${quotation.revision_no})` : ''}</p>
        <p className="quote-decision-amount">{amount}</p>
        <p className="quote-decision-diagnosis">{quotation.diagnosis}</p>
        {quotation.notes && <p className="muted">{quotation.notes}</p>}
      </div>
      <div className="quote-decision-actions">
        <Button
          variant="primary"
          size="lg"
          onClick={() => onDecide(quotation.id, 'approved')}
          loading={deciding === 'approved'}
          disabled={Boolean(deciding)}
        >
          Approve {amount}
        </Button>
        <Button variant="ghost" onClick={() => setConfirmDecline(true)} disabled={Boolean(deciding)}>
          Decline
        </Button>
      </div>

      <ConfirmDialog
        open={confirmDecline}
        title="Decline this quote?"
        confirmLabel="Decline quote"
        loading={deciding === 'rejected'}
        onClose={() => setConfirmDecline(false)}
        onConfirm={async () => {
          await onDecide(quotation.id, 'rejected')
          setConfirmDecline(false)
        }}
      >
        The shop won’t start the repair. They may send you a revised quote, or you can collect your device.
      </ConfirmDialog>
    </div>
  )
}

function AiAssessment({ status, suggestion, pollTimedOut }) {
  if (status === 'pending') {
    return (
      <p className="ai-pending">
        <Spinner size={14} />
        {pollTimedOut
          ? 'This is taking longer than usual. A technician will review your request either way.'
          : 'Reading your description. This usually takes a few seconds.'}
      </p>
    )
  }
  if (status === 'failed' || !suggestion) {
    return <p className="muted">No automatic assessment this time. A technician will review your request.</p>
  }

  const time = formatRange(
    suggestion.estimated_repair_time?.minimum,
    suggestion.estimated_repair_time?.maximum,
    (value) => `${value} ${suggestion.estimated_repair_time?.unit ?? 'hours'}`,
  )
  const cost = formatRange(suggestion.estimated_cost?.minimum, suggestion.estimated_cost?.maximum, (value) =>
    formatMoney(value, suggestion.estimated_cost?.currency ?? 'USD'),
  )

  return (
    <div className="ai">
      <p className="prose">{suggestion.problem_analysis}</p>

      <dl className="facts">
        {time && (
          <div>
            <dt>Typical repair time</dt>
            <dd>{time}</dd>
          </div>
        )}
        {cost && (
          <div>
            <dt>Typical cost</dt>
            <dd>{cost}</dd>
          </div>
        )}
        {suggestion.confidence_level && (
          <div>
            <dt>Confidence</dt>
            <dd>
              <Badge tone={CONFIDENCE_TONE[suggestion.confidence_level] ?? 'neutral'} size="sm">
                {formatStatus(suggestion.confidence_level)}
              </Badge>
            </dd>
          </div>
        )}
      </dl>

      {suggestion.possible_causes?.length > 0 && (
        <div>
          <p className="subheading">Possible causes</p>
          <ul className="bullets">
            {suggestion.possible_causes.map((cause, index) => (
              <li key={`${cause}-${index}`}>{cause}</li>
            ))}
          </ul>
        </div>
      )}

      {suggestion.suggested_solution && (
        <div>
          <p className="subheading">Likely fix</p>
          <p className="prose">{suggestion.suggested_solution}</p>
        </div>
      )}

      {suggestion.additional_information_needed?.length > 0 && (
        <Alert tone="info" title="It would help to know">
          <ul className="bullets">
            {suggestion.additional_information_needed.map((item, index) => (
              <li key={`${item}-${index}`}>{item}</li>
            ))}
          </ul>
        </Alert>
      )}

      <p className="ai-disclaimer">
        {suggestion.disclaimer ||
          'This is an automatic first look, not a diagnosis. Your technician confirms the problem and the final price.'}
      </p>
    </div>
  )
}

export function RequestDetailPage() {
  const { requestId } = useParams()
  const toast = useToast()
  const { user } = useAuth()
  const [request, setRequest] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [reloadTick, setReloadTick] = useState(0)
  const [deciding, setDeciding] = useState(null)
  const [actionError, setActionError] = useState('')
  const [pollTimedOut, setPollTimedOut] = useState(false)

  useEffect(() => {
    let cancelled = false
    getRepairRequestDetail(requestId)
      .then((data) => {
        if (!cancelled) {
          setRequest(data)
          setError(null)
        }
      })
      .catch((err) => {
        if (cancelled) return
        setError(
          err?.response?.status === 404
            ? { notFound: true }
            : { message: getApiErrorMessage(err, 'Check your connection and try again.') },
        )
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [requestId, reloadTick])

  const isAnalysisPending = request?.ai_analysis_status === 'pending'

  // Quietly re-fetch while the AI analysis is pending; stop on a result,
  // after a fixed number of attempts, or on unmount.
  useEffect(() => {
    if (!isAnalysisPending) return undefined
    let cancelled = false
    let attempts = 0
    setPollTimedOut(false)
    const timer = setInterval(async () => {
      attempts += 1
      try {
        const data = await getRepairRequestDetail(requestId)
        if (cancelled) return
        setRequest(data)
        if (data.ai_analysis_status !== 'pending') {
          clearInterval(timer)
          return
        }
      } catch {
        // Transient errors are retried on the next tick.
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

  const quotations = useMemo(
    () => [...(request?.quotations ?? [])].sort((a, b) => b.revision_no - a.revision_no),
    [request],
  )
  const pendingQuote = quotations.find((quote) => quote.decision === 'pending')
  const pastQuotes = quotations.filter((quote) => quote !== pendingQuote)

  async function handleDecision(quotationId, decision) {
    setActionError('')
    setDeciding(decision)
    try {
      await decideQuotation(quotationId, decision)
      if (decision === 'approved') {
        toast.success('Quote approved', 'The shop can start your repair.')
      } else {
        toast.success('Quote declined', 'The shop has been told.')
      }
      setReloadTick((tick) => tick + 1)
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Your decision wasn’t saved. Try again.'))
    } finally {
      setDeciding(null)
    }
  }

  const backLink = (
    <Link to="/track" className="back-link">
      <ArrowLeft size={15} aria-hidden="true" />
      Track a repair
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

  if (error && !request) {
    return (
      <div className="detail-page">
        {backLink}
        {error.notFound ? (
          <div className="panel">
            <EmptyState icon={SearchX} title="We can’t find this repair" action={<Button to="/track">Track by reference</Button>}>
              It may belong to a different account. Sign in with the account you used to request it.
            </EmptyState>
          </div>
        ) : (
          <Alert
            tone="error"
            title="Couldn’t load this repair"
            action={
              <Button
                size="sm"
                icon={RefreshCw}
                onClick={() => {
                  setLoading(true)
                  setError(null)
                  setReloadTick((tick) => tick + 1)
                }}
              >
                Try again
              </Button>
            }
          >
            {error.message}
          </Alert>
        )}
      </div>
    )
  }

  if (!request) return null

  return (
    <div className="detail-page">
      {backLink}

      <RepairTicket
        reference={request.reference_number}
        status={request.current_status}
        updatedAt={request.status_updated_at}
        device={[request.device_brand, request.device_model].filter(Boolean).join(' ')}
      >
        {actionError && <Alert tone="error">{actionError}</Alert>}
        {pendingQuote && <QuoteDecision quotation={pendingQuote} onDecide={handleDecision} deciding={deciding} />}
      </RepairTicket>

      <div className="split split--side-last">
        <div className="stack">
          <section className="panel panel-section">
            <div className="panel-head">
              <h2 className="panel-title">Your request</h2>
              <span className="panel-meta">Sent {formatDate(request.created_at)}</span>
            </div>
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
              <p className="subheading">Problem</p>
              <p className="prose">{request.problem_description}</p>
            </div>
          </section>

          <section className="panel panel-section">
            <div className="panel-head">
              <h2 className="panel-title">
                <Sparkles size={16} aria-hidden="true" />
                First look
              </h2>
              <span className="panel-meta">Automatic, checked by a technician</span>
            </div>
            <AiAssessment
              status={request.ai_analysis_status}
              suggestion={request.ai_analysis?.suggestion}
              pollTimedOut={pollTimedOut}
            />
          </section>

          {pastQuotes.length > 0 && (
            <section className="panel panel-section">
              <div className="panel-head">
                <h2 className="panel-title">
                  <FileText size={16} aria-hidden="true" />
                  Quotes
                </h2>
              </div>
              <ul className="quote-history">
                {pastQuotes.map((quote) => (
                  <li key={quote.id} className="quote-history-item">
                    <div className="quote-history-main">
                      <span className="quote-history-amount">{formatMoney(quote.estimated_cost) ?? '—'}</span>
                      <span className="muted">
                        Revision {quote.revision_no}, {formatDateTime(quote.decided_at ?? quote.quotation_date)}
                      </span>
                    </div>
                    <StatusBadge status={quote.decision} size="sm" />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="split-side">
          <section className="panel panel-section">
            <div className="panel-head">
              <h2 className="panel-title">History</h2>
            </div>
            <StatusTimeline
              entries={request.status_history ?? []}
              describeActor={(changedById) => (changedById === user?.id ? 'you' : 'the shop')}
            />
          </section>
        </aside>
      </div>
    </div>
  )
}
