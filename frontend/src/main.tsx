import { StrictMode, Suspense, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { Navigate, RouterProvider, createBrowserRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'motion/react'
import '@fontsource-variable/inter'
import '@fontsource-variable/space-grotesk'
import { ApiError } from './api/client'
import { AuthProvider } from './auth/AuthContext'
import { RequireAuth } from './auth/RequireAuth'
import { Layout } from './components/Layout'
import { Spinner } from './components/ui'
import { applyTheme } from './lib/theme'
import { AssessmentPage, AssessmentsPage, LandingPage, LoginPage, OrganizationsPage, ProgressPage, UsersPage } from './pages/lazyPages'
import './index.css'

applyTheme()   // thème mémorisé appliqué avant le premier rendu (pas de flash clair → sombre)

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // On ne réessaie pas une requête refusée (401/403/404) : le résultat ne changerait pas.
      retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2,
    },
  },
})

const page = (element: ReactNode) => <Suspense fallback={<Spinner />}>{element}</Suspense>

const router = createBrowserRouter([
  { path: '/', element: page(<LandingPage />) },
  { path: '/connexion', element: page(<LoginPage />) },
  {
    element: <RequireAuth><Layout /></RequireAuth>,
    children: [
      { path: '/evaluations', element: page(<AssessmentsPage />) },
      { path: '/evaluations/:id', element: page(<AssessmentPage />) },
      { path: '/progression', element: page(<ProgressPage />) },
      { path: '/organisations', element: <RequireAuth roles={['ADMIN']}>{page(<OrganizationsPage />)}</RequireAuth> },
      { path: '/utilisateurs', element: <RequireAuth roles={['ADMIN']}>{page(<UsersPage />)}</RequireAuth> },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        {/* reducedMotion="user" : animations coupées si le système le demande */}
        <MotionConfig reducedMotion="user">
          <RouterProvider router={router} />
        </MotionConfig>
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
)
