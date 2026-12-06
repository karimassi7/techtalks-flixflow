import { Pencil, Plus, Power, RefreshCw, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  createService,
  listActiveServices,
  updateService,
} from '../../services/catalogueService.js'
import '../../styles/admin.css'
import { getApiErrorMessage } from '../../utils/error.js'

const EMPTY_FORM = {
  name: '',
  category: '',
  description: '',
  priceType: 'fixed',
  price: '',
}

const PRICE_TYPE_OPTIONS = [
  { value: 'fixed', label: 'Fixed price' },
  { value: 'starting', label: 'Starting price' },
  { value: 'requires_diagnosis', label: 'Requires diagnosis' },
]

function toFormValues(service) {
  return {
    name: service.name,
    category: service.category,
    description: service.description ?? '',
    priceType: service.price_type,
    price: service.price ?? '',
  }
}

function servicePayload(form) {
  const requiresPrice = form.priceType !== 'requires_diagnosis'
  return {
    name: form.name.trim(),
    category: form.category.trim(),
    description: form.description.trim() || null,
    price_type: form.priceType,
    price: requiresPrice ? Number(form.price) : null,
  }
}

function formatPrice(service) {
  if (service.price_type === 'requires_diagnosis') {
    return 'Quote after inspection'
  }
  const amount = Number(service.price)
  if (!Number.isFinite(amount)) {
    return 'Price unavailable'
  }
  return service.price_type === 'starting'
    ? `From $${amount.toFixed(2)}`
    : `$${amount.toFixed(2)}`
}

