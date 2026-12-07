import { formatDateTime, formatRelative } from '../utils/format.js'
import { getStatusMeta } from '../utils/statuses.js'

/**
 * Status history, newest first. Each entry shows the exact time (visible, not
 * only on hover), the previous status when the API provides it, and who made
 * the change when `describeActor` can name them.
 *
 * Accepts both history shapes the API returns:
 *  - detail endpoint: { old_status, new_status, changed_by_id, changed_at, remarks }
 *  - tracking endpoint: { status, note, changed_at }
 */
export function StatusTimeline({ entries = [], describeActor }) {
  if (!entries.length) {
    return <p className="muted">No updates yet.</p>
  }

  const ordered = [...entries].reverse()

  return (
    <ol className="timeline">
      {ordered.map((entry, index) => {
        const statusValue = entry.new_status ?? entry.status
        const noteText = entry.remarks ?? entry.note
        const meta = getStatusMeta(statusValue)
        const previous = entry.old_status ? getStatusMeta(entry.old_status).label : null
        const actor = describeActor && entry.changed_by_id != null ? describeActor(entry.changed_by_id) : null
        const key = entry.id ?? `${statusValue}-${entry.changed_at}-${index}`

        return (
          <li
            key={key}
            className={`timeline-item timeline-item--${meta.tone} ${index === 0 ? 'timeline-item--latest' : ''}`}
          >
            <span className="timeline-marker" aria-hidden="true" />
            <div className="timeline-content">
              <div className="timeline-head">
                <span className="timeline-status">{meta.label}</span>
                <span className="timeline-relative">{formatRelative(entry.changed_at)}</span>
              </div>
              <p className="timeline-meta">
                <time dateTime={entry.changed_at}>{formatDateTime(entry.changed_at)}</time>
                {actor && <span>by {actor}</span>}
                {previous && <span>from {previous}</span>}
              </p>
              {noteText && <p className="timeline-note">{noteText}</p>}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
