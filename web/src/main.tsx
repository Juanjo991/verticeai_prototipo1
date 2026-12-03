import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/schibsted-grotesk'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
import '@fontsource/ibm-plex-mono/600.css'
import './index.css'
import App from './App'
import { Falla } from './components/Falla'
import { aplicarTema, leerTema } from './preferencias'

aplicarTema(leerTema())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Falla>
      <App />
    </Falla>
  </StrictMode>,
)