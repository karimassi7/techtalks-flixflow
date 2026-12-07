import { Search } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from './ui/Button.jsx'

export const REFERENCE_EXAMPLE = 'FX-2026-0001'

/**
 * Reference-number lookup. With `onSearch` it reports the cleaned value,
 * otherwise it navigates to the Track page.
 */
export function TrackForm({ initialValue = '', onSearch, loading = false, size = 'md', autoFocus }) {
  const navigate = useNavigate()
  const [value, setValue] = useState(initialValue)
  const [error, setError] = useState('')

  function handleSubmit(event) {
    event.preventDefault()
    const cleaned = value.trim().toUpperCase()
    if (!cleaned) {
      setError(`Enter the reference from your receipt, like ${REFERENCE_EXAMPLE}.`)
      return
    }
    setError('')
    if (onSearch) {
      onSearch(cleaned)
    } else {
      navigate(`/track?ref=${encodeURIComponent(cleaned)}`)
    }
  }

  return (
    <form className={`track-form track-form--${size}`} onSubmit={handleSubmit} noValidate role="search">
      <div className="track-form-row">
        <label htmlFor={`track-${size}`} className="sr-only">
          Repair reference number
        </label>
        <input
          id={`track-${size}`}
          className="input track-input"
          value={value}
          onChange={(event) => {
            setValue(event.target.value)
            if (error) setError('')
          }}
          placeholder={REFERENCE_EXAMPLE}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `track-${size}-error` : undefined}
          autoFocus={autoFocus}
        />
        <Button type="submit" variant="primary" size={size === 'lg' ? 'lg' : 'md'} icon={Search} loading={loading}>
          Track
        </Button>
      </div>
      {error && (
        <p id={`track-${size}-error`} className="field-error track-form-error">
          {error}
        </p>
      )}
    </form>
  )
}
