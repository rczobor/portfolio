function e(e,t,n){let r={...e};for(let i of Object.keys(r))r[i]=e[i]+(t[i]-e[i])*n;return r}var t=.1;function n(e,n,r,i){let a=Math.sin(e.azimuth),o=Math.cos(e.azimuth),s=Math.sin(e.pitch),c=Math.cos(e.pitch),l=[-a*c,-s,-o*c],u=[o,0,-a],d=[-a*s,c,-o*s],f=[e.x-l[0]*e.distance,e.y-l[1]*e.distance,e.z-l[2]*e.distance];f[1]=Math.max(f[1],i(f[0],f[2])+.6);let p=r*n,m=e=>e[0]*f[0]+e[1]*f[1]+e[2]*f[2],h=[[...u,-m(u)],[...d,-m(d)],[-l[0],-l[1],-l[2],m(l)]],g=[-400.1/399.9,-800*t/399.9],_=new Float32Array(16);for(let t=0;t<4;t++){let[n,i,a]=[h[0][t],h[1][t],h[2][t]];_[t*4]=n/p-e.screenX*a,_[t*4+1]=i/r-e.screenY*a,_[t*4+2]=g[0]*a+(t===3?g[1]:0),_[t*4+3]=-a}return{eye:f,right:u,up:d,forward:l,tanX:p,tanY:r,screenX:e.screenX,screenY:e.screenY,matrix:_}}function r(e,n,r,i){let a=e.matrix,o=a[3]*n+a[7]*r+a[11]*i+a[15];return o<=t?null:{x:(a[0]*n+a[4]*r+a[8]*i+a[12])/o,y:(a[1]*n+a[5]*r+a[9]*i+a[13])/o,distance:o}}function i(e,t,n){let{right:r,up:i,forward:a}=e,o=(t-e.screenX)*e.tanX,s=(n-e.screenY)*e.tanY;return[a[0]+o*r[0]+s*i[0],a[1]+o*r[1]+s*i[1],a[2]+o*r[2]+s*i[2]]}var a=[{x:-7.5,z:4.5,height:3.1,radius:2.5},{x:.5,z:-.5,height:3.7,radius:2.7},{x:8,z:-6.5,height:4.4,radius:3}],o=.72,s=`
const float SHARPNESS = ${o};
uniform vec4 uPeaks[${a.length}];
uniform vec4 uPointer;
uniform float uLift;

float hash(ivec2 cell) {
  uvec2 q = uvec2(cell) * uvec2(0x9E3779B1u, 0x85EBCA77u);
  uint h = q.x ^ q.y;
  h = (h ^ (h >> 15)) * 0x2C1B3C6Du;
  h = (h ^ (h >> 12)) * 0x297A2D39u;
  h ^= h >> 15;
  return float(h >> 8) / 16777216.0;
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  ivec2 c = ivec2(i);
  return mix(mix(hash(c), hash(c + ivec2(1, 0)), f.x),
             mix(hash(c + ivec2(0, 1)), hash(c + ivec2(1, 1)), f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float w = 0.5;
  for (int i = 0; i < 4; i++) { v += w * noise(p); p = p * 2.03 + vec2(17.0, 9.0); w *= 0.5; }
  return v;
}

float nearPointer(vec2 p) {
  vec2 d = p - uPointer.xy;
  return uPointer.w * exp(-dot(d, d) / (uPointer.z * uPointer.z));
}

float height(vec2 p) {
  float h = 1.8 * fbm(p * 0.13);
  vec2 q = p + 1.7 * (vec2(noise(p * 0.31 + 40.0), noise(p * 0.31 + 90.0)) - 0.5);
  for (int i = 0; i < ${a.length}; i++) {
    vec2 d = q - uPeaks[i].xy;
    h += uPeaks[i].z * exp(-pow(dot(d, d) / (uPeaks[i].w * uPeaks[i].w), SHARPNESS));
  }
  return h + uLift * nearPointer(p);
}
`;function c(e,t){let n=Math.imul(e,0x9e3779b1)^Math.imul(t,0x85ebca77);return n=Math.imul(n^n>>>15,739982445),n=Math.imul(n^n>>>12,695872825),n^=n>>>15,(n>>>8)/16777216}function l(e,t){let n=Math.floor(e),r=Math.floor(t),i=e=>e*e*e*(e*(e*6-15)+10),a=i(e-n),o=i(t-r),s=c(n,r)+(c(n+1,r)-c(n,r))*a;return s+(c(n,r+1)+(c(n+1,r+1)-c(n,r+1))*a-s)*o}function u(e,t){let n=0,r=.5;for(let i=0;i<4;i++)n+=r*l(e,t),e=e*2.03+17,t=t*2.03+9,r*=.5;return n}function d(e,t){let n=1.8*u(e*.13,t*.13),r=e+1.7*(l(e*.31+40,t*.31+40)-.5),i=t+1.7*(l(e*.31+90,t*.31+90)-.5);for(let e of a){let t=r-e.x,a=i-e.z;n+=e.height*Math.exp(-(((t*t+a*a)/(e.radius*e.radius))**o))}return n}function f(e){let{x:t,z:n}=e,r=d(t,n);for(let e=.5;e>.01;e/=2)for(let i=!0;i;){i=!1;for(let[a,o]of[[e,0],[-e,0],[0,e],[0,-e]]){let e=d(t+a,n+o);e>r&&(r=e,t+=a,n+=o,i=!0)}}return{x:t,y:r,z:n}}var p=a.map(f),m=p.length+1,h={x:p.reduce((e,t)=>e+t.x,0)/p.length,z:p.reduce((e,t)=>e+t.z,0)/p.length},g=e=>.36*Math.max(1,.8/e)**.7,_=e=>Math.min(1,Math.max(0,(1.15-e)/.4));function v(e){let t=_(e),n=Math.max(16+8*t,(1-t)*23/e);return{x:h.x,y:0,z:h.z,azimuth:-.95*t,pitch:Math.PI/2,distance:n/(2*g(e)),screenX:0,screenY:0,relief:0,fog:0,bold:1}}function y(e,t){return{arrive:{...e,azimuth:e.azimuth-t/2},leave:{...e,azimuth:e.azimuth+t/2}}}function b(e,t){let i=_(e),a=g(e),o=e=>1-e.top-e.bottom,s=(e,t)=>{let n=(e.bottom-e.top)/2-.04;return n>.04?t/(2*a*n):0},c={x:h.x+1,y:3.2,z:h.z,azimuth:-.42,pitch:.2,distance:19+13*i,screenX:.12*(1-i),screenY:0,relief:1,fog:1,bold:2.3},l=()=>{let t=n(c,e,a,()=>0),i=p.map(e=>r(t,e.x,e.y,e.z)??{x:0,y:0}),o=i.map(e=>e.y);return{high:Math.max(...o),low:Math.min(...o),left:Math.min(...i.map(e=>e.x))}},u=2*(t[0].bottom-t[0].top)-.16,{high:d,low:f}=l();c.distance*=Math.min(1.5,Math.max(1,(d-f)/Math.max(u,.01)));let m=l(),b=Math.max(0,m.high-m.low-u);c.screenY=o(t[0])-(m.high+m.low+b)/2,c.screenX+=Math.min(.12,Math.max(0,-.92-m.left));let x=[-.75,.1,.7],S=p.map((e,n)=>{let r=t[n+1];return{...c,x:e.x,y:e.y*.62,z:e.z,azimuth:x[n],pitch:.34,distance:Math.max(9.5+n+3*i,i*s(r,e.y*.38+.6)),screenX:.3*(1-i),screenY:-.06+i*o(r)}}),C=v(e);return[y(c,.12),...S.map(e=>y(e,.3)),y(C,0)]}var x=e=>e*e*(3-2*e);function S(t,n){let r=Math.min(Math.floor(n),t.length-1),i=n-r,{arrive:a,leave:o}=t[r],s=t[r+1];if(i<.5||!s)return e(a,o,Math.min(i*2,1));let c=x((i-.5)*2),l=e(o,s.arrive,c),u=Math.sin(Math.PI*c);return l.distance*=1+.18*u*l.relief,l.relief=x(Math.min(1,l.relief*2)),l}function C(e){let t=Math.floor(e+.25);return t>=m?m:t+.25}function w(e,t){let n=e.map(e=>{let n=e.getBoundingClientRect().top+window.scrollY;return{pinned:n,released:n+Math.max(e.offsetHeight-t,1)}}),r=n[n.length-1];return{ends:r.released+t,time(e){for(let[t,{pinned:r,released:i}]of n.entries()){if(e<r){if(t===0)return 0;let i=n[t-1].released;return t-.5+.5*(e-i)/(r-i)}if(e<=i)return t+.5*(e-r)/(i-r)}return Math.min(m,m-.5+.5*(e-r.released)/t)}}}var T=`#version 300 es
precision highp float;
precision highp int;
uniform float uRelief;
${s}`,E=`${T}
uniform mat4 uViewProjection;
uniform vec2 uOrigin;
uniform float uCell;
out vec2 vGround;

const int GRID = 320;
const int ROW = 2 * GRID + 4;

void main() {
  int k = clamp(gl_VertexID % ROW - 1, 0, 2 * GRID + 1);
  vGround = uOrigin + uCell * vec2(k >> 1, gl_VertexID / ROW + (k & 1));
  float y = uRelief > 0.0 ? uRelief * height(vGround) : 0.0;
  gl_Position = uViewProjection * vec4(vGround.x, y, vGround.y, 1.0);
}
`,D=206080,O=`${T}
uniform vec3 uEye;
uniform vec3 uLine;
uniform vec3 uHot;
uniform float uAlpha;
uniform float uPixel;
uniform vec3 uFog;
in vec2 vGround;
out vec4 colour;

float isoline(float v, float halfWidth) {
  float perPixel = fwidth(v);
  float pixels = abs(fract(v - 0.5) - 0.5) / max(perPixel, 1e-6);
  float line = 1.0 - smoothstep(halfWidth - 0.5, halfWidth + 0.5, pixels);
  float average = min(2.0 * halfWidth * perPixel, 0.5);
  return mix(line, average, smoothstep(0.2, 0.5, perPixel));
}

void main() {
  float h = height(vGround);
  float v = h * ${8 .toFixed(1)};
  float line = max(0.6 * isoline(v, 0.5 * uPixel), isoline(v / 5.0, 0.9 * uPixel));

  float away = distance(uEye, vec3(vGround.x, uRelief * h, vGround.y));
  float fog = mix(1.0, 1.0 - smoothstep(uFog.x, uFog.y, away), uFog.z);
  float near = nearPointer(vGround);

  float alpha = min(line * uAlpha * fog * (1.0 + 0.9 * near), 1.0);
  colour = vec4(mix(uLine, uHot, 0.85 * near) * alpha, alpha);
}
`,k=.18,A=320*k,j=19,M=2,N=30;function P(e){let[t=0,n=0,r=0,i=1]=e.match(/[\d.]+/g)?.map(Number)??[];return[t/255,n/255,r/255,i]}function F(e){let t=e.createProgram();for(let[n,r]of[[e.VERTEX_SHADER,E],[e.FRAGMENT_SHADER,O]]){let i=e.createShader(n);if(!i||(e.shaderSource(i,r),e.compileShader(i),!e.getShaderParameter(i,e.COMPILE_STATUS)))return null;e.attachShader(t,i)}if(e.linkProgram(t),!e.getProgramParameter(t,e.LINK_STATUS))return null;e.useProgram(t),e.enable(e.DEPTH_TEST),e.clearColor(0,0,0,0);let n=n=>e.getUniformLocation(t,n);return e.uniform4fv(n(`uPeaks`),a.flatMap(e=>[e.x,e.z,e.height,e.radius])),{cell:n(`uCell`),viewProjection:n(`uViewProjection`),origin:n(`uOrigin`),relief:n(`uRelief`),pointer:n(`uPointer`),lift:n(`uLift`),eye:n(`uEye`),line:n(`uLine`),hot:n(`uHot`),alpha:n(`uAlpha`),pixel:n(`uPixel`),fog:n(`uFog`)}}function I(e){let t=e.getContext(`webgl2`,{alpha:!0,antialias:!1,depth:!0});if(!t)return null;let n=t,r=F(n);if(!r)return null;let i=[.5,.5,.5,.35],a=[.8,.1,.1,1],o=Math.min(devicePixelRatio||1,M),s=0,c=0;return e.addEventListener(`webglcontextlost`,e=>{e.preventDefault(),r=null}),e.addEventListener(`webglcontextrestored`,()=>{r=F(n)}),{readColours(){let t=getComputedStyle(e);i=P(t.color),a=P(t.outlineColor)},pace(e){c+=e,++s<30||(c/s>N&&o>1&&(o=Math.max(1,o-.5)),s=c=0)},draw({camera:t,range:s,relief:c,fog:l,bold:u,pointer:d}){if(!r)return;let f=Math.round(e.clientWidth*o),p=Math.round(e.clientHeight*o);if(!f||!p)return;(e.width!==f||e.height!==p)&&(e.width=f,e.height=p),n.viewport(0,0,f,p);let m=Math.max(1,s/j),h=k*2**Math.ceil(Math.log2(m/1.1)),g=320*h,_=g*.36,v=(e,t)=>Math.floor((e+t*_-g/2)/h)*h;n.uniform1f(r.cell,h),n.uniform2f(r.origin,v(t.eye[0],t.forward[0]),v(t.eye[2],t.forward[2])),n.uniformMatrix4fv(r.viewProjection,!1,t.matrix),n.uniform3fv(r.eye,t.eye),n.uniform1f(r.relief,c),n.uniform4f(r.pointer,d.x,d.z,d.radius,d.strength),n.uniform1f(r.lift,d.lift),n.uniform3f(r.line,i[0],i[1],i[2]),n.uniform3f(r.hot,a[0],a[1],a[2]),n.uniform1f(r.alpha,Math.min(i[3]*u,1)),n.uniform1f(r.pixel,o),n.uniform3f(r.fog,A*.3*m,A*.72*m,l),n.clear(n.COLOR_BUFFER_BIT|n.DEPTH_BUFFER_BIT),n.drawArrays(n.TRIANGLE_STRIP,0,D)}}}var L=.14,R={x:46,z:31},z=document.createRange();function B(e){let t=[];for(let n of e){let e=n.getBoundingClientRect();if(e.bottom<0||e.top>window.innerHeight)continue;let[r,i]=n.firstElementChild?.children??[];for(let e of[r,i])for(let n of e?.children??[])z.selectNodeContents(n),t.push(...z.getClientRects())}return t}function V(e,t,n,r){let[a,o,s]=e.eye,[c,l,u]=i(e,t,n),f=e=>o+l*e-r*d(a+c*e,s+u*e);if(r<.001){if(l>=0)return null;let e=-o/l;return{x:a+c*e,z:s+u*e}}let p=0;for(let e=.5;e<90;e*=1.06){if(f(e)<0){let t=e;for(let e=0;e<6;e++){let e=(p+t)/2;f(e)<0?t=e:p=e}return{x:a+c*t,z:s+u*t}}p=e}return null}function H(e,t){let i=I(e);if(!i)return!1;let a=i,o=matchMedia(`(prefers-reduced-motion: reduce)`),s=matchMedia(`(prefers-color-scheme: dark)`),c=1,l=[],u=v(c),f=null,h=[],_=m,y=0,x=1,T=0,E=0,D=0,O=-1,k=null,A=-1,j={x:0,y:0,targetX:0,targetY:0,present:!1,strength:0};function M(){let n=e.clientWidth,r=t?.chapters[0].firstElementChild;if(x=r instanceof HTMLElement?r.offsetHeight:e.clientHeight,n&&x&&(c=n/x,u=v(c),t)){let e=t.chapters.map(e=>{let[t,n]=e.firstElementChild?.children??[],r=e.firstElementChild?.getBoundingClientRect();return!r||!t||!n?{top:.35,bottom:.75}:{top:(t.getBoundingClientRect().bottom-r.top)/r.height,bottom:(n.getBoundingClientRect().top-r.top)/r.height}});l=b(c,e),f=w(t.chapters,x),h=t.spots.map(e=>e.offsetWidth)}}function N(){let e=f?S(l,_):{...u,...R},t=Math.max(0,window.scrollY-(f?.ends??0))/x;if(o.matches)return e;e.azimuth+=.022*Math.sin(y*.3)*e.relief;let n=f?Math.min(1,t):1,r=t*(2*e.distance*g(c))*.35,i=5*Math.sin(y*.021)*n,a=4*Math.sin(y*.013)*n+r;return e.x+=i*Math.cos(e.azimuth)+a*Math.sin(e.azimuth),e.z+=a*Math.cos(e.azimuth)-i*Math.sin(e.azimuth),e}function P(){let t=N(),r=g(c),i=e.clientHeight/x;t.screenY=1-(1-t.screenY)/i;let s=n(t,e.clientWidth/e.clientHeight,r*i,(e,n)=>t.relief*d(e,n)),l=!o.matches&&j.strength>.001?V(s,j.x,j.y,t.relief):null;a.draw({camera:s,range:t.distance,relief:t.relief,fog:t.fog,bold:t.bold,pointer:{x:l?.x??0,z:l?.z??0,radius:t.relief>.5?2.4:.58*t.distance*r,lift:(1.1+t.relief)/8,strength:l?j.strength:0}}),k={camera:s,pose:t},F()}function F(){if(!t||!k)return;let{spots:n,spotLayer:i,ticks:a}=t,{camera:o,pose:s}=k,c=Math.round(_-.2),l=c>=1&&c<=n.length,u=f?(window.scrollY-f.ends)/x:1,d=Math.min(1,Math.max(0,1.15-u*3));if(i.style.visibility=d>0?`visible`:`hidden`,d>0){let i=e.clientWidth,a=e.clientHeight,u=B(t.chapters);for(let[e,t]of n.entries()){let n=p[e],f=r(o,n.x,n.y*s.relief,n.z),m=f?(f.x+1)/2*i:0,g=f?(1-f.y)/2*a:0,_=m+h[e],v=Math.min((m-4)/8,(i-_)/24),y=f&&(!l||e+1===c)&&!u.some(e=>m-14<e.right&&_+14>e.left&&g-14<e.bottom&&g+14>e.top)?d*Math.min(1,Math.max(0,v)):0;t.style.opacity=y.toFixed(2),t.style.pointerEvents=y>.5?``:`none`,f&&(t.style.transform=`translate(${m.toFixed(1)}px,${g.toFixed(1)}px)`)}}if(c!==A){A=c;for(let[e,t]of a.entries())e+1===c?t.setAttribute(`aria-current`,`step`):t.removeAttribute(`aria-current`),n[e].toggleAttribute(`data-current`,e+1===c)}}function z(e){T=requestAnimationFrame(z);let t=Math.min(e-E,100);E=e,y+=t/1e3,a.pace(t);let n=f?f.time(window.scrollY):m,r=1-Math.exp(-t/1e3/L);_=Math.abs(n-_)>1.25?n:_+(n-_)*r,Math.abs(n-_)<5e-4&&(_=n),j.x+=(j.targetX-j.x)*.1,j.y+=(j.targetY-j.y)*.1,j.strength+=(+!!j.present-j.strength)*.08,_===m&&e-D<30||(D=e,P())}function H(e=!1){let t=f?C(f.time(window.scrollY)):m;if(!e&&t===O)return F();O=_=t,P()}function U(){let e=!document.hidden&&!o.matches;e&&!T?(E=performance.now(),f&&(_=f.time(window.scrollY)),T=requestAnimationFrame(z)):!e&&T&&(cancelAnimationFrame(T),T=0),!T&&!document.hidden&&H(!0)}function W(){a.readColours(),M(),T||H(!0)}function G(t){if(t.pointerType===`touch`)return;let n=e.getBoundingClientRect();n.width&&(j.targetX=(t.clientX-n.left)/n.width*2-1,j.targetY=1-(t.clientY-n.top)/n.height*2,j.present||=(j.x=j.targetX,j.y=j.targetY,!0))}return new ResizeObserver(W).observe(e),window.addEventListener(`resize`,W),new MutationObserver(W).observe(document.documentElement,{attributes:!0,attributeFilter:[`data-theme`]}),s.addEventListener(`change`,W),o.addEventListener(`change`,U),document.addEventListener(`visibilitychange`,U),window.addEventListener(`scroll`,()=>T||H(),{passive:!0}),window.addEventListener(`pointermove`,G,{passive:!0}),document.documentElement.addEventListener(`pointerleave`,()=>j.present=!1),e.addEventListener(`webglcontextrestored`,()=>T||H(!0)),document.fonts.ready.then(W),a.readColours(),M(),U(),!0}export{H as startRelief};