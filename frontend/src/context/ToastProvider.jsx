import { CircleAlert, CircleCheck, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ToastContext } from './toastContext.js'

const DURATION_MS = 4500

function ToastItem({ toast, onDismiss }) {
  const Icon = toast.tone === 'error' ? CircleAlert : CircleCheck

  useEffect(() => {
    const timer = setTimeout(() => onDismiss(toast.id), toast.duration ?? DURATION_MS)
    return () => clearTimeout(timer)
  }, [toast, onDismiss])

  return (
    <li className={`toast toast--${toast.tone}`}>
      <Icon size={18} className="toast-icon" aria-hidden="true" />
      <div className="toast-body">
        <p className="toast-title">{toast.title}</p>
        {toast.description && <p className="toast-text">{toast.description}</p>}
      </div>
      <button
        type="button"
        className="toast-close"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
      >
        <X size={15} aria-hidden="true" />
      </button>
    </li>
  )
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const nextId = useRef(0)

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const show = useCallback((toast) => {
    nextId.current += 1
    const id = nextId.current
    setToasts((current) => [...current.slice(-2), { tone: 'success', ...toast, id }])
    return id
  }, [])

  const value = useMemo(
    () => ({
      success: (title, description) => show({ tone: 'success', title, description }),
      error: (title, description) => show({ tone: 'error', title, description }),
      dismiss,
    }),
    [show, dismiss],
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ol className="toast-region" aria-live="polite" aria-label="Notifications">
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </ol>
    </ToastContext.Provider>
  )
}
