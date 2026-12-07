import { RepairProgress, ReferenceTag } from '../../components/RepairProgress.jsx'
import '../../styles/auth.css'

/**
 * Two-pane auth layout: the form, and a preview of what an account gives you
 * (live progress on a repair). The preview is hidden on small screens.
 */
export function AuthShell({ title, description, children, footer }) {
  return (
    <div className="auth">
      <section className="auth-form-pane">
        <div className="auth-form-inner">
          <h1 className="auth-title">{title}</h1>
          {description && <p className="auth-description">{description}</p>}
          <div className="auth-body">{children}</div>
          {footer && <p className="auth-footer">{footer}</p>}
        </div>
      </section>

      <aside className="auth-preview" aria-hidden="true">
        <div className="auth-preview-ticket">
          <div className="auth-preview-head">
            <ReferenceTag value="FX-2026-0142" size="md" />
            <span className="auth-preview-device">iPhone 13, cracked screen</span>
          </div>
          <RepairProgress status="testing" />
          <p className="auth-preview-note">Repair done. We are testing everything works.</p>
        </div>
        <p className="auth-preview-caption">
          Follow every step of your repair and answer your quote online.
        </p>
      </aside>
    </div>
  )
}
