import { PackageOpen, RefreshCw } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { TrackForm } from '../../components/TrackForm.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { SegmentedControl } from '../../components/ui/Controls.jsx'
import { Alert, EmptyState, LoadingRegion, Skeleton } from '../../components/ui/Feedback.jsx'
import { useAuth } from '../../hooks/useAuth.js'
import { listActiveServices } from '../../services/catalogueService.js'
import '../../styles/catalogue.css'
import { getApiErrorMessage } from '../../utils/error.js'
import { formatServicePrice } from '../../utils/format.js'

const ALL = ''

function PriceListSkeleton() {
  return (
    <LoadingRegion label="Loading repair prices">
      <div className="price-list">
        {[0, 1].map((group) => (
          <section key={group} className="price-group">
            <Skeleton width={120} height={18} />
            <ul className="price-rows">
              {[0, 1, 2].map((row) => (
                <li key={row} className="price-row">
                  <div className="price-row-main">
                    <Skeleton width="40%" height={16} />
                    <Skeleton width="70%" height={12} />
                  </div>
                  <Skeleton width={80} height={18} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </LoadingRegion>
  )
}

export function CataloguePage() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'
  const [services, setServices] = useState([])
  const [category, setCategory] = useState(ALL)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    let cancelled = false
    listActiveServices()
      .then((data) => {
        if (!cancelled) {
          setServices(Array.isArray(data) ? data : [])
          setError('')
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getApiErrorMessage(err, 'Check your connection and try again.'))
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
  }, [reloadCount])

  function retry() {
    setLoading(true)
    setError('')
    setReloadCount((count) => count + 1)
  }

  const categories = useMemo(
    () => Array.from(new Set(services.map((item) => item.category))),
    [services],
  )

  const groups = useMemo(() => {
    const visible = category === ALL ? services : services.filter((item) => item.category === category)
    const map = new Map()
    for (const service of visible) {
      map.set(service.category, [...(map.get(service.category) ?? []), service])
    }
    return Array.from(map.entries())
  }, [services, category])

  return (
    <div className="catalogue">
      <header className="catalogue-hero">
        <div className="catalogue-hero-text">
          <h1 className="catalogue-title">Phone and laptop repair, with clear prices.</h1>
          <p className="catalogue-lede">
            Pick a service and request a repair online. The shop inspects your device and sends you a
            quote to approve or decline.
          </p>
        </div>
        <div className="catalogue-track">
          <p className="catalogue-track-label">Already dropped off a device?</p>
          <TrackForm />
        </div>
      </header>

      {loading && <PriceListSkeleton />}

      {!loading && error && (
        <Alert
          tone="error"
          title="Couldn’t load repair prices"
          action={
            <Button size="sm" icon={RefreshCw} onClick={retry}>
              Try again
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      {!loading && !error && services.length === 0 && (
        <div className="panel">
          <EmptyState
            icon={PackageOpen}
            title={isAdmin ? 'Your price list is empty' : 'Prices are coming soon'}
            action={
              isAdmin && (
                <Button variant="primary" to="/admin/services">
                  Add your first service
                </Button>
              )
            }
          >
            {isAdmin
              ? 'Add services so customers can see prices and request repairs.'
              : 'The shop is updating its services. Message us on WhatsApp for a price in the meantime.'}
          </EmptyState>
        </div>
      )}

      {!loading && !error && services.length > 0 && (
        <>
          {categories.length > 1 && (
            <div className="catalogue-filter">
              <SegmentedControl
                label="Filter by device"
                value={category}
                onChange={setCategory}
                scroll
                options={[
                  { value: ALL, label: 'All' },
                  ...categories.map((name) => ({ value: name, label: name })),
                ]}
              />
            </div>
          )}

          <div className="price-list">
            {groups.map(([groupName, items], groupIndex) => (
              // Ids come from the position, not the name: names can contain spaces,
              // which would break the aria-labelledby reference.
              <section key={groupName} className="price-group" aria-labelledby={`price-group-${groupIndex}`}>
                <h2 id={`price-group-${groupIndex}`} className="price-group-title">
                  {groupName}{' '}
                  <span className="price-group-count">
                    {items.length}
                    <span className="sr-only"> {items.length === 1 ? 'service' : 'services'}</span>
                  </span>
                </h2>
                <ul className="price-rows">
                  {items.map((service) => {
                    const price = formatServicePrice(service)
                    return (
                      <li key={service.id} className="price-row">
                        <div className="price-row-main">
                          <h3 className="price-row-name">{service.name}</h3>
                          {service.description && <p className="price-row-desc">{service.description}</p>}
                        </div>
                        <div className="price-row-price">
                          <span className="price-amount">{price.amount}</span>
                          <span className="price-note">{price.note}</span>
                        </div>
                        <div className="price-row-action">
                          {isAdmin ? (
                            <Button size="sm" variant="ghost" to="/admin/services">
                              Edit
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              to={`/requests/new?serviceId=${service.id}`}
                              aria-label={`Request ${service.name}`}
                            >
                              Request
                            </Button>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
