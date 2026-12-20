import ReactDOM from 'react-dom/client'
import App from './App'
import './styles.css'

// No StrictMode: it double-runs effects, which would run terminal commands twice.
ReactDOM.createRoot(document.getElementById('root')!).render(<App />)
