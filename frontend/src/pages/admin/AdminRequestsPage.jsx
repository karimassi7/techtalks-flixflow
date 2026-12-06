import { ChevronLeft, ChevronRight, Eye, RefreshCw, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { listRepairRequests } from '../../services/adminService.js'
import '../../styles/admin.css'
import { getApiErrorMessage } from '../../utils/error.js'

const PAGE_SIZE = 20
const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'received', label: 'Received' },
  { value: 'diagnosis', label: 'Diagnosis' },
  { value: 'awaiting_quote_approval', label: 'Awaiting quote approval' },
  { value: 'quotation_approved', label: 'Quotation approved' },
  { value: 'quotation_rejected', label: 'Quotation rejected' },
  { value: 'repairing', label: 'Repairing' },
  { value: 'testing', label: 'Testing' },
  { value: 'ready_for_pickup', label: 'Ready for pickup' },
  { value: 'delivered', label: 'Delivered' },
]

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

export function AdminRequestsPage() {
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function loadRequests() {
    setLoading(true)
    setError('')
    try {
      const data = await listRepairRequests({ page, pageSize: PAGE_SIZE, status })
      setResult(data)
    } catch (loadError) {
      setError(getApiErrorMessage(loadError, 'Could not load repair requests.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadRequests()
  }, [page, status])

  const requests = result?.items ?? []
  const filteredRequests = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) {
      return requests
    }
    return requests.filter((request) =>
      [
        request.reference_number,
        request.customer?.full_name,
        request.customer?.email,
        request.device_brand,
        request.device_model,
        request.current_status,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query)),
    )
  }, [requests, search])

  const total = result?.total ?? 0
  const totalPages = result?.total_pages ?? 0
  const currentPage = result?.page ?? page

  function changeStatus(event) {
    setStatus(event.target.value)
    setPage(1)
  }

  return (
    <section className="admin-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Repair Requests</h1>
          <p className="page-subtitle">
            Review incoming customer repairs and their latest progress.
          </p>
        </div>
        <button
          type="button"
          className="btn btn--ghost"
          onClick={loadRequests}
          disabled={loading}
        >
          <RefreshCw size={16} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      <div className="admin-content-card">
        <div className="admin-list-heading">
          <div>
            <h2>All repair requests</h2>
            <p>
              {loading
                ? 'Loading requests…'
                : `${total} repair request${total === 1 ? '' : 's'}`}
            </p>
          </div>
          {!loading && <span className="admin-count">{total}</span>}
        </div>

        <div className="admin-toolbar">
          <label className="admin-search-field">
            <Search size={16} aria-hidden="true" />
            <span className="sr-only">Search this page of requests</span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search reference, customer, or device"
            />
          </label>
          <label className="admin-filter-field">
            <span>Status</span>
            <select value={status} onChange={changeStatus}>
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value || 'all'} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {!loading && error && (
          <div className="state-box" role="alert">
            <p className="state-box-title">Unable to load repair requests</p>
            <p className="state-box-text">{error}</p>
            <button type="button" className="btn btn--primary" onClick={loadRequests}>
              Try again
            </button>
          </div>
        )}

        {loading && <p className="admin-state">Loading repair requests...</p>}

        {!loading && !error && requests.length === 0 && (
          <p className="admin-state">No repair requests match this status.</p>
        )}

        {!loading && !error && requests.length > 0 && filteredRequests.length === 0 && (
          <p className="admin-state">No requests on this page match your search.</p>
        )}

        {!loading && !error && filteredRequests.length > 0 && (
          <>
            <div className="admin-table-wrap">
              <table className="admin-table admin-request-table">
                <thead>
                  <tr>
                    <th scope="col">Reference</th>
                    <th scope="col">Customer</th>
                    <th scope="col">Device</th>
                    <th scope="col">Status</th>
                    <th scope="col">Updated</th>
                    <th scope="col"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRequests.map((request) => (
                    <tr key={request.id}>
                      <td data-label="Reference" className="admin-reference">
                        {request.reference_number}
                      </td>
                      <td data-label="Customer">
                        <strong>{request.customer.full_name}</strong>
                        <span className="admin-secondary">{request.customer.email}</span>
                      </td>
                      <td data-label="Device">
                        <strong>{request.device_brand} {request.device_model}</strong>
                        <span className="admin-secondary">{request.device_type}</span>
                      </td>
                      <td data-label="Status">
                        <span className="status-badge status-badge--neutral">
                          {formatStatus(request.current_status)}
                        </span>
                      </td>
                      <td data-label="Updated">{formatDate(request.status_updated_at)}</td>
                      <td data-label="Actions">
                        <Link
                          to={`/admin/requests/${request.id}`}
                          state={{ request }}
                          className="btn btn--ghost"
                        >
                          <Eye size={15} aria-hidden="true" />
                          <span>View</span>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <nav className="admin-pagination" aria-label="Repair request pages">
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => setPage((current) => current - 1)}
                  disabled={loading || currentPage <= 1}
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                  Previous
                </button>
                <span>
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => setPage((current) => current + 1)}
                  disabled={loading || currentPage >= totalPages}
                >
                  Next
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </nav>
            )}
          </>
        )}
      </div>
    </section>
  )
}
