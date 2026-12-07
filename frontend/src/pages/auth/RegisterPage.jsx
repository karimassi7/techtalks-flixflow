import { Check } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button.jsx'
import { Alert } from '../../components/ui/Feedback.jsx'
import { Field } from '../../components/ui/Field.jsx'
import { useAuth } from '../../hooks/useAuth.js'
import { getApiErrorMessage } from '../../utils/error.js'
import { AuthShell } from './AuthShell.jsx'

const EMPTY = { fullName: '', email: '', password: '', confirmPassword: '' }

function validate(values) {
  const errors = {}
  const name = values.fullName.trim()
  const email = values.email.trim()
  if (!name) {
    errors.fullName = 'Enter your name so the shop knows who the repair is for.'
  } else if (name.length > 100) {
    errors.fullName = 'Keep your name under 100 characters.'
  }
  if (!email) {
    errors.email = 'Enter your email address.'
  } else if (!/^\S+@\S+\.\S+$/.test(email)) {
    errors.email = 'That email address doesn’t look right.'
  }
  if (values.password.length < 8) {
    errors.password = 'Use at least 8 characters.'
  } else if (new TextEncoder().encode(values.password).length > 72) {
    errors.password = 'That password is too long. Use 72 characters or fewer.'
  }
  if (!values.confirmPassword) {
    errors.confirmPassword = 'Type your password again.'
  } else if (values.confirmPassword !== values.password) {
    errors.confirmPassword = 'Passwords don’t match.'
  }
  return errors
}

export function RegisterPage() {
  const { isAuthenticated, user, register } = useAuth()
  const navigate = useNavigate()

  const [values, setValues] = useState(EMPTY)
  const [touched, setTouched] = useState({})
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (isAuthenticated && user) {
    return <Navigate to={user.role === 'admin' ? '/admin/requests' : '/'} replace />
  }

  const errors = validate(values)
  const showError = (name) => (submitted || touched[name] ? errors[name] : undefined)
  const passwordLongEnough = values.password.length >= 8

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
    const email = values.email.trim()
    try {
      await register({ fullName: values.fullName.trim(), email, password: values.password })
      navigate('/login', { replace: true, state: { registered: true, email } })
    } catch (err) {
      setError(getApiErrorMessage(err, 'We couldn’t create your account. Try again in a moment.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell
      title="Create your account"
      description="Request repairs online and follow them until pickup."
      footer={
        <>
          Already have an account? <Link to="/login">Sign in</Link>
        </>
      }
    >
      {error && <Alert tone="error">{error}</Alert>}

      <form className="form-stack" onSubmit={handleSubmit} noValidate>
        <Field id="register-name" label="Full name" error={showError('fullName')}>
          <input
            className="input"
            name="fullName"
            autoComplete="name"
            value={values.fullName}
            onChange={change}
            onBlur={blur}
            maxLength={100}
            autoFocus
          />
        </Field>
        <Field id="register-email" label="Email" error={showError('email')}>
          <input
            className="input"
            type="email"
            name="email"
            inputMode="email"
            autoComplete="email"
            value={values.email}
            onChange={change}
            onBlur={blur}
          />
        </Field>
        <Field
          id="register-password"
          label="Password"
          error={showError('password')}
          hint={
            <span className={`hint-check ${passwordLongEnough ? 'hint-check--ok' : ''}`}>
              <Check size={13} aria-hidden="true" /> At least 8 characters
            </span>
          }
        >
          <input
            className="input"
            type="password"
            name="password"
            autoComplete="new-password"
            value={values.password}
            onChange={change}
            onBlur={blur}
          />
        </Field>
        <Field id="register-confirm" label="Confirm password" error={showError('confirmPassword')}>
          <input
            className="input"
            type="password"
            name="confirmPassword"
            autoComplete="new-password"
            value={values.confirmPassword}
            onChange={change}
            onBlur={blur}
          />
        </Field>
        <Button type="submit" variant="primary" size="lg" block loading={submitting}>
          {submitting ? 'Creating account' : 'Create account'}
        </Button>
      </form>
    </AuthShell>
  )
}
