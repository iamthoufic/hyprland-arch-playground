import ReactDOM from 'react-dom/client'
import App from './App'
import '@fontsource-variable/cascadia-code'
import './styles.css'

// No StrictMode: it double-runs effects, which would run terminal commands twice.
ReactDOM.createRoot(document.getElementById('root')!).render(<App />)

// Keep the app cached on this device so repeat visits don't download it again.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data?.type !== 'archland:update') return
    import('./lib/store').then(({ useSys, flushSave }) => {
      flushSave()
      useSys.getState().notify('Update available', 'A new version of Archland was downloaded. Reload the page to use it. Your work is saved.', { urgency: 'normal', timeout: 15000 })
    })
  })
}
