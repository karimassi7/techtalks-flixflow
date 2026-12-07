import { LogOut, Menu, Plus, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.js'
import { Button } from './ui/Button.jsx'

const LINKS = {
  guest: [
    { to: '/', label: 'Prices', end: true },
    { to: '/track', label: 'Track a repair' },
  ],
  customer: [
    { to: '/', label: 'Prices', end: true },
    { to: '/track', label: 'Track a repair' },
  ],
  admin: [
    { to: '/admin/requests', label: 'Requests' },
    { to: '/admin/services', label: 'Services' },
    { to: '/admin/customers', label: 'Customers' },
    { to: '/', label: 'Storefront', end: true },
  ],
}

export function BrandMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" className="brand-mark">
      <rect x="1" y="1" width="22" height="22" rx="6" fill="currentColor" />
      <path
        d="M7 17V7h7M7 12h5.5"
        fill="none"
        stroke="var(--canvas)"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="17" cy="16" r="1.9" fill="var(--canvas)" />
    </svg>
  )
}

export function Navbar() {
  const { isAuthenticated, user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const role = isAuthenticated && user ? user.role : 'guest'
  const links = LINKS[role] ?? LINKS.guest

  // Close the mobile menu whenever the route changes.
  const [lastPath, setLastPath] = useState(location.pathname)
  if (lastPath !== location.pathname) {
    setLastPath(location.pathname)
    setMenuOpen(false)
  }

  useEffect(() => {
    if (!menuOpen) {
      return undefined
    }
    function onKey(event) {
      if (event.key === 'Escape') {
        setMenuOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  function handleLogout() {
    logout()
    navigate('/')
  }

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link to={role === 'admin' ? '/admin/requests' : '/'} className="brand">
          <BrandMark />
          <span>FixFlow</span>
          {role === 'admin' && <span className="brand-scope">Shop</span>}
        </Link>

        <div className={`topbar-menu ${menuOpen ? 'topbar-menu--open' : ''}`} id="main-menu">
          <nav className="topbar-links" aria-label="Main">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) => `topbar-link ${isActive ? 'topbar-link--active' : ''}`}
              >
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="topbar-actions">
            {role === 'guest' && (
              <>
                <Button variant="ghost" to="/login">
                  Sign in
                </Button>
                <Button variant="primary" to="/register">
                  Create account
                </Button>
              </>
            )}
            {role === 'customer' && (
              <>
                <Button variant="primary" icon={Plus} to="/requests/new">
                  New repair
                </Button>
                <Button variant="ghost" icon={LogOut} onClick={handleLogout}>
                  Sign out
                </Button>
              </>
            )}
            {role === 'admin' && (
              <Button variant="ghost" icon={LogOut} onClick={handleLogout}>
                Sign out
              </Button>
            )}
          </div>
        </div>

        <button
          type="button"
          className="topbar-toggle"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
          aria-controls="main-menu"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>
    </header>
  )
}
