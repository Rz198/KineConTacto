import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router-dom'
import { SessionBootstrap } from '@/features/auth/SessionBootstrap'
import { SessionManager } from '@/features/auth/SessionManager'
import { router } from '@/routes'
import { queryClient } from './queryClient'

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <SessionBootstrap>
        <SessionManager />
        <RouterProvider router={router} />
      </SessionBootstrap>
    </QueryClientProvider>
  )
}
