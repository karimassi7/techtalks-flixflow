import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { StatusBadge } from '../../components/StatusBadge.jsx'
import { listRepairRequests } from '../../services/adminService.js'
import '../../styles/auth.css'
import '../../styles/catalogue.css'
import '../../styles/requests.css'
import '../../styles/admin.css'
import { getApiErrorMessage } from '../../utils/error.js'
import { STATUS_OPTIONS } from '../../utils/statuses.js'

const PAGE_SIZE = 20

function formatLabel(value) {
  return value
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

function formatDateTime(value) {
  if (!value) {
    return ''
  }
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString()
}

export function AdminRequestsPage() {
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState('')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadTick, setReloadTick] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)

    listRepairRequests({
      page,
      pageSize: PAGE_SIZE,
      status: statusFilter || undefined,
    })
      .then((result) => {
        if (cancelled) {
          return
        }
        setData(result)
        setError('')
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getApiErrorMessage(err, 'Unable to load repair requests.'))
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
  }, [page, statusFilter, reloadTick])

  function handleFilterChange(event) {
    setStatusFilter(event.target.value)
    setPage(1)
  }

  const items = data?.items ?? []
  const totalPages = data?.total_pages ?? 0

  return (
    <section className="admin-page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Repair Requests</h1>
          <p className="page-subtitle">
            Review incoming requests, record diagnoses and update repair
            progress.
          </p>
        </div>
        <button
          type="button"
          className="btn btn--ghost"
          onClick={() => setReloadTick((tick) => tick + 1)}
          disabled={loading}
        >
          Refresh
        </button>
      </div>

      <div className="admin-toolbar">
        <label htmlFor="admin-status-filter" className="form-label">
          Status
        </label>
        <select
          id="admin-status-filter"
          className="form-select"
          value={statusFilter}
          onChange={handleFilterChange}
        >
          <option value="">All statuses</option>
          {STATUS_OPTIONS.map((status) => (
            <option key={status} value={status}>
              {formatLabel(status)}
            </option>
          ))}
        </select>
        {data && (
          <span className="detail-meta">
            {data.total} {data.total === 1 ? 'request' : 'requests'}
          </span>
        )}
      </div>

      {error && (
        <div className="form-alert form-alert--error" role="alert">
          {error}
        </div>
      )}

      {loading && !data && (
        <div className="state-box" role="status">
          <p className="state-box-title">Loading repair requests...</p>
        </div>
      )}

      {data && items.length === 0 && !error && (
        <div className="state-box">
          <p className="state-box-title">No repair requests found</p>
          <p className="state-box-text">
            {statusFilter
              ? 'No requests match this status filter.'
              : 'New requests will appear here once customers submit them.'}
          </p>
        </div>
      )}

      {items.length > 0 && (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Customer</th>
                <th>Device</th>
                <th>Status</th>
                <th>Last update</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong>{item.reference_number}</strong>
                  </td>
                  <td>
                    {item.customer.full_name}
                    <span className="admin-cell-sub">{item.customer.email}</span>
                  </td>
                  <td>
                    {item.device_brand} {item.device_model}
                    <span className="admin-cell-sub">{item.device_type}</span>
                  </td>
                  <td>
                    <StatusBadge status={item.current_status} />
                  </td>
                  <td>{formatDateTime(item.status_updated_at)}</td>
                  <td>
                    <Link
                      to={`/admin/requests/${item.id}`}
                      state={{ customer: item.customer }}
                      className="btn btn--ghost"
                    >
                      Manage
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="admin-pagination">
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            disabled={page <= 1 || loading}
          >
            Previous
          </button>
          <span className="detail-meta">
            Page {data.page} of {totalPages}
          </span>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
            disabled={page >= totalPages || loading}
          >
            Next
          </button>
        </div>
      )}
    </section>
  )
}
