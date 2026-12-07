import { MessageCircle } from 'lucide-react'
import { Outlet } from 'react-router-dom'
import { Navbar } from '../components/Navbar.jsx'
import { useAuth } from '../hooks/useAuth.js'
import { WHATSAPP_URL } from '../utils/config.js'

export function MainLayout() {
  const { user } = useAuth()
  const isStaff = user?.role === 'admin'

  return (
    <div className="app-shell">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Navbar />
      <main id="main" className="main" tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="footer">
        <div className="footer-inner">
          <span>FixFlow electronics repair</span>
          {!isStaff && (
            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="footer-link">
              <MessageCircle size={15} aria-hidden="true" />
              <span>Questions? Message us on WhatsApp</span>
            </a>
          )}
        </div>
      </footer>
    </div>
  )
}
