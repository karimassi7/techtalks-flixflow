const STATUS_TONE_MAP = {
  received: 'info',
  diagnosis: 'info',
  awaiting_quote_approval: 'warning',
  pending: 'warning',
  quotation_approved: 'success',
  approved: 'success',
  completed: 'success',
  ready_for_pickup: 'success',
  delivered: 'neutral',
  repairing: 'info',
  testing: 'info',
  quotation_rejected: 'danger',
  rejected: 'danger',
  failed: 'danger',
}

function formatStatusLabel(value) {
  if (!value || typeof value !== 'string') {
    return 'Unknown'
  }
  if (!value.includes('_')) {
    return value.charAt(0).toUpperCase() + value.slice(1)
  }
  return value
    .split('_')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

export function StatusBadge({ status }) {
  const normalized = typeof status === 'string' ? status.trim().toLowerCase() : ''
  const tone = STATUS_TONE_MAP[normalized] ?? 'neutral'

  return (
    <span className={`status-badge status-badge--${tone}`}>
      {formatStatusLabel(status)}
    </span>
  )
}
