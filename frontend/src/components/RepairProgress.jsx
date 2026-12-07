import { Check } from 'lucide-react'
import { getStatusMeta, REPAIR_STAGES } from '../utils/statuses.js'

/**
 * The repair journey as a stepped rail. Statuses outside the standard flow
 * (free-text admin updates) render nothing, so the badge alone carries them.
 */
export function RepairProgress({ status }) {
  const meta = getStatusMeta(status)
  if (meta.stage === null) {
    return null
  }

  const current = meta.stage
  const isDone = meta.key === 'delivered'
  const blocked = meta.key === 'quotation_rejected'
  const waiting = meta.key === 'awaiting_quote_approval'
  const progress = (isDone ? 1 : current / (REPAIR_STAGES.length - 1)) * 100

  return (
    <div className="progress" style={{ '--progress': `${progress}%` }}>
      <p className="sr-only">
        Step {current + 1} of {REPAIR_STAGES.length}: {meta.label}
      </p>
      <div className="progress-track" aria-hidden="true">
        <span className="progress-fill" />
      </div>
      <ol className="progress-steps" aria-hidden="true">
        {REPAIR_STAGES.map((stage, index) => {
          let state = 'upcoming'
          if (index < current || isDone) {
            state = 'done'
          } else if (index === current) {
            state = blocked ? 'blocked' : waiting ? 'waiting' : 'current'
          }
          return (
            <li key={stage.key} className={`progress-step progress-step--${state}`}>
              <span className="progress-node">
                {state === 'done' && <Check size={11} strokeWidth={3} />}
              </span>
              <span className="progress-label">{stage.label}</span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/** Reference numbers are what customers read out at the counter. */
export function ReferenceTag({ value, size = 'md' }) {
  return <span className={`ref-tag ref-tag--${size}`}>{value}</span>
}
