import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react'

const ALERT_ICONS = {
  error: CircleAlert,
  success: CircleCheck,
  warning: TriangleAlert,
  info: Info,
}

export function Alert({ tone = 'info', title, children, action, className = '' }) {
  const Icon = ALERT_ICONS[tone] ?? Info
  return (
    <div
      className={`alert alert--${tone} ${className}`}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      <Icon size={18} className="alert-icon" aria-hidden="true" />
      <div className="alert-body">
        {title && <p className="alert-title">{title}</p>}
        {children && <div className="alert-text">{children}</div>}
      </div>
      {action && <div className="alert-action">{action}</div>}
    </div>
  )
}

export function EmptyState({ icon: Icon, title, children, action, compact = false }) {
  return (
    <div className={`empty ${compact ? 'empty--compact' : ''}`}>
      {Icon && (
        <span className="empty-icon" aria-hidden="true">
          <Icon size={20} />
        </span>
      )}
      <p className="empty-title">{title}</p>
      {children && <p className="empty-text">{children}</p>}
      {action && <div className="empty-action">{action}</div>}
    </div>
  )
}

export function Skeleton({ width, height = 14, radius, className = '' }) {
  return (
    <span
      className={`skeleton ${className}`}
      style={{ width, height, borderRadius: radius }}
      aria-hidden="true"
    />
  )
}

/** Screen-reader announcement for a region that is loading. */
export function LoadingRegion({ label, children }) {
  return (
    <div aria-busy="true">
      <span className="sr-only" role="status">
        {label}
      </span>
      {children}
    </div>
  )
}
