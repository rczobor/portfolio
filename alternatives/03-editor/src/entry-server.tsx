import { renderToString } from 'react-dom/server'
import { App } from './App.tsx'
import { ALIASES, ITEM_IDS } from './items.ts'
import { selectionCss } from './selection-css.ts'
import { readHash } from './url-state.ts'

/**
 * What the build writes into index.html: the whole page as HTML, and a few lines for the
 * head that read the link and the saved theme before anything is painted. The link is read
 * by the same function the application uses, written out as source.
 */
export function render() {
  const boot = `(function(){var d=document.documentElement,s=(${readHash.toString()})(location.hash,${JSON.stringify(ITEM_IDS)},${JSON.stringify(ALIASES)});d.dataset.view=s.view;d.dataset.sel=s.sel;d.dataset.vehicle=s.vehicle;try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")d.dataset.theme=t}catch(e){}})()`
  return {
    app: renderToString(<App />),
    head: `<style id="selection">${selectionCss()}</style><script>${boot}</script>`,
  }
}