export function AdminServicesPage() {
  const [services, setServices] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [form, setForm] = useState(EMPTY_FORM)
  const [editingService, setEditingService] = useState(null)
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const [deactivatingId, setDeactivatingId] = useState(null)

  async function loadServices() {
    setLoading(true)
    setLoadError('')
    try {
      const data = await listActiveServices()
      setServices(Array.isArray(data) ? data : [])
    } catch (error) {
      setLoadError(getApiErrorMessage(error, 'Could not load repair services.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadServices()
  }, [])

  function changeField(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  function startEditing(service) {
    setEditingService(service)
    setForm(toFormValues(service))
    setActionError('')
    setNotice('')
  }

  function cancelEditing() {
    setEditingService(null)
    setForm(EMPTY_FORM)
    setActionError('')
  }

  async function saveService(event) {
    event.preventDefault()
    setActionError('')
    setNotice('')

    const needsPrice = form.priceType !== 'requires_diagnosis'
    if (!form.name.trim() || !form.category.trim()) {
      setActionError('Service name and category are required.')
      return
    }
    if (needsPrice && (!form.price || Number(form.price) < 0)) {
      setActionError('Enter a valid price for this price type.')
      return
    }

    setSaving(true)
    try {
      const payload = servicePayload(form)
      if (editingService) {
        const updated = await updateService(editingService.id, payload)
        setServices((current) =>
          current.map((service) =>
            service.id === updated.id ? updated : service,
          ),
        )
        setNotice(`Updated ${updated.name}.`)
      } else {
        const created = await createService(payload)
        setServices((current) =>
          [...current, created].sort((left, right) =>
            `${left.category}${left.name}`.localeCompare(
              `${right.category}${right.name}`,
            ),
          ),
        )
        setNotice(`Added ${created.name}.`)
      }
      setEditingService(null)
      setForm(EMPTY_FORM)
    } catch (error) {
      setActionError(getApiErrorMessage(error, 'Could not save the service.'))
    } finally {
      setSaving(false)
    }
  }

  async function deactivateService(service) {
    const confirmed = window.confirm(
      `Deactivate “${service.name}”? Customers will no longer be able to request it.`,
    )
    if (!confirmed) {
      return
    }

    setActionError('')
    setNotice('')
    setDeactivatingId(service.id)
    try {
      await updateService(service.id, { is_active: false })
      setServices((current) => current.filter((item) => item.id !== service.id))
      if (editingService?.id === service.id) {
        cancelEditing()
      }
      setNotice(`${service.name} is no longer active.`)
    } catch (error) {
      setActionError(
        getApiErrorMessage(error, 'Could not deactivate the service.'),
      )
    } finally {
      setDeactivatingId(null)
    }
  }

  const requiresPrice = form.priceType !== 'requires_diagnosis'

  return (
    <section className="admin-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Manage Services</h1>
          <p className="page-subtitle">
            Add, edit, and deactivate the services customers can request.
          </p>
        </div>
        <button
          type="button"
          className="btn btn--ghost"
          onClick={loadServices}
          disabled={loading}
        >
          <RefreshCw size={16} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      <div className="admin-layout">
        <aside className="admin-form-card">
          <div className="admin-form-heading">
            <h2>{editingService ? 'Edit service' : 'Add a service'}</h2>
            {editingService && (
              <button
                type="button"
                className="icon-button"
                onClick={cancelEditing}
                aria-label="Cancel editing"
              >
                <X size={18} aria-hidden="true" />
              </button>
            )}
          </div>

          {actionError && (
            <div className="form-alert form-alert--error" role="alert">
              {actionError}
            </div>
          )}
          {notice && (
            <div className="form-alert form-alert--success" role="status">
              {notice}
            </div>
          )}

          <form className="admin-form" onSubmit={saveService} noValidate>
            <label className="form-group">
              <span className="form-label">Service name</span>
              <input
                className="form-input"
                name="name"
                value={form.name}
                onChange={changeField}
                maxLength={100}
                required
              />
            </label>

            <label className="form-group">
              <span className="form-label">Category</span>
              <input
                className="form-input"
                name="category"
                value={form.category}
                onChange={changeField}
                placeholder="e.g. Smartphones"
                maxLength={50}
                required
              />
            </label>

            <label className="form-group">
              <span className="form-label">Description</span>
              <textarea
                className="form-textarea admin-textarea"
                name="description"
                value={form.description}
                onChange={changeField}
                maxLength={2000}
              />
            </label>

            <label className="form-group">
              <span className="form-label">Pricing</span>
              <select
                className="form-select"
                name="priceType"
                value={form.priceType}
                onChange={changeField}
              >
                {PRICE_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            {requiresPrice && (
              <label className="form-group">
                <span className="form-label">Price (USD)</span>
                <input
                  className="form-input"
                  name="price"
                  value={form.price}
                  onChange={changeField}
                  type="number"
                  min="0"
                  step="0.01"
                  required
                />
              </label>
            )}

            <div className="admin-form-actions">
              <button type="submit" className="btn btn--primary" disabled={saving}>
                {editingService ? <Pencil size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
                <span>
                  {saving
                    ? 'Saving...'
                    : editingService
                      ? 'Save changes'
                      : 'Add service'}
                </span>
              </button>
              {editingService && (
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={cancelEditing}
                  disabled={saving}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </aside>

        <div className="admin-content-card">
          <div className="admin-list-heading">
            <div>
              <h2>Active services</h2>
              <p>Only active services are shown to customers and available for requests.</p>
            </div>
            {!loading && <span className="admin-count">{services.length}</span>}
          </div>

          {loading && <p className="admin-state">Loading services...</p>}
          {!loading && loadError && (
            <div className="state-box" role="alert">
              <p className="state-box-title">Unable to load services</p>
              <p className="state-box-text">{loadError}</p>
              <button type="button" className="btn btn--primary" onClick={loadServices}>
                Try again
              </button>
            </div>
          )}
          {!loading && !loadError && services.length === 0 && (
            <p className="admin-state">No active services yet. Add the first one here.</p>
          )}
          {!loading && !loadError && services.length > 0 && (
            <div className="admin-service-list">
              {services.map((service) => (
                <article key={service.id} className="admin-service-card">
                  <div>
                    <span className="admin-category">{service.category}</span>
                    <h3>{service.name}</h3>
                    <p>{service.description || 'No description provided.'}</p>
                  </div>
                  <div className="admin-service-footer">
                    <span className="admin-price">{formatPrice(service)}</span>
                    <div className="admin-row-actions">
                      <button
                        type="button"
                        className="btn btn--ghost"
                        onClick={() => startEditing(service)}
                        disabled={deactivatingId === service.id}
                      >
                        <Pencil size={15} aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn--danger"
                        onClick={() => deactivateService(service)}
                        disabled={deactivatingId === service.id}
                      >
                        <Power size={15} aria-hidden="true" />
                        <span>
                          {deactivatingId === service.id ? 'Deactivating...' : 'Deactivate'}
                        </span>
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
