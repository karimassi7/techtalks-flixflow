import { X } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import { Button } from './Button.jsx'

/**
 * Built on the native <dialog> element: focus trapping, Escape to close and
 * the inert background come from the browser.
 * variant: "drawer" slides in from the right, "modal" is centred.
 */
export function Dialog({ open, onClose, title, description, variant = 'modal', footer, children }) {
  const ref = useRef(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) {
      return
    }
    if (open && !dialog.open) {
      dialog.showModal()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  function handleCancel(event) {
    event.preventDefault()
    onClose()
  }

  function handleBackdropClick(event) {
    if (event.target === ref.current) {
      onClose()
    }
  }

  return (
    <dialog
      ref={ref}
      className={`dialog dialog--${variant}`}
      onCancel={handleCancel}
      onClick={handleBackdropClick}
      aria-labelledby={titleId}
    >
      <div className="dialog-panel">
        <header className="dialog-header">
          <div>
            <h2 id={titleId} className="dialog-title">
              {title}
            </h2>
            {description && <p className="dialog-description">{description}</p>}
          </div>
          <Button variant="ghost" size="sm" icon={X} onClick={onClose} aria-label="Close" />
        </header>
        <div className="dialog-body">{open && children}</div>
        {footer && <footer className="dialog-footer">{footer}</footer>}
      </div>
    </dialog>
  )
}

export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  tone = 'danger',
  loading,
  onConfirm,
  onClose,
}) {
  return (
    <Dialog
      open={open}
      onClose={loading ? () => {} : onClose}
      title={title}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="dialog-text">{children}</p>
    </Dialog>
  )
}
