import CssBaseline from '@mui/material/CssBaseline'
import { ThemeProvider } from '@mui/material/styles'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'motion/react'
import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Link, Outlet, RouterProvider, ScrollRestoration, useRouteError } from 'react-router-dom'
import { SessionProvider } from './auth/SessionContext'
import { Shell } from './components/Shell'
import { FeedbackProvider, FullPageLoader } from './components/ui'
import { ApiError } from './data/api'
import { theme } from './theme'
import Home from './pages/Home'

const Matches = lazy(() => import('./pages/Matches'))
const Match = lazy(() => import('./pages/Match'))
const NewMatch = lazy(() => import('./pages/MatchSetup').then((m) => ({ default: m.NewMatch })))
const EditMatch = lazy(() => import('./pages/MatchSetup').then((m) => ({ default: m.EditMatch })))
const QuickMatch = lazy(() => import('./pages/QuickMatch'))
const Score = lazy(() => import('./pages/Score'))
const Live = lazy(() => import('./pages/Live'))
const Teams = lazy(() => import('./pages/Teams'))
const Team = lazy(() => import('./pages/Team'))
const Players = lazy(() => import('./pages/Players'))
const Player = lazy(() => import('./pages/Player'))
const Tournaments = lazy(() => import('./pages/Tournaments'))
const Tournament = lazy(() => import('./pages/Tournament'))
const Import = lazy(() => import('./pages/Import'))

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5_000,
      // Guests read from this device, which works without a connection.
      networkMode: 'always',
      retry: (n, e) => !(e instanceof ApiError && e.status < 500) && n < 2,
    },
    mutations: { networkMode: 'always' },
  },
})

const Signed = () => (
  <SessionProvider loading={<FullPageLoader />}>
    <Suspense fallback={<FullPageLoader />}><Outlet /></Suspense>
  </SessionProvider>
)

const plain = { maxWidth: 460, margin: '20vh auto', padding: 24, textAlign: 'center' } as const
const NotFound = () => <div style={plain}><h1>Page not found</h1><p><Link to="/">Go to the home page</Link></p></div>

function Broken() {
  console.error(useRouteError())
  return (
    <div style={plain}>
      <h1>Something went wrong</h1>
      <p>Your scoring is saved. Reload the page to carry on.</p>
      <button onClick={() => location.reload()}>Reload</button>
    </div>
  )
}

const router = createBrowserRouter([
  {
    // A new page opens at its top; going back returns to where the reader was
    element: <><ScrollRestoration /><Outlet /></>,
    errorElement: <Broken />,
    children: [
      { path: '/live/:token', element: <Suspense fallback={<FullPageLoader />}><Live /></Suspense> },
      {
        element: <Signed />,
        children: [
          { path: '/matches/:id/score', element: <Score /> },
          {
            element: <Shell />,
            children: [
              { path: '/', element: <Home /> },
              { path: '/matches', element: <Matches /> },
              { path: '/matches/new', element: <NewMatch /> },
              { path: '/matches/quick', element: <QuickMatch /> },
              { path: '/matches/:id', element: <Match /> },
              { path: '/matches/:id/edit', element: <EditMatch /> },
              { path: '/teams', element: <Teams /> },
              { path: '/teams/:id', element: <Team /> },
              { path: '/players', element: <Players /> },
              { path: '/players/:id', element: <Player /> },
              { path: '/tournaments', element: <Tournaments /> },
              { path: '/tournaments/:id', element: <Tournament /> },
              { path: '/import', element: <Import /> },
              { path: '*', element: <NotFound /> },
            ],
          },
        ],
      },
    ],
  },
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider theme={theme} defaultMode="dark">
      <CssBaseline />
      <MotionConfig reducedMotion="user">
        <QueryClientProvider client={queryClient}>
          <FeedbackProvider><RouterProvider router={router} /></FeedbackProvider>
        </QueryClientProvider>
      </MotionConfig>
    </ThemeProvider>
  </StrictMode>,
)
