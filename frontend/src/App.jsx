import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from './components/ProtectedRoute.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
import { useAuth } from './hooks/useAuth.js'

function PlaceholderPage({ title }) {
  const { isAuthenticated, user, logout } = useAuth()

  return (
    <main style={{ padding: '2rem', textAlign: 'left' }}>
      <h1>FixFlow — {title}</h1>
      <p>
        {isAuthenticated
          ? `Signed in as user #${user.id} (${user.role})`
          : 'Not signed in'}
      </p>
      {isAuthenticated && (
        <button type="button" onClick={logout} style={{ marginTop: '1rem' }}>
          Sign out
        </button>
      )}
    </main>
  )
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<PlaceholderPage title="Service Catalogue" />} />
          <Route path="/track" element={<PlaceholderPage title="Track Repair" />} />
          <Route path="/login" element={<PlaceholderPage title="Login" />} />
          <Route path="/register" element={<PlaceholderPage title="Register" />} />

          <Route element={<ProtectedRoute allowedRoles={['customer']} />}>
            <Route
              path="/requests/new"
              element={<PlaceholderPage title="Submit Repair Request" />}
            />
            <Route
              path="/requests/:requestId"
              element={<PlaceholderPage title="Repair Request Detail" />}
            />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
            <Route
              path="/admin/requests"
              element={<PlaceholderPage title="Admin Requests" />}
            />
            <Route
              path="/admin/requests/:requestId"
              element={<PlaceholderPage title="Admin Request Detail" />}
            />
            <Route
              path="/admin/services"
              element={<PlaceholderPage title="Manage Services" />}
            />
            <Route
              path="/admin/customers"
              element={<PlaceholderPage title="Customers" />}
            />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
