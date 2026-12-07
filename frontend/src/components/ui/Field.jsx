import { CircleAlert } from 'lucide-react'
import { cloneElement, isValidElement } from 'react'

/**
 * Label + control + hint/error. The control receives id, aria-invalid and
 * aria-describedby automatically so errors are announced with the field.
 * When the control is wrapped (e.g. a currency prefix), pass a function:
 * children(controlProps) and spread the props onto the real input.
 */
export function Field({ id, label, hint, error, optional, aside, children, className = '' }) {
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined

  const controlProps = {
    id,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy,
  }
  let control = children
  if (typeof children === 'function') {
    control = children(controlProps)
  } else if (isValidElement(children)) {
    control = cloneElement(children, controlProps)
  }

  return (
    <div className={`field ${error ? 'field--invalid' : ''} ${className}`}>
      {label && (
        <div className="field-label-row">
          <label htmlFor={id} className="field-label">
            {label}
            {optional && <span className="field-optional">Optional</span>}
          </label>
          {aside}
        </div>
      )}
      {control}
      {error ? (
        <p id={errorId} className="field-error">
          <CircleAlert size={14} aria-hidden="true" />
          {error}
        </p>
      ) : (
        hint && (
          <p id={hintId} className="field-hint">
            {hint}
          </p>
        )
      )}
    </div>
  )
}
