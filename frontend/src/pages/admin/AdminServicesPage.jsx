import { PackageOpen, Pencil, Plus, Power, RefreshCw } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Button } from '../../components/ui/Button.jsx'
import { PageHeader, SegmentedControl } from '../../components/ui/Controls.jsx'
import { ConfirmDialog, Dialog } from '../../components/ui/Dialog.jsx'
import { Alert, EmptyState, Skeleton } from '../../components/ui/Feedback.jsx'
import { Field } from '../../components/ui/Field.jsx'
import { useToast } from '../../hooks/useToast.js'
import { createService, listActiveServices, updateService } from '../../services/catalogueService.js'
import '../../styles/admin.css'
import { getApiErrorMessage } from '../../utils/error.js'
import { formatServicePrice, toNumber } from '../../utils/format.js'

const EMPTY_FORM = { name: '', category: '', description: '', priceType: 'fixed', price: '' }

const PRICE_TYPES = [
  { value: 'fixed', label: 'Fixed' },
  { value: 'starting', label: 'Starting from' },
  { value: 'requires_diagnosis', label: 'After diagnosis' },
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

function validate(form) {
  const errors = {}
  if (!form.name.trim()) errors.name = 'Give the service a name customers will recognise.'
  if (!form.category.trim()) errors.category = 'Choose or type a category.'
  if (form.priceType !== 'requires_diagnosis') {
    const price = toNumber(form.price)
    if (price === null || price < 0) errors.price = 'Enter a price of 0 or more.'
  }
  return errors
}

function toPayload(form) {
  const needsPrice = form.priceType !== 'requires_diagnosis'
  return {
    name: form.name.trim(),
    category: form.category.trim(),
    description: form.description.trim() || null,
    price_type: form.priceType,
    price: needsPrice ? Number(form.price) : null,
  }
}

function sortServices(list) {
  return [...list].sort((a, b) => `${a.category}${a.name}`.localeCompare(`${b.category}${b.name}`))
}

function ServiceForm({ initial, categories, saving, onSubmit, formId }) {
  const [form, setForm] = useState(initial)
  const [submitted, setSubmitted] = useState(false)
  const errors = validate(form)
  const show = (name) => (submitted ? errors[name] : undefined)
  const needsPrice = form.priceType !== 'requires_diagnosis'

  function change(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  function handleSubmit(event) {
    event.preventDefault()
    setSubmitted(true)
    if (Object.keys(errors).length || saving) return
    onSubmit(toPayload(form))
  }

  return (
    <form id={formId} className="form-stack" onSubmit={handleSubmit} noValidate>
      <Field id="service-name" label="Name" error={show('name')}>
        <input className="input" name="name" value={form.name} onChange={change} maxLength={100} placeholder="Screen replacement" autoFocus />
      </Field>
      <Field id="service-category" label="Category" error={show('category')} hint="Groups services on the price list.">
        <input
          className="input"
          name="category"
          value={form.category}
          onChange={change}
          maxLength={50}
          list="service-categories"
          placeholder="Smartphones"
        />
      </Field>
      <datalist id="service-categories">
        {categories.map((category) => (
          <option key={category} value={category} />
        ))}
      </datalist>
      <Field id="service-description" label="Description" optional>
        <textarea
          className="input"
          name="description"
          rows={3}
          value={form.description}
          onChange={change}
          maxLength={2000}
          placeholder="Original-quality panel, fitted and tested."
        />
      </Field>
      <div className="field">
        <span className="field-label">Pricing</span>
        <SegmentedControl
          label="Pricing"
          name="priceType"
          value={form.priceType}
          onChange={(value) => setForm((current) => ({ ...current, priceType: value }))}
          options={PRICE_TYPES}
        />
      </div>
      {needsPrice ? (
        <Field id="service-price" label={form.priceType === 'starting' ? 'Starting price' : 'Price'} error={show('price')}>
          {(controlProps) => (
            <div className="input-affix">
              <span className="input-prefix" aria-hidden="true">$</span>
              <input
                {...controlProps}
                className="input"
                name="price"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={form.price}
                onChange={change}
                placeholder="0.00"
              />
            </div>
          )}
        </Field>
      ) : (
        <p className="muted">Customers see “After diagnosis” and get a quote once you inspect the device.</p>
      )}
    </form>
  )
}

export function AdminServicesPage() {
  const toast = useToast()
  const [services, setServices] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [reloadTick, setReloadTick] = useState(0)
  const [editor, setEditor] = useState(null) // { service } | { service: null } for new
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [toDeactivate, setToDeactivate] = useState(null)
  const [deactivating, setDeactivating] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setLoadError('')
    listActiveServices()
      .then((data) => {
        if (!cancelled) setServices(sortServices(Array.isArray(data) ? data : []))
      })
      .catch((err) => {
        if (!cancelled) setLoadError(getApiErrorMessage(err, 'Check your connection and try again.'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [reloadTick])

  const categories = useMemo(() => Array.from(new Set(services.map((item) => item.category))), [services])

  function openEditor(service = null) {
    setSaveError('')
    setEditor({ service })
  }

  async function save(payload) {
    setSaving(true)
    setSaveError('')
    try {
      if (editor.service) {
        const updated = await updateService(editor.service.id, payload)
        setServices((current) => sortServices(current.map((item) => (item.id === updated.id ? updated : item))))
        toast.success('Service updated', updated.name)
      } else {
        const created = await createService(payload)
        setServices((current) => sortServices([...current, created]))
        toast.success('Service added', `${created.name} is now on the price list.`)
      }
      setEditor(null)
    } catch (err) {
      setSaveError(getApiErrorMessage(err, 'The service wasn’t saved.'))
    } finally {
      setSaving(false)
    }
  }

  async function deactivate() {
    const service = toDeactivate
    setDeactivating(true)
    try {
      await updateService(service.id, { is_active: false })
      setServices((current) => current.filter((item) => item.id !== service.id))
      toast.success('Service removed', `${service.name} is no longer on the price list.`)
      setToDeactivate(null)
    } catch (err) {
      toast.error('Couldn’t remove the service', getApiErrorMessage(err, 'Try again in a moment.'))
    } finally {
      setDeactivating(false)
    }
  }

  return (
    <div className="admin-page">
      <PageHeader
        title="Services"
        description="What customers see on the price list and can request."
        actions={
          <>
            <Button icon={RefreshCw} onClick={() => setReloadTick((tick) => tick + 1)} disabled={loading} aria-label="Refresh services" />
            <Button variant="primary" icon={Plus} onClick={() => openEditor()}>
              Add service
            </Button>
          </>
        }
      />

      {loadError && !loading && (
        <Alert
          tone="error"
          title="Couldn’t load services"
          action={
            <Button size="sm" icon={RefreshCw} onClick={() => setReloadTick((tick) => tick + 1)}>
              Try again
            </Button>
          }
        >
          {loadError}
        </Alert>
      )}

      {!loadError && (
        <div className="panel">
          {!loading && services.length === 0 ? (
            <EmptyState
              icon={PackageOpen}
              title="No services yet"
              action={
                <Button variant="primary" icon={Plus} onClick={() => openEditor()}>
                  Add your first service
                </Button>
              }
            >
              Add the repairs you offer so customers can see prices and send requests.
            </EmptyState>
          ) : (
            <div className="table-wrap">
              <table className="table table--stack">
                <thead>
                  <tr>
                    <th scope="col">Service</th>
                    <th scope="col">Category</th>
                    <th scope="col" className="align-right">
                      Price
                    </th>
                    <th scope="col">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {loading
                    ? [0, 1, 2, 3].map((row) => (
                        <tr key={row} aria-hidden="true">
                          <td><Skeleton width={180} height={14} /><Skeleton width={240} height={11} className="skeleton-gap" /></td>
                          <td><Skeleton width={90} height={12} /></td>
                          <td><Skeleton width={70} height={14} className="skeleton-right" /></td>
                          <td />
                        </tr>
                      ))
                    : services.map((service) => {
                        const price = formatServicePrice(service)
                        return (
                          <tr key={service.id}>
                            <td data-label="Service" className="service-cell">
                              <span className="cell-primary">{service.name}</span>
                              {service.description && <span className="cell-secondary clamp-1">{service.description}</span>}
                            </td>
                            <td data-label="Category">{service.category}</td>
                            <td data-label="Price" className="align-right">
                              <span className="cell-primary price-cell">{price.amount}</span>
                            </td>
                            <td className="row-actions">
                              <Button size="sm" variant="ghost" icon={Pencil} onClick={() => openEditor(service)}>
                                Edit
                              </Button>
                              <Button
                                size="sm"
                                variant="danger-ghost"
                                icon={Power}
                                onClick={() => setToDeactivate(service)}
                                aria-label={`Remove ${service.name} from the price list`}
                                title="Remove from price list"
                              />
                            </td>
                          </tr>
                        )
                      })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <Dialog
        open={Boolean(editor)}
        onClose={() => !saving && setEditor(null)}
        variant="drawer"
        title={editor?.service ? 'Edit service' : 'Add a service'}
        description={editor?.service ? 'Changes show on the price list right away.' : 'It appears on the price list once saved.'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditor(null)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="service-form" variant="primary" loading={saving}>
              {editor?.service ? 'Save changes' : 'Add service'}
            </Button>
          </>
        }
      >
        {saveError && <Alert tone="error" className="dialog-alert">{saveError}</Alert>}
        {editor && (
          <ServiceForm
            key={editor.service?.id ?? 'new'}
            formId="service-form"
            initial={editor.service ? toFormValues(editor.service) : EMPTY_FORM}
            categories={categories}
            saving={saving}
            onSubmit={save}
          />
        )}
      </Dialog>

      <ConfirmDialog
        open={Boolean(toDeactivate)}
        title={`Remove ${toDeactivate?.name ?? 'service'}?`}
        confirmLabel="Remove from price list"
        loading={deactivating}
        onConfirm={deactivate}
        onClose={() => setToDeactivate(null)}
      >
        Customers won’t see it or be able to request it. Existing repairs for this service aren’t affected.
      </ConfirmDialog>
    </div>
  )
}
