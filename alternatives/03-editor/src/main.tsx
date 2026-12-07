import { hydrateRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { selectionCss } from './selection-css.ts'
import './styles.css'

// The built page carries these rules already; the development server's page does not.
if (import.meta.env.DEV) {
  document.head.append(Object.assign(document.createElement('style'), { id: 'selection', textContent: selectionCss() }))
}

hydrateRoot(document.getElementById('root')!, <App />)
