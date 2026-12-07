import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button.jsx'
import { Alert } from '../../components/ui/Feedback.jsx'
import { Field } from '../../components/ui/Field.jsx'
import { useAuth } from '../../hooks/useAuth.js'
import { getApiErrorMessage } from '../../utils/error.js'
import { AuthShell } from './AuthShell.jsx'

function validate({ email, password }) {
  const errors = {}
  if (!email.trim()) {
    errors.email = 'Enter your email address.'
  } else if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
    errors.email = 'That email address doesn’t look right.'
  }
  if (!password) {
    errors.password = 'Enter your password.'
  }
  return errors
}

export function LoginPage() {
  const { isAuthenticated, user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const registeredNotice = Boolean(location.state?.registered)
  const initialEmail = typeof location.state?.email === 'string' ? location.state.email : ''

  const [values, setValues] = useState({ email: initialEmail, password: '' })
  const [touched, setTouched] = useState({})
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (isAuthenticated && user) {
    return <Navigate to={user.role === 'admin' ? '/admin/requests' : '/'} replace />
  }

  const errors = validate(values)
  const showError = (name) => (submitted || touched[name] ? errors[name] : undefined)

  function change(event) {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
  }

  function blur(event) {
    const { name } = event.target
    setTouched((current) => ({ ...current, [name]: true }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSubmitted(true)
    setError('')
    if (Object.keys(errors).length) {
      return
    }

    setSubmitting(true)
    try {
      const loggedInUser = await login({ email: values.email.trim(), password: values.password })
      const from = location.state?.from
      const fromTarget = from?.pathname ? `${from.pathname}${from.search || ''}` : '/'
      navigate(loggedInUser.role === 'admin' ? '/admin/requests' : fromTarget, { replace: true })
    } catch (err) {
      const status = err?.response?.status
      setError(
        status === 401
          ? 'The email or password is incorrect.'
          : getApiErrorMessage(err, 'We couldn’t sign you in. Try again in a moment.'),
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell
      title="Sign in"
      description="Check on your repairs and approve quotes."
      footer={
        <>
          New here? <Link to="/register">Create an account</Link>
        </>
      }
    >
      {registeredNotice && !error && (
        <Alert tone="success" title="Account created">
          Sign in with the password you just chose.
        </Alert>
      )}
      {error && <Alert tone="error">{error}</Alert>}

      <form className="form-stack" onSubmit={handleSubmit} noValidate>
        <Field id="login-email" label="Email" error={showError('email')}>
          <input
            className="input"
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            value={values.email}
            onChange={change}
            onBlur={blur}
            autoFocus={!initialEmail}
          />
        </Field>
        <Field id="login-password" label="Password" error={showError('password')}>
          <input
            className="input"
            type="password"
            name="password"
            autoComplete="current-password"
            value={values.password}
            onChange={change}
            onBlur={blur}
            autoFocus={Boolean(initialEmail)}
          />
        </Field>
        <Button type="submit" variant="primary" size="lg" block loading={submitting}>
          {submitting ? 'Signing in' : 'Sign in'}
        </Button>
      </form>
    </AuthShell>
  )
}
