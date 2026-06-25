import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AhaApp } from './AhaApp'
import { initializeTheme } from './theme'
import './styles.css'

initializeTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AhaApp />
  </StrictMode>,
)
