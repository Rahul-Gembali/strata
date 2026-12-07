import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { initGlobalFoley } from './lib/foley'
import './index.css'
import App from './App.tsx'

initGlobalFoley()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
