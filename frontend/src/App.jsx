import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from './components/ProtectedRoute.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
import { useAuth } from './hooks/useAuth.js'
import { MainLayout } from './layouts/MainLayout.jsx'
import { LoginPage } from './pages/auth/LoginPage.jsx'
import { RegisterPage } from './pages/auth/RegisterPage.jsx'
import { AdminRequestDetailPage } from './pages/admin/AdminRequestDetailPage.jsx'
import { AdminRequestsPage } from './pages/admin/AdminRequestsPage.jsx'
import { CataloguePage } from './pages/customer/CataloguePage.jsx'
import { RequestDetailPage } from './pages/customer/RequestDetailPage.jsx'
import { SubmitRequestPage } from './pages/customer/SubmitRequestPage.jsx'
import { TrackRequestPage } from './pages/customer/TrackRequestPage.jsx'

function PlaceholderPage({ title }) {
  const { isAuthenticated, user } = useAuth()

  return (
    <section>
      <h1 style={{ fontSize: '2rem', margin: '0 0 0.75rem' }}>{title}</h1>
      <p>
        {isAuthenticated
          ? `Signed in as user #${user.id} (${user.role})`
          : 'Not signed in'}
      </p>
    </section>
  )
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<MainLayout />}>
            <Route path="/" element={<CataloguePage />} />
            <Route path="/track" element={<TrackRequestPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            <Route element={<ProtectedRoute allowedRoles={['customer']} />}>
              <Route path="/requests/new" element={<SubmitRequestPage />} />
              <Route
                path="/requests/:requestId"
                element={<RequestDetailPage />}
              />
            </Route>

            <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
              <Route
                path="/admin/requests"
                element={<AdminRequestsPage />}
              />
              <Route
                path="/admin/requests/:requestId"
                element={<AdminRequestDetailPage />}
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
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
