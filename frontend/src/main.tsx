import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './sidepanel/App'
import { ErrorBoundary } from './sidepanel/components/ErrorBoundary'
import './index.css'
import './i18n/config'

// Initialize Chrome API mock for browser development mode
if (import.meta.env.DEV && !window.chrome) {
  import('./lib/chromeMock').then(({ createChromeMock }) => {
    (window as any).chrome = createChromeMock();
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
)
