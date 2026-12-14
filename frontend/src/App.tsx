import { AuthProvider } from './auth/AuthContext'
import { AppRoutes } from './routes'

export function App() {
  // AuthProvider di dalam BrowserRouter (main.tsx) karena memakai useNavigate
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  )
}
