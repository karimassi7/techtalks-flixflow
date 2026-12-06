import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from './components/ProtectedRoute.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
import { MainLayout } from './layouts/MainLayout.jsx'
import { AdminRequestDetailPage } from './pages/admin/AdminRequestDetailPage.jsx'
import { AdminRequestsPage } from './pages/admin/AdminRequestsPage.jsx'
import { AdminCustomersPage } from './pages/admin/AdminCustomersPage.jsx'
import { AdminServicesPage } from './pages/admin/AdminServicesPage.jsx'
import { LoginPage } from './pages/auth/LoginPage.jsx'
import { RegisterPage } from './pages/auth/RegisterPage.jsx'
import { CataloguePage } from './pages/customer/CataloguePage.jsx'
import { RequestDetailPage } from './pages/customer/RequestDetailPage.jsx'
import { SubmitRequestPage } from './pages/customer/SubmitRequestPage.jsx'
import { TrackRequestPage } from './pages/customer/TrackRequestPage.jsx'
import { NotFoundPage } from './pages/NotFoundPage.jsx'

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
              <Route path="/admin/requests" element={<AdminRequestsPage />} />
              <Route
                path="/admin/requests/:requestId"
                element={<AdminRequestDetailPage />}
              />
              <Route
                path="/admin/services"
                element={<AdminServicesPage />}
              />
              <Route
                path="/admin/customers"
                element={<AdminCustomersPage />}
              />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
