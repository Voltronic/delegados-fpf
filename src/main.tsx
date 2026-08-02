import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from '@/ui/App'
import { configurarBarraEstado } from '@/adapters/nativo/barraEstado'
import './index.css'

configurarBarraEstado()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
