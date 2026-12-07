import { getStatusMeta } from '../utils/statuses.js'

export function Badge({ tone = 'neutral', size = 'md', dot = true, children }) {
  return (
    <span className={`badge badge--${tone} badge--${size}`}>
      {dot && <span className="badge-dot" aria-hidden="true" />}
      {children}
    </span>
  )
}

export function StatusBadge({ status, size }) {
  const meta = getStatusMeta(status)
  return (
    <Badge tone={meta.tone} size={size}>
      {meta.label}
    </Badge>
  )
}
