import { ChevronLeft, ChevronRight, RefreshCw, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { listCustomers } from '../../services/adminService.js'
import '../../styles/admin.css'
import { getApiErrorMessage } from '../../utils/error.js'

const PAGE_SIZE = 10

function formatDate(value) {
  if (!value) {
    return '—'
  }
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString()
}

export function AdminCustomersPage() {
  const [page, setPage] = useState(1)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function loadCustomers() {
    setLoading(true)
    setError('')
    try {
      const data = await listCustomers(page, PAGE_SIZE)
      setResult(data)
    } catch (loadError) {
      setError(getApiErrorMessage(loadError, 'Could not load customers.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadCustomers()
  }, [page])

  const customers = result?.items ?? []
  const total = result?.total ?? 0
  const totalPages = result?.total_pages ?? 0
  const currentPage = result?.page ?? page

  return (
    <section className="admin-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Customers</h1>
          <p className="page-subtitle">
            View registered customer accounts and their account status.
          </p>
        </div>
        <button
          type="button"
          className="btn btn--ghost"
          onClick={loadCustomers}
          disabled={loading}
        >
          <RefreshCw size={16} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      <div className="admin-content-card">
        <div className="admin-list-heading">
          <div>
            <h2>Customer accounts</h2>
            <p>{loading ? 'Loading customers…' : `${total} registered customer${total === 1 ? '' : 's'}`}</p>
          </div>
          <span className="admin-count"><Users size={17} aria-hidden="true" /> {total}</span>
        </div>

        {!loading && error && (
          <div className="state-box" role="alert">
            <p className="state-box-title">Unable to load customers</p>
            <p className="state-box-text">{error}</p>
            <button type="button" className="btn btn--primary" onClick={loadCustomers}>
              Try again
            </button>
          </div>
        )}

        {loading && <p className="admin-state">Loading customer accounts...</p>}

        {!loading && !error && customers.length === 0 && (
          <p className="admin-state">No customers have registered yet.</p>
        )}

        {!loading && !error && customers.length > 0 && (
          <>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th scope="col">Customer</th>
                    <th scope="col">Email</th>
                    <th scope="col">Status</th>
                    <th scope="col">Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((customer) => (
                    <tr key={customer.id}>
                      <td data-label="Customer">{customer.full_name}</td>
                      <td data-label="Email">{customer.email}</td>
                      <td data-label="Status">
                        <span
                          className={`status-badge status-badge--${
                            customer.is_active ? 'success' : 'danger'
                          }`}
                        >
                          {customer.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td data-label="Joined">{formatDate(customer.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <nav className="admin-pagination" aria-label="Customer pages">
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
