// Run at build time by scripts/prerender.mjs: the page as HTML, so it reads in full
// before (and without) JavaScript, and the small script that runs before first paint.
import { renderToString } from 'react-dom/server'
import { App } from './App.tsx'
import { detailAt, frame, insetsFor, pad, parseView } from './board/camera.ts'
import { FIRST_STOP, STOP_PADDING, STOP_ZOOM } from './board/layout.ts'
import { home } from './content/home.ts'

export const html = renderToString(<App />)

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
export const head = `<title>${escape(home.title)}</title>\n    <meta name="description" content="${escape(home.description)}" />`

/**
 * Before first paint: note that JavaScript is on, apply the reader's saved theme, choose
 * board or page (a page for readers who asked for less motion, and for windows up to 900
 * wide, where a framed stop's text would be too small to read), and put the camera where
 * it will be, so nothing jumps when the app starts. It reuses the camera's own functions by pasting their source, which is why
 * those are written to stand alone.
 */
export const firstPaint = `(function(){var d=document.documentElement,s={};try{s=localStorage}catch(e){}
d.classList.add('js');
var t=s.theme;if(t==='light'||t==='dark')d.dataset.theme=t;
var parseView=${parseView},frame=${frame},insetsFor=${insetsFor},detailAt=${detailAt};
var saved=parseView(location.hash),m=s.mode;
if(saved)m='board';
else if(m!=='board'&&m!=='page')m=matchMedia('(prefers-reduced-motion: reduce)').matches||innerWidth<=900?'page':'board';
d.dataset.mode=m;
if(m==='board'){var w=innerWidth,h=innerHeight,v=saved||frame(${JSON.stringify(pad(FIRST_STOP, STOP_PADDING))},{w:w,h:h},insetsFor(w),${STOP_ZOOM});
d.style.setProperty('--camera','translate('+(w/2-v.x*v.z)+'px,'+(h/2-v.y*v.z)+'px) scale('+v.z+')');d.dataset.detail=detailAt(v.z)}})()`
