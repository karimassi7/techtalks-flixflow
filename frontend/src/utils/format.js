const dateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
})
const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })
const relativeFormatter = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })

function toDate(value) {
  if (!value) {
    return null
  }
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatDateTime(value) {
  const date = toDate(value)
  return date ? dateTimeFormatter.format(date) : '—'
}

export function formatDate(value) {
  const date = toDate(value)
  return date ? dateFormatter.format(date) : '—'
}

const RELATIVE_STEPS = [
  ['year', 31536000],
  ['month', 2592000],
  ['week', 604800],
  ['day', 86400],
  ['hour', 3600],
  ['minute', 60],
]

/** "3 hours ago", "yesterday", "just now". */
export function formatRelative(value) {
  const date = toDate(value)
  if (!date) {
    return '—'
  }
  const seconds = Math.round((date.getTime() - Date.now()) / 1000)
  for (const [unit, size] of RELATIVE_STEPS) {
    if (Math.abs(seconds) >= size) {
      return relativeFormatter.format(Math.round(seconds / size), unit)
    }
  }
  return 'just now'
}

/** received -> "Received", ready_for_pickup -> "Ready for pickup" */
export function formatStatus(value) {
  if (!value || typeof value !== 'string') {
    return 'Unknown'
  }
  const words = value.trim().replaceAll('_', ' ').replace(/\s+/g, ' ')
  return words.charAt(0).toUpperCase() + words.slice(1).toLowerCase()
}

export function toNumber(value) {
  if (value === null || value === undefined || value === '') {
    return null
  }
  const number = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(number) ? number : null
}

export function formatMoney(value, currency = 'USD') {
  const number = toNumber(value)
  if (number === null) {
    return null
  }
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      minimumFractionDigits: Number.isInteger(number) ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(number)
  } catch {
    return `${currency} ${number.toFixed(2)}`
  }
}

/**
 * Service pricing. The API returns `price` as a decimal string, so it is
 * normalised here instead of checking `typeof price === 'number'`.
 */
export function formatServicePrice(service) {
  if (!service) {
    return { amount: '', note: '' }
  }
  const amount = formatMoney(service.price)
  if (service.price_type === 'fixed' && amount) {
    return { amount, note: 'Fixed price' }
  }
  if (service.price_type === 'starting' && amount) {
    return { amount: `From ${amount}`, note: 'Final price after diagnosis' }
  }
  return { amount: 'After diagnosis', note: 'You get a quote to approve' }
}

export function initials(name) {
  if (!name) {
    return '?'
  }
  const parts = name.trim().split(/\s+/).filter(Boolean)
  const letters = parts.length > 1 ? parts[0][0] + parts.at(-1)[0] : parts[0]?.slice(0, 2)
  return (letters || '?').toUpperCase()
}
