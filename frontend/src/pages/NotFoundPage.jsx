import { ArrowLeft, Home } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import '../styles/routing.css'

export function NotFoundPage() {
  const navigate = useNavigate()

  return (
    <section className="not-found-page">
      <span className="not-found-code">404</span>
      <h1>Page not found</h1>
      <p>The page you requested does not exist or may have moved.</p>
      <div className="not-found-actions">
        <button type="button" className="btn btn--ghost" onClick={() => navigate(-1)}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Go back</span>
        </button>
        <Link to="/" className="btn btn--primary">
          <Home size={16} aria-hidden="true" />
          <span>Go to catalogue</span>
        </Link>
      </div>
    </section>
  )
}
