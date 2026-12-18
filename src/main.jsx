import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { ModeProvider } from './context/ModeProvider.jsx'

// After a deploy, a tab still running the previous build asks for chunk names
// that no longer exist. Reload once to pick up the new build; a second failure
// within 10 s is left to surface, so a broken deploy can't loop.
window.addEventListener('vite:preloadError', (event) => {
  try {
    const last = Number(sessionStorage.getItem('chunk-reload') || 0)
    if (Date.now() - last < 10_000) return
    sessionStorage.setItem('chunk-reload', String(Date.now()))
  } catch {
    return // no storage, so no loop guard: don't reload
  }
  event.preventDefault()
  window.location.reload()
})

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ModeProvider>
      <App />
    </ModeProvider>
  </React.StrictMode>,
)
