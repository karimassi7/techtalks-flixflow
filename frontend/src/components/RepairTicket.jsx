import { Copy, Check } from 'lucide-react'
import { useState } from 'react'
import { formatDateTime, formatRelative } from '../utils/format.js'
import { CUSTOMER_STATUS_COPY } from '../utils/statuses.js'
import { ReferenceTag, RepairProgress } from './RepairProgress.jsx'
import { StatusBadge } from './StatusBadge.jsx'

function CopyReference({ value }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      // Clipboard can be blocked; the reference is still visible to copy by hand.
    }
  }

  return (
    <button
      type="button"
      className="ticket-copy"
      onClick={copy}
      aria-label={copied ? 'Reference copied' : `Copy reference ${value}`}
      title="Copy reference"
    >
      {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
    </button>
  )
}

/**
 * The repair "ticket": reference, status, progress rail and what it means.
 * `children` renders below the rail (device facts, actions...).
 */
export function RepairTicket({ reference, status, updatedAt, device, message, children }) {
  const statusMessage = message ?? CUSTOMER_STATUS_COPY[status]

  return (
    <article className="ticket panel">
      <div className="ticket-head">
        <div className="ticket-id">
          <div className="ticket-ref-row">
            <ReferenceTag value={reference} size="xl" />
            <CopyReference value={reference} />
          </div>
          {device && <p className="ticket-device">{device}</p>}
        </div>
        <div className="ticket-status">
          <StatusBadge status={status} size="lg" />
          {updatedAt && (
            <time className="ticket-updated" dateTime={updatedAt} title={formatDateTime(updatedAt)}>
              Updated {formatRelative(updatedAt)}
            </time>
          )}
        </div>
      </div>

      <div className="ticket-progress">
        <RepairProgress status={status} />
      </div>

      {statusMessage && <p className="ticket-message">{statusMessage}</p>}
      {children}
    </article>
  )
}
