import { Send } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth.js'
import { listActiveServices } from '../../services/catalogueService.js'
import { submitRepairRequest } from '../../services/repairRequestService.js'
import '../../styles/auth.css'
import '../../styles/catalogue.css'
import '../../styles/requests.css'
import { getApiErrorMessage } from '../../utils/error.js'
import {
  getRecentRequests,
  saveRecentRequest,
} from '../../utils/recentRequests.js'

const DEVICE_TYPES = [
  { value: 'smartphone', label: 'Smartphone' },
  { value: 'laptop', label: 'Laptop' },
  { value: 'other', label: 'Other Electronics' },
]

function formatServicePricing(service) {
  if (!service) {
    return ''
  }
  if (service.price_type === 'fixed' && typeof service.price === 'number') {
    return `$${service.price.toFixed(2)} (Fixed)`
  }
  if (service.price_type === 'starting' && typeof service.price === 'number') {
    return `From $${service.price.toFixed(2)}`
  }
  return 'Requires diagnosis'
}

export function SubmitRequestPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const preselectedServiceId = searchParams.get('serviceId') ?? ''

  const [services, setServices] = useState([])
  const [loadingServices, setLoadingServices] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  const [serviceId, setServiceId] = useState(preselectedServiceId)
  const [deviceType, setDeviceType] = useState('smartphone')
  const [deviceBrand, setDeviceBrand] = useState('')
  const [deviceModel, setDeviceModel] = useState('')
  const [problemDescription, setProblemDescription] = useState('')

  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const recentRequests = useMemo(
    () => getRecentRequests(user?.id),
    [user?.id],
  )

  useEffect(() => {
    let cancelled = false

    listActiveServices()
      .then((data) => {
        if (cancelled) {
          return
        }
        const activeList = Array.isArray(data) ? data : []
        setServices(activeList)
        setLoadError('')

        if (activeList.length > 0) {
          setServiceId((current) => {
            const matches = activeList.some(
              (item) => String(item.id) === String(current),
            )
            return matches ? String(current) : String(activeList[0].id)
          })
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(
            getApiErrorMessage(err, 'Could not load available repair services.'),
          )
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingServices(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [reloadCount])

  const selectedService = useMemo(
    () => services.find((item) => String(item.id) === String(serviceId)) ?? null,
    [services, serviceId],
  )

  function handleRetryLoad() {
    setLoadingServices(true)
    setLoadError('')
    setReloadCount((count) => count + 1)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSubmitError('')

    const trimmedBrand = deviceBrand.trim()
    const trimmedModel = deviceModel.trim()
    const trimmedProblem = problemDescription.trim()

    if (!serviceId) {
      setSubmitError('Please select a repair service.')
      return
    }
    if (!trimmedBrand) {
      setSubmitError('Device brand is required.')
      return
    }
    if (!trimmedModel) {
      setSubmitError('Device model is required.')
      return
    }
    if (trimmedProblem.length < 10 || trimmedProblem.length > 1000) {
      setSubmitError(
        'Problem description must be between 10 and 1000 characters.',
      )
      return
    }

    setSubmitting(true)
    try {
      const created = await submitRepairRequest({
        serviceId: Number(serviceId),
        deviceType,
        deviceBrand: trimmedBrand,
        deviceModel: trimmedModel,
        problemDescription: trimmedProblem,
      })

      saveRecentRequest(user?.id, {
        id: created.id,
        reference_number: created.reference_number,
        device_brand: trimmedBrand,
        device_model: trimmedModel,
        created_at: created.created_at,
      })

      navigate(`/requests/${created.id}`, {
        state: {
          justSubmitted: true,
          referenceNumber: created.reference_number,
        },
      })
    } catch (err) {
      setSubmitError(
        getApiErrorMessage(err, 'Failed to submit repair request.'),
      )
    } finally {
      setSubmitting(false)
    }
  }

  const trimmedProblemLength = problemDescription.trim().length
  const counterInvalid =
    trimmedProblemLength > 0 &&
    (trimmedProblemLength < 10 || trimmedProblemLength > 1000)

  return (
    <section className="request-page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Submit Repair Request</h1>
          <p className="page-subtitle">
            Tell us about your device and the issue so our technicians can review it.
          </p>
        </div>
        <Link to="/" className="btn btn--ghost">
          Browse Services
        </Link>
      </div>

      {loadingServices && (
        <div className="state-box" role="status">
          <p className="state-box-title">Loading available services...</p>
        </div>
      )}

      {!loadingServices && loadError && (
        <div className="state-box" role="alert">
          <p className="state-box-title">Unable to load services</p>
          <p className="state-box-text">{loadError}</p>
          <button
            type="button"
            className="btn btn--primary"
            onClick={handleRetryLoad}
          >
            Retry
          </button>
        </div>
      )}

      {!loadingServices && !loadError && services.length === 0 && (
        <div className="state-box">
          <p className="state-box-title">No active services available</p>
          <p className="state-box-text">
            Repair requests can only be submitted for active services in our catalogue.
          </p>
          <Link to="/" className="btn btn--ghost">
            Back to Catalogue
          </Link>
        </div>
      )}

      {!loadingServices && !loadError && services.length > 0 && (
        <div className="request-card">
          {submitError && (
            <div className="form-alert form-alert--error" role="alert">
              {submitError}
            </div>
          )}

          <form className="request-form" onSubmit={handleSubmit} noValidate>
            <div className="form-group">
              <label htmlFor="request-service" className="form-label">
                Repair Service
              </label>
              <select
                id="request-service"
                className="form-select"
                value={serviceId}
                onChange={(event) => setServiceId(event.target.value)}
                required
              >
                {services.map((service) => (
                  <option key={service.id} value={service.id}>
                    {service.category} — {service.name} (
                    {formatServicePricing(service)})
                  </option>
                ))}
              </select>
            </div>

            {selectedService && (
              <div className="service-summary-box">
                <div className="service-summary-header">
                  <span>{selectedService.name}</span>
                  <span>{formatServicePricing(selectedService)}</span>
                </div>
                {selectedService.description && (
                  <p className="service-summary-desc">
                    {selectedService.description}
                  </p>
                )}
              </div>
            )}

            <div className="form-group">
              <label htmlFor="request-device-type" className="form-label">
                Device Type
              </label>
              <select
                id="request-device-type"
                className="form-select"
                value={deviceType}
                onChange={(event) => setDeviceType(event.target.value)}
                required
              >
                {DEVICE_TYPES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="request-brand" className="form-label">
                  Brand
                </label>
                <input
                  id="request-brand"
                  type="text"
                  className="form-input"
                  value={deviceBrand}
                  onChange={(event) => setDeviceBrand(event.target.value)}
                  placeholder="e.g. Apple, Samsung, Dell"
                  maxLength={100}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="request-model" className="form-label">
                  Model
                </label>
                <input
                  id="request-model"
                  type="text"
                  className="form-input"
                  value={deviceModel}
                  onChange={(event) => setDeviceModel(event.target.value)}
                  placeholder="e.g. iPhone 14 Pro, XPS 13"
                  maxLength={100}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="request-problem" className="form-label">
                Problem Description
              </label>
              <textarea
                id="request-problem"
                className="form-textarea"
                value={problemDescription}
                onChange={(event) => setProblemDescription(event.target.value)}
                placeholder="Describe what happened to your device and any symptoms you noticed (10–1000 characters)..."
                minLength={10}
                maxLength={1000}
                required
              />
              <div className="field-hint-row">
                <span>Minimum 10 characters</span>
                <span className={counterInvalid ? 'char-counter--invalid' : ''}>
                  {trimmedProblemLength} / 1000
                </span>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn--primary btn--full"
              disabled={submitting}
            >
              <Send size={16} aria-hidden="true" />
              <span>
                {submitting ? 'Submitting request...' : 'Submit Repair Request'}
              </span>
            </button>
          </form>
        </div>
      )}

      {recentRequests.length > 0 && (
        <div className="request-card">
          <h2 className="recent-requests-title">Your Recent Requests</h2>
          <ul className="recent-requests-list">
            {recentRequests.map((item) => (
              <li key={item.id} className="recent-request-item">
                <div>
                  <span className="recent-request-ref">
                    {item.reference_number}
                  </span>
                  <span className="recent-request-device">
                    {item.device_brand} {item.device_model}
                  </span>
                </div>
                <Link to={`/requests/${item.id}`} className="btn btn--ghost">
                  View Details
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
