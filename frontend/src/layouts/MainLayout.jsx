import { MessageCircle } from 'lucide-react'
import { Outlet } from 'react-router-dom'
import { Navbar } from '../components/Navbar.jsx'
import '../styles/layout.css'

const WHATSAPP_URL =
  import.meta.env.VITE_WHATSAPP_URL || 'https://wa.me/+96170462258'

export function MainLayout() {
  return (
    <div className="app-shell">
      <Navbar />
      <main className="main-content">
        <Outlet />
      </main>
      <footer className="footer">
        <div className="footer-inner">
          <span>FixFlow Electronics Repair</span>
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="whatsapp-link"
          >
            <MessageCircle size={16} aria-hidden="true" />
            <span>Contact Shop on WhatsApp</span>
          </a>
        </div>
      </footer>
    </div>
  )
}
