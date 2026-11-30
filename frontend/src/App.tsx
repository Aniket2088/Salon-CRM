import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './lib/auth'
import { ToastProvider } from './lib/toast'
import { WorkspaceProvider } from './lib/workspace'
import { AppShell } from './layouts/AppShell'
import { LoginPage } from './pages/LoginPage'
import { AppointmentsPage } from './pages/AppointmentsPage'
import { ComingSoonPage } from './pages/ComingSoonPage'
import { ClientsPage } from './pages/ClientsPage'
import { ServicesPage } from './pages/ServicesPage'
import { PayrollPage } from './pages/PayrollPage'
function BootScreen() {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        background:
          'radial-gradient(60% 50% at 50% 0%, #f4ead8 0%, transparent 60%), #faf7f1',
      }}
    >
      <div style={{ display: 'grid', justifyItems: 'center', gap: 14 }}>
        <div
          style={{
            width: 48,
            height: 48,
            borderRadius: 14,
            display: 'grid',
            placeItems: 'center',
            background: 'linear-gradient(145deg, #e2c48f, #b28a49)',
            color: '#1b140e',
            fontFamily: 'var(--font-display)',
            fontSize: 24,
            fontWeight: 600,
            boxShadow: '0 12px 30px -14px rgba(168,130,63,.8)',
          }}
        >
          S
        </div>
        <div style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>SalonSuite</div>
        <span className="spinner spinner--dark" />
      </div>
    </div>
  )
}

function ProtectedRoute() {
  const { user, booting } = useAuth()
  const location = useLocation()

  if (booting) return <BootScreen />
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }
  return (
    <WorkspaceProvider>
      <AppShell />
    </WorkspaceProvider>
  )
}

function LoginRoute() {
  const { user, booting } = useAuth()
  if (booting) return <BootScreen />
  if (user) return <Navigate to="/appointments" replace />
  return <LoginPage />
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginRoute />} />
            <Route element={<ProtectedRoute />}>
              <Route index element={<Navigate to="/appointments" replace />} />
              <Route path="/appointments" element={<AppointmentsPage />} />
              <Route path="/coming-soon" element={<ComingSoonPage />} />
              <Route path="*" element={<Navigate to="/appointments" replace />} />
              <Route path="/clients" element={<ClientsPage />} />
              <Route path="/services" element={<ServicesPage />} />
               <Route path="/payroll" element={<PayrollPage />} />
            </Route>
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}
