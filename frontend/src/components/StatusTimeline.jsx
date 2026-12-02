import { StatusBadge } from './StatusBadge.jsx'

function formatTimestamp(value) {
  if (!value) {
    return ''
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return String(value)
  }
  return date.toLocaleString()
}

export function StatusTimeline({ entries = [] }) {
  if (!entries.length) {
    return <p className="timeline-empty">No status updates recorded yet.</p>
  }

  return (
    <ol className="timeline">
      {entries.map((entry, index) => {
        const statusValue = entry.new_status ?? entry.status
        const noteText = entry.remarks ?? entry.note
        const key = entry.id ?? `${statusValue}-${entry.changed_at}-${index}`

        return (
          <li key={key} className="timeline-item">
            <span className="timeline-dot" aria-hidden="true" />
            <div className="timeline-header">
              <StatusBadge status={statusValue} />
              <span className="timeline-date">
                {formatTimestamp(entry.changed_at)}
              </span>
            </div>
            {noteText ? <p className="timeline-note">{noteText}</p> : null}
          </li>
        )
      })}
    </ol>
  )
}
