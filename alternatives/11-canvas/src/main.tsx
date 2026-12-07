import { hydrateRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { tintBrowser } from './settings.ts'
import './styles.css'

const root = document.getElementById('root')
// The page was written out at build time (scripts/prerender.mjs); this only brings it to life.
if (root) hydrateRoot(root, <App />)
// A theme saved on an earlier visit is already applied (the inline script in index.html).
if (document.documentElement.dataset.theme) tintBrowser()
