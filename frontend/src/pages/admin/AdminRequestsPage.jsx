import { Inbox, RefreshCw, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ReferenceTag } from '../../components/RepairProgress.jsx'
import { StatusBadge } from '../../components/StatusBadge.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { PageHeader, Pagination, SegmentedControl } from '../../components/ui/Controls.jsx'
import { Alert, EmptyState, Skeleton } from '../../components/ui/Feedback.jsx'
import { listRepairRequests } from '../../services/adminService.js'
import '../../styles/admin.css'
import { getApiErrorMessage } from '../../utils/error.js'
import { formatDateTime, formatRelative, formatStatus } from '../../utils/format.js'
import { ADMIN_STATUS_FILTERS } from '../../utils/statuses.js'

const PAGE_SIZE = 20

function TableSkeleton({ rows = 6 }) {
  return Array.from({ length: rows }, (_, index) => (
    <tr key={index} aria-hidden="true">
      <td><Skeleton width={110} height={16} /></td>
      <td><Skeleton width={140} height={14} /><Skeleton width={180} height={11} className="skeleton-gap" /></td>
      <td><Skeleton width={120} height={14} /></td>
      <td><Skeleton width={96} height={22} radius={999} /></td>
      <td><Skeleton width={70} height={12} /></td>
    </tr>
  ))
}

export function AdminRequestsPage() {
  const navigate = useNavigate()
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadTick, setReloadTick] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    listRepairRequests({ page, pageSize: PAGE_SIZE, status })
      .then((data) => {
        if (!cancelled) setResult(data)
      })
      .catch((err) => {
        if (!cancelled) setError(getApiErrorMessage(err, 'Check your connection and try again.'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [page, status, reloadTick])

  const requests = useMemo(() => result?.items ?? [], [result])
  const visible = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return requests
    return requests.filter((request) =>
      [
        request.reference_number,
        request.customer?.full_name,
        request.customer?.email,
        request.device_brand,
        request.device_model,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query)),
    )
  }, [requests, search])

  const statusLabel = ADMIN_STATUS_FILTERS.find((option) => option.value === status)?.label

  function changeStatus(value) {
    setStatus(value)
    setPage(1)
  }

  function openRequest(request) {
    navigate(`/admin/requests/${request.id}`, { state: { request } })
  }

  const showTable = loading || (!error && visible.length > 0)

  return (
    <div className="admin-page">
      <PageHeader
        title="Requests"
        description={
          loading && !result
            ? 'Loading the queue…'
            : `${result?.total ?? 0} ${result?.total === 1 ? 'request' : 'requests'}${status ? ` in ${statusLabel}` : ''}`
        }
        actions={
          <Button icon={RefreshCw} onClick={() => setReloadTick((tick) => tick + 1)} disabled={loading}>
            Refresh
          </Button>
        }
      />

      <div className="panel">
        <div className="toolbar">
          <SegmentedControl
            label="Filter by status"
            options={ADMIN_STATUS_FILTERS}
            value={status}
            onChange={changeStatus}
            size="sm"
            scroll
          />
          <label className="search-field">
            <Search size={15} aria-hidden="true" />
            <span className="sr-only">Search this page</span>
            <input
              type="search"
              className="input"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Reference, customer or device"
            />
          </label>
        </div>

        {error && !loading && (
          <div className="panel-section">
            <Alert
              tone="error"
              title="Couldn’t load requests"
              action={
                <Button size="sm" icon={RefreshCw} onClick={() => setReloadTick((tick) => tick + 1)}>
                  Try again
                </Button>
              }
            >
              {error}
            </Alert>
          </div>
        )}

        {!loading && !error && requests.length === 0 && (
          <EmptyState icon={Inbox} title={status ? `Nothing in “${statusLabel}”` : 'No requests yet'}
            action={status && <Button size="sm" onClick={() => changeStatus('')}>Show all requests</Button>}
          >
            {status
              ? 'No repairs are at this stage right now.'
              : 'New repair requests from customers will appear here.'}
          </EmptyState>
        )}

        {!loading && !error && requests.length > 0 && visible.length === 0 && (
          <EmptyState icon={Search} title="No matches on this page" compact
            action={<Button size="sm" onClick={() => setSearch('')}>Clear search</Button>}
          >
            Search only looks at the requests shown on this page.
          </EmptyState>
        )}

        {showTable && (
          <div className="table-wrap">
            <table className="table table--interactive table--stack">
              <thead>
                <tr>
                  <th scope="col">Reference</th>
                  <th scope="col">Customer</th>
                  <th scope="col">Device</th>
                  <th scope="col">Status</th>
                  <th scope="col">Updated</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <TableSkeleton />
                ) : (
                  visible.map((request) => (
                    <tr key={request.id} onClick={() => openRequest(request)}>
                      <td data-label="Reference">
                        <Link
                          to={`/admin/requests/${request.id}`}
                          state={{ request }}
                          className="cell-link"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <ReferenceTag value={request.reference_number} size="sm" />
                        </Link>
                      </td>
                      <td data-label="Customer">
                        <span className="cell-primary">{request.customer.full_name}</span>
                        <span className="cell-secondary">{request.customer.email}</span>
                      </td>
                      <td data-label="Device">
                        <span className="cell-primary">
                          {request.device_brand} {request.device_model}
                        </span>
                        <span className="cell-secondary">{formatStatus(request.device_type)}</span>
                      </td>
                      <td data-label="Status">
                        <StatusBadge status={request.current_status} size="sm" />
                      </td>
                      <td data-label="Updated" title={formatDateTime(request.status_updated_at)}>
                        <span className="cell-secondary cell-time">{formatRelative(request.status_updated_at)}</span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          page={result?.page ?? page}
          totalPages={result?.total_pages ?? 0}
          total={result?.total}
          onChange={setPage}
          disabled={loading}
          label="Request pages"
        />
      </div>
    </div>
  )
}
