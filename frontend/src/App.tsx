import { BrowserRouter } from 'react-router-dom'

import { AppProviders } from './app/AppProviders'
import { AuthenticatedApp } from './app/AuthenticatedApp'
import { AuthProvider } from './features/auth/AuthProvider'

function App() {
  return (
    <AppProviders>
      <BrowserRouter>
        <AuthProvider>
          <AuthenticatedApp />
        </AuthProvider>
      </BrowserRouter>
    </AppProviders>
  )
}

export default App
