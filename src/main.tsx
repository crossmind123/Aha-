import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AhaApp } from './AhaApp'
import { DesktopExperienceGate } from './features/device/DesktopExperienceGate'
import { initializeTheme } from './theme'
import './styles.css'

initializeTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DesktopExperienceGate>
      <AhaApp />
    </DesktopExperienceGate>
  </StrictMode>,
)
