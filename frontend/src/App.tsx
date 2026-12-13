import { BrowserRouter } from 'react-router-dom'

import { AppProviders } from './app/AppProviders'
import { AppRoutes } from './app/AppRoutes'

function App() {
  return (
    <AppProviders>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProviders>
  )
}

export default App
