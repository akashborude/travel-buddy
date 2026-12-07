import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { Toaster } from 'sonner'
import App from './App'
import { useTheme } from './lib/theme'
import { Provider } from 'react-redux'
import { store } from './store'
import './styles/globals.css'

function ThemedToaster() {
  const { theme } = useTheme()
  return <Toaster theme={theme} position="top-center" richColors closeButton />
}

const root = document.getElementById('root')
if (!root) throw new Error('Root element missing')

createRoot(root).render(
  <StrictMode>
    <Provider store={store}>
      <BrowserRouter>
        <App />
        <ThemedToaster />
      </BrowserRouter>
    </Provider>
  </StrictMode>,
)


