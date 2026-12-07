import { Laptop, PackageOpen, Plug, RefreshCw, Smartphone } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button.jsx'
import { PageHeader, SegmentedControl } from '../../components/ui/Controls.jsx'
import { Alert, EmptyState, LoadingRegion, Skeleton } from '../../components/ui/Feedback.jsx'
import { Field } from '../../components/ui/Field.jsx'
import { useAuth } from '../../hooks/useAuth.js'
import { useToast } from '../../hooks/useToast.js'
import { listActiveServices } from '../../services/catalogueService.js'
import { submitRepairRequest } from '../../services/repairRequestService.js'
import '../../styles/requests.css'
import { getApiErrorMessage } from '../../utils/error.js'
import { formatServicePrice } from '../../utils/format.js'
import { saveRecentRequest } from '../../utils/recentRequests.js'

const DEVICE_TYPES = [
  { value: 'smartphone', label: 'Phone', icon: Smartphone },
  { value: 'laptop', label: 'Laptop', icon: Laptop },
  { value: 'other', label: 'Other', icon: Plug },
]

const PROBLEM_MIN = 10
const PROBLEM_MAX = 1000

function validate(values) {
  const errors = {}
  if (!values.serviceId) {
    errors.serviceId = 'Choose the service closest to your problem.'
  }
  if (!values.deviceBrand.trim()) {
    errors.deviceBrand = 'Enter the brand, like Apple or Samsung.'
  }
  if (!values.deviceModel.trim()) {
    errors.deviceModel = 'Enter the model, like iPhone 13.'
  }
  const problemLength = values.problemDescription.trim().length
  if (problemLength < PROBLEM_MIN) {
    errors.problemDescription = `Describe the problem in at least ${PROBLEM_MIN} characters.`
  } else if (problemLength > PROBLEM_MAX) {
    errors.problemDescription = `Keep it under ${PROBLEM_MAX} characters.`
  }
  return errors
}

function FormSkeleton() {
  return (
    <LoadingRegion label="Loading services">
      <div className="panel panel-section form-stack">
        {[0, 1, 2, 3].map((row) => (
          <div key={row} className="field">
            <Skeleton width={110} height={14} />
            <Skeleton height={40} radius={8} />
          </div>
        ))}
      </div>
    </LoadingRegion>
  )
}

