import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter';
import './index.css'
import App from './App.tsx'

// Refuse to run inside another site's frame (GitHub Pages can't send frame-ancestors).
if (window.top !== window.self) throw new Error('Money Hub must be opened directly.');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
