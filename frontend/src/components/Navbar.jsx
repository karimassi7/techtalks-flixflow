import { LogOut, Menu, Wrench, X } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.js'

function navLinkClass({ isActive }) {
  return isActive ? 'navbar-link navbar-link--active' : 'navbar-link'
}

export function Navbar() {
  const { isAuthenticated, user, logout } = useAuth()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)

  function handleLogout() {
    logout()
    setMenuOpen(false)
    navigate('/')
  }

  function closeMenu() {
    setMenuOpen(false)
  }

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="navbar-brand" onClick={closeMenu}>
          <Wrench size={20} className="navbar-brand-icon" aria-hidden="true" />
          <span>FixFlow</span>
        </Link>

        <button
          type="button"
          className="navbar-toggle"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>

        <div className={`navbar-menu ${menuOpen ? 'navbar-menu--open' : ''}`}>
          <nav className="navbar-links" aria-label="Main navigation">
            <NavLink to="/" end className={navLinkClass} onClick={closeMenu}>
              Catalogue
            </NavLink>
            <NavLink to="/track" className={navLinkClass} onClick={closeMenu}>
              Track Repair
            </NavLink>

            {user?.role === 'customer' && (
              <NavLink
                to="/requests/new"
                className={navLinkClass}
                onClick={closeMenu}
              >
                Submit Request
              </NavLink>
            )}

            {user?.role === 'admin' && (
              <>
                <NavLink
                  to="/admin/requests"
                  className={navLinkClass}
                  onClick={closeMenu}
                >
                  Requests
                </NavLink>
                <NavLink
                  to="/admin/services"
                  className={navLinkClass}
                  onClick={closeMenu}
                >
                  Services
                </NavLink>
                <NavLink
                  to="/admin/customers"
                  className={navLinkClass}
                  onClick={closeMenu}
                >
                  Customers
                </NavLink>
              </>
            )}
          </nav>

          <div className="navbar-actions">
            {isAuthenticated && user ? (
              <>
                <span className="navbar-user">{user.role}</span>
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={handleLogout}
                >
                  <LogOut size={16} aria-hidden="true" />
                  <span>Sign out</span>
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn--ghost" onClick={closeMenu}>
                  Login
                </Link>
                <Link
                  to="/register"
                  className="btn btn--primary"
                  onClick={closeMenu}
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}
