import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useId } from 'react'
import { Button } from './Button.jsx'

/**
 * A row of mutually exclusive options rendered as radio inputs, so arrow keys
 * work and the choice is one click instead of open-select-click.
 */
export function SegmentedControl({ label, options, value, onChange, name, size = 'md', scroll = false }) {
  const fallbackName = useId()
  const groupName = name ?? fallbackName
  return (
    <fieldset className={`segmented segmented--${size} ${scroll ? 'segmented--scroll' : ''}`}>
      <legend className="sr-only">{label}</legend>
      {options.map((option) => {
        const checked = option.value === value
        return (
          <label key={option.value || 'all'} className={`segment ${checked ? 'segment--active' : ''}`}>
            <input
              type="radio"
              name={groupName}
              value={option.value}
              checked={checked}
              onChange={() => onChange(option.value)}
            />
            {option.icon && <option.icon size={15} aria-hidden="true" />}
            <span>{option.label}</span>
          </label>
        )
      })}
    </fieldset>
  )
}

export function Pagination({ page, totalPages, total, onChange, disabled, label }) {
  if (!totalPages || totalPages <= 1) {
    return null
  }
  return (
    <nav className="pagination" aria-label={label}>
      <span className="pagination-info">
        Page {page} of {totalPages}
        {typeof total === 'number' && <span className="pagination-total"> ({total} total)</span>}
      </span>
      <div className="pagination-buttons">
        <Button
          size="sm"
          icon={ChevronLeft}
          onClick={() => onChange(page - 1)}
          disabled={disabled || page <= 1}
          aria-label="Previous page"
        />
        <Button
          size="sm"
          icon={ChevronRight}
          onClick={() => onChange(page + 1)}
          disabled={disabled || page >= totalPages}
          aria-label="Next page"
        />
      </div>
    </nav>
  )
}

export function PageHeader({ title, description, actions, back, children }) {
  return (
    <header className="page-header">
      {back}
      <div className="page-header-row">
        <div className="page-header-text">
          <h1 className="page-title">{title}</h1>
          {description && <p className="page-description">{description}</p>}
        </div>
        {actions && <div className="page-header-actions">{actions}</div>}
      </div>
      {children}
    </header>
  )
}