export function SubmitRequestPage() {
  const { user } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const [services, setServices] = useState([])
  const [loadingServices, setLoadingServices] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  const [values, setValues] = useState({
    serviceId: searchParams.get('serviceId') ?? '',
    deviceType: 'smartphone',
    deviceBrand: '',
    deviceModel: '',
    problemDescription: '',
  })
  const [touched, setTouched] = useState({})
  const [submitted, setSubmitted] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let cancelled = false
    listActiveServices()
      .then((data) => {
        if (cancelled) {
          return
        }
        const list = Array.isArray(data) ? data : []
        setServices(list)
        setLoadError('')
        // Keep a pre-selected service only if it is still active.
        setValues((current) => ({
          ...current,
          serviceId: list.some((item) => String(item.id) === String(current.serviceId))
            ? String(current.serviceId)
            : '',
        }))
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(getApiErrorMessage(err, 'Check your connection and try again.'))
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

  const servicesByCategory = useMemo(() => {
    const map = new Map()
    for (const service of services) {
      map.set(service.category, [...(map.get(service.category) ?? []), service])
    }
    return Array.from(map.entries())
  }, [services])

  const selectedService = services.find((item) => String(item.id) === String(values.serviceId)) ?? null
  const selectedPrice = formatServicePrice(selectedService)
  const errors = validate(values)
  const showError = (name) => (submitted || touched[name] ? errors[name] : undefined)
  const problemLength = values.problemDescription.trim().length

  function setField(name, value) {
    setValues((current) => ({ ...current, [name]: value }))
  }

  function change(event) {
    setField(event.target.name, event.target.value)
  }

  function blur(event) {
    const { name } = event.target
    setTouched((current) => ({ ...current, [name]: true }))
  }

  function retryLoad() {
    setLoadingServices(true)
    setLoadError('')
    setReloadCount((count) => count + 1)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSubmitted(true)
    setSubmitError('')
    const firstInvalid = Object.keys(errors)[0]
    if (firstInvalid) {
      document.querySelector(`[name="${firstInvalid}"]`)?.focus()
      return
    }

    setSubmitting(true)
    try {
      const deviceBrand = values.deviceBrand.trim()
      const deviceModel = values.deviceModel.trim()
      const created = await submitRepairRequest({
        serviceId: Number(values.serviceId),
        deviceType: values.deviceType,
        deviceBrand,
        deviceModel,
        problemDescription: values.problemDescription.trim(),
      })
      saveRecentRequest(user?.id, {
        id: created.id,
        reference_number: created.reference_number,
        device_brand: deviceBrand,
        device_model: deviceModel,
        created_at: created.created_at,
      })
      toast.success('Repair requested', `Your reference is ${created.reference_number}.`)
      navigate(`/requests/${created.id}`)
    } catch (err) {
      setSubmitError(getApiErrorMessage(err, 'Your request wasn’t sent. Try again in a moment.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="submit-page">
      <PageHeader
        title="Request a repair"
        description="Tell us about the device and what’s wrong. It takes about a minute."
      />

      {loadingServices && <FormSkeleton />}

      {!loadingServices && loadError && (
        <Alert
          tone="error"
          title="Couldn’t load services"
          action={
            <Button size="sm" icon={RefreshCw} onClick={retryLoad}>
              Try again
            </Button>
          }
        >
          {loadError}
        </Alert>
      )}

      {!loadingServices && !loadError && services.length === 0 && (
        <div className="panel">
          <EmptyState icon={PackageOpen} title="No services are open for requests" action={<Button to="/">See prices</Button>}>
            The shop isn’t taking online requests right now. Message us on WhatsApp instead.
          </EmptyState>
        </div>
      )}

      {!loadingServices && !loadError && services.length > 0 && (
        <div className="split split--side-last">
          <form className="panel" onSubmit={handleSubmit} noValidate>
            <fieldset className="panel-section form-section">
              <legend className="form-section-title">Service</legend>
              <Field id="request-service" label="What do you need?" error={showError('serviceId')}>
                <select className="input" name="serviceId" value={values.serviceId} onChange={change} onBlur={blur}>
                  <option value="" disabled>
                    Choose a service
                  </option>
                  {servicesByCategory.map(([category, items]) => (
                    <optgroup key={category} label={category}>
                      {items.map((service) => (
                        <option key={service.id} value={service.id}>
                          {service.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </Field>
            </fieldset>

            <fieldset className="panel-section form-section">
              <legend className="form-section-title">Device</legend>
              <div className="form-stack">
                <div className="field">
                  <span className="field-label" id="device-type-label">
                    Type
                  </span>
                  <SegmentedControl
                    label="Device type"
                    name="deviceType"
                    value={values.deviceType}
                    onChange={(value) => setField('deviceType', value)}
                    options={DEVICE_TYPES}
                  />
                </div>
                <div className="form-grid">
                  <Field id="request-brand" label="Brand" error={showError('deviceBrand')}>
                    <input
                      className="input"
                      name="deviceBrand"
                      value={values.deviceBrand}
                      onChange={change}
                      onBlur={blur}
                      placeholder="Apple"
                      maxLength={100}
                      autoComplete="off"
                    />
                  </Field>
                  <Field id="request-model" label="Model" error={showError('deviceModel')}>
                    <input
                      className="input"
                      name="deviceModel"
                      value={values.deviceModel}
                      onChange={change}
                      onBlur={blur}
                      placeholder="iPhone 13"
                      maxLength={100}
                      autoComplete="off"
                    />
                  </Field>
                </div>
              </div>
            </fieldset>

            <fieldset className="panel-section form-section">
              <legend className="form-section-title">Problem</legend>
              <Field
                id="request-problem"
                label="What’s wrong with it?"
                error={showError('problemDescription')}
                hint="When it started, what you see, and anything you’ve already tried."
                aside={
                  <span className={`char-count ${problemLength > PROBLEM_MAX ? 'char-count--over' : ''}`}>
                    {problemLength}/{PROBLEM_MAX}
                  </span>
                }
              >
                <textarea
                  className="input"
                  name="problemDescription"
                  value={values.problemDescription}
                  onChange={change}
                  onBlur={blur}
                  rows={5}
                  placeholder="The screen cracked after a drop. Touch still works at the top but not the bottom."
                />
              </Field>
            </fieldset>

            <div className="panel-section form-submit">
              {submitError && <Alert tone="error">{submitError}</Alert>}
              <Button type="submit" variant="primary" size="lg" loading={submitting}>
                {submitting ? 'Sending request' : 'Send repair request'}
              </Button>
              <p className="muted">The shop reviews your request and sends you a quote to approve or decline.</p>
            </div>
          </form>

          <aside className="split-side">
            <div className="panel panel-section">
              <p className="subheading">Selected service</p>
              {selectedService ? (
                <div className="service-summary">
                  <p className="service-summary-name">{selectedService.name}</p>
                  <p className="service-summary-price">{selectedPrice.amount}</p>
                  <p className="muted">{selectedPrice.note}</p>
                  {selectedService.description && (
                    <p className="service-summary-desc">{selectedService.description}</p>
                  )}
                </div>
              ) : (
                <p className="muted">Choose a service to see its price.</p>
              )}
            </div>

            <div className="panel panel-section">
              <p className="subheading">What happens next</p>
              <ol className="next-steps">
                <li>
                  <strong>We inspect your device</strong>
                  <span>A technician checks the problem and prepares a quote.</span>
                </li>
                <li>
                  <strong>You approve the quote</strong>
                  <span>Approve or decline it here.</span>
                </li>
                <li>
                  <strong>We repair and test it</strong>
                  <span>Follow each step here until it’s ready for pickup.</span>
                </li>
              </ol>
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
