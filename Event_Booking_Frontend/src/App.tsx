import { QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { BrowserRouter } from 'react-router'
import { AppToaster } from './components/ui/AppToaster'
import { AuthProvider } from './features/auth/AuthProvider'
import { PrimeProvider } from './lib/prime/PrimeProvider'
import { createQueryClient } from './lib/queryClient'
import { AppRoutes } from './routes/AppRoutes'

function App() {
  const [queryClient] = useState(createQueryClient)

  return (
    <PrimeProvider>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AuthProvider>
            <AppRoutes />
            <AppToaster />
          </AuthProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </PrimeProvider>
  )
}

export default App
