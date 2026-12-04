import { ArrowRight, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth.js'
import { listActiveServices } from '../../services/catalogueService.js'
import '../../styles/catalogue.css'
import { getApiErrorMessage } from '../../utils/error.js'

function formatPriceInfo(priceType, price) {
  const formattedAmount =
    typeof price === 'number' ? `$${price.toFixed(2)}` : null

  if (priceType === 'fixed' && formattedAmount) {
    return { amount: formattedAmount, label: 'Fixed price' }
  }
  if (priceType === 'starting' && formattedAmount) {
    return { amount: `From ${formattedAmount}`, label: 'Starting price' }
  }
  return { amount: 'Quote after inspection', label: 'Requires diagnosis' }
}

export function CataloguePage() {
  const { user } = useAuth()
  const [services, setServices] = useState([])
  const [selectedCategory, setSelectedCategory] = useState('All')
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
          setError(
            getApiErrorMessage(err, 'Could not load the service catalogue.'),
          )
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

  function handleRetry() {
    setLoading(true)
    setError('')
    setReloadCount((count) => count + 1)
  }

  const categories = useMemo(() => {
    const unique = Array.from(new Set(services.map((item) => item.category)))
    return ['All', ...unique]
  }, [services])

  const groupedServices = useMemo(() => {
    const filtered =
      selectedCategory === 'All'
        ? services
        : services.filter((item) => item.category === selectedCategory)

    const groups = new Map()
    for (const service of filtered) {
      const list = groups.get(service.category) ?? []
      list.push(service)
      groups.set(service.category, list)
    }
    return Array.from(groups.entries())
  }, [services, selectedCategory])

  return (
    <section>
      <div className="page-header">
        <div>
          <h1 className="page-title">Repair Services</h1>
          <p className="page-subtitle">
            Browse available electronics repair services and transparent pricing.
          </p>
        </div>
        <Link to="/track" className="btn btn--ghost">
          <Search size={16} aria-hidden="true" />
          <span>Track Existing Repair</span>
        </Link>
      </div>

      {loading && (
        <div className="state-box" role="status">
          <p className="state-box-title">Loading services...</p>
        </div>
      )}

      {!loading && error && (
        <div className="state-box" role="alert">
          <p className="state-box-title">Unable to load services</p>
          <p className="state-box-text">{error}</p>
          <button
            type="button"
            className="btn btn--primary"
            onClick={handleRetry}
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !error && services.length === 0 && (
        <div className="state-box">
          <p className="state-box-title">No active services yet</p>
          <p className="state-box-text">
            {user?.role === 'admin'
              ? 'Add your first repair service from the Admin Services page.'
              : 'Please check back soon or contact the shop on WhatsApp.'}
          </p>
          {user?.role === 'admin' && (
            <Link to="/admin/services" className="btn btn--primary">
              Manage Services
            </Link>
          )}
        </div>
      )}

      {!loading && !error && services.length > 0 && (
        <>
          {categories.length > 2 && (
            <div className="category-tabs" role="tablist" aria-label="Service categories">
              {categories.map((category) => (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={selectedCategory === category}
                  className={
                    selectedCategory === category
                      ? 'category-tab category-tab--active'
                      : 'category-tab'
                  }
                  onClick={() => setSelectedCategory(category)}
                >
                  {category}
                </button>
              ))}
            </div>
          )}

          {groupedServices.map(([category, items]) => (
            <div key={category} className="category-section">
              <h2 className="category-heading">{category}</h2>
              <div className="service-grid">
                {items.map((service) => {
                  const pricing = formatPriceInfo(
                    service.price_type,
                    service.price,
                  )
                  return (
                    <article key={service.id} className="service-card">
                      <div>
                        <h3 className="service-card-title">{service.name}</h3>
                        <p className="service-card-desc">
                          {service.description ||
                            'Professional diagnostic and repair service.'}
                        </p>
                      </div>

                      <div className="service-card-footer">
                        <div className="service-price">
                          <span className="service-price-amount">
                            {pricing.amount}
                          </span>
                          <span className="service-price-type">
                            {pricing.label}
                          </span>
                        </div>

                        {user?.role === 'admin' ? (
                          <Link to="/admin/services" className="btn btn--ghost">
                            Manage
                          </Link>
                        ) : (
                          <Link
                            to={`/requests/new?serviceId=${service.id}`}
                            className="btn btn--primary"
                          >
                            <span>Request Repair</span>
                            <ArrowRight size={15} aria-hidden="true" />
                          </Link>
                        )}
                      </div>
                    </article>
                  )
                })}
              </div>
            </div>
          ))}
        </>
      )}
    </section>
  )
}
