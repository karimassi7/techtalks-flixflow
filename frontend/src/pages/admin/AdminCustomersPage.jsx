import { RefreshCw, Search, Users } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Badge } from '../../components/StatusBadge.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { PageHeader, Pagination } from '../../components/ui/Controls.jsx'
import { Alert, EmptyState, Skeleton } from '../../components/ui/Feedback.jsx'
import { listCustomers } from '../../services/adminService.js'
import '../../styles/admin.css'
import { getApiErrorMessage } from '../../utils/error.js'
import { formatDate, initials } from '../../utils/format.js'

const PAGE_SIZE = 20

export function AdminCustomersPage() {
  const [page, setPage] = useState(1)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadTick, setReloadTick] = useState(0)
  const [search, setSearch] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    listCustomers(page, PAGE_SIZE)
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
  }, [page, reloadTick])

  const customers = useMemo(() => result?.items ?? [], [result])
  const visible = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return customers
    return customers.filter((customer) =>
      [customer.full_name, customer.email].some((value) => value?.toLowerCase().includes(query)),
    )
  }, [customers, search])
  const total = result?.total ?? 0

  return (
    <div className="admin-page">
      <PageHeader
        title="Customers"
        description={loading && !result ? 'Loading accounts…' : `${total} registered ${total === 1 ? 'customer' : 'customers'}`}
        actions={
          <Button icon={RefreshCw} onClick={() => setReloadTick((tick) => tick + 1)} disabled={loading}>
            Refresh
          </Button>
        }
      />

      {error && !loading ? (
        <Alert
          tone="error"
          title="Couldn’t load customers"
          action={
            <Button size="sm" icon={RefreshCw} onClick={() => setReloadTick((tick) => tick + 1)}>
              Try again
            </Button>
          }
        >
          {error}
        </Alert>
      ) : (
        <div className="panel">
          {(loading || customers.length > 0) && (
            <div className="toolbar toolbar--end">
              <label className="search-field">
                <Search size={15} aria-hidden="true" />
                <span className="sr-only">Search this page</span>
                <input
                  type="search"
                  className="input"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Name or email"
                />
              </label>
            </div>
          )}

          {!loading && customers.length === 0 && (
            <EmptyState icon={Users} title="No customers yet">
              Customers appear here after they create an account on the site.
            </EmptyState>
          )}

          {!loading && customers.length > 0 && visible.length === 0 && (
            <EmptyState icon={Search} title="No matches on this page" compact
              action={<Button size="sm" onClick={() => setSearch('')}>Clear search</Button>}
            >
              Search only looks at the customers shown on this page.
            </EmptyState>
          )}

          {(loading || visible.length > 0) && (
            <div className="table-wrap">
              <table className="table table--stack">
                <thead>
                  <tr>
                    <th scope="col">Customer</th>
                    <th scope="col">Account</th>
                    <th scope="col">Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {loading
                    ? [0, 1, 2, 3, 4].map((row) => (
                        <tr key={row} aria-hidden="true">
                          <td>
                            <div className="person">
                              <Skeleton width={32} height={32} radius={999} />
                              <div>
                                <Skeleton width={140} height={14} />
                                <Skeleton width={180} height={11} className="skeleton-gap" />
                              </div>
                            </div>
                          </td>
                          <td><Skeleton width={64} height={22} radius={999} /></td>
                          <td><Skeleton width={90} height={12} /></td>
                        </tr>
                      ))
                    : visible.map((customer) => (
                        <tr key={customer.id}>
                          <td data-label="Customer">
                            <div className="person">
                              <span className="avatar" aria-hidden="true">
                                {initials(customer.full_name)}
                              </span>
                              <div className="person-text">
                                <span className="cell-primary">{customer.full_name}</span>
                                <a className="cell-secondary cell-mail" href={`mailto:${customer.email}`}>
                                  {customer.email}
                                </a>
                              </div>
                            </div>
                          </td>
                          <td data-label="Account">
                            <Badge tone={customer.is_active ? 'accent' : 'neutral'} size="sm">
                              {customer.is_active ? 'Active' : 'Disabled'}
                            </Badge>
                          </td>
                          <td data-label="Joined" className="cell-secondary cell-time">
                            {formatDate(customer.created_at)}
                          </td>
                        </tr>
                      ))}
                </tbody>
              </table>
            </div>
          )}

          <Pagination
            page={result?.page ?? page}
            totalPages={result?.total_pages ?? 0}
            total={total}
            onChange={setPage}
            disabled={loading}
            label="Customer pages"
          />
        </div>
      )}
    </div>
  )
}
