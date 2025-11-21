import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './sidepanel/App'
import './index.css'
import './i18n/config'
import { createChromeMock } from './lib/chromeMock'

// Initialize Chrome API mock for browser development mode
if (!window.chrome || !window.chrome.storage) {
  (window as any).chrome = createChromeMock();
  console.log('[Browser Mode] Chrome API mock initialized');
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
