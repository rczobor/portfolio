var e=-9999;function t(e){let[t=0,n=0,r=0,i=1]=e.match(/[\d.]+/g)?.map(Number)??[];return[t/255,n/255,r/255,i]}function n(e){let t=e.getExtension(`OES_standard_derivatives`)?`#extension GL_OES_standard_derivatives : enable
#define FW(x) fwidth(x)
`:`#define FW(x) 0.06
`,n=e.createProgram();for(let[r,i]of[[e.VERTEX_SHADER,`attribute vec2 p;void main(){gl_Position=vec4(p,0.0,1.0);}`],[e.FRAGMENT_SHADER,t+`
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 r; uniform vec2 m; uniform float t; uniform float a;
uniform vec3 line; uniform vec3 hot;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0; float w = 0.5;
  for (int i = 0; i < 4; i++) { v += w * noise(p); p = p * 2.03 + vec2(17.0, 9.0); w *= 0.5; }
  return v;
}
void main() {
  vec2 uv = gl_FragCoord.xy / r.y;
  float d = distance(gl_FragCoord.xy, m) / r.y;
  float near = exp(-d * d * 12.0);
  float h = fbm(uv * 1.5 + vec2(t * 0.012, t * 0.007)) + near * 0.07;
  float v = h * 16.0;
  float dist = abs(fract(v - 0.5) - 0.5);
  float w = max(FW(v), 0.0001);
  // Every fifth line is slightly heavier.
  float major = 1.0 - step(0.5, mod(floor(v + 0.5), 5.0));
  float l = 1.0 - smoothstep(w * (0.5 + major * 0.5), w * (1.5 + major * 0.7), dist);
  vec3 col = mix(line, hot, near * 0.85);
  gl_FragColor = vec4(col, l * a * mix(0.6, 1.0, major) * (1.0 + near * 0.9));
}
`]]){let t=e.createShader(r);if(!t||(e.shaderSource(t,i),e.compileShader(t),!e.getShaderParameter(t,e.COMPILE_STATUS)))return null;e.attachShader(n,t)}if(e.linkProgram(n),!e.getProgramParameter(n,e.LINK_STATUS))return null;e.useProgram(n),e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),e.STATIC_DRAW);let r=e.getAttribLocation(n,`p`);e.enableVertexAttribArray(r),e.vertexAttribPointer(r,2,e.FLOAT,!1,0,0);let i=t=>e.getUniformLocation(n,t);return{size:i(`r`),pointer:i(`m`),time:i(`t`),alpha:i(`a`),line:i(`line`),hot:i(`hot`)}}function r(r){let i=r.getContext(`webgl`,{alpha:!0,premultipliedAlpha:!1,antialias:!1});if(!i)return null;let a=i,o=n(a);if(!o)return null;let s=matchMedia(`(prefers-reduced-motion: reduce)`),c=matchMedia(`(prefers-color-scheme: dark)`),l=[.5,.5,.5,.35],u=[.8,.1,.1,1],d=!1,f=0,p=0,m=40,h={x:e,y:e},g={x:e,y:e};function _(){let e=getComputedStyle(r);l=t(e.color),u=t(e.outlineColor)}function v(){if(!o)return;let t=Math.min(devicePixelRatio||1,2),n=Math.round(r.clientWidth*t),i=Math.round(r.clientHeight*t);if(!n||!i)return;(r.width!==n||r.height!==i)&&(r.width=n,r.height=i);let c=s.matches;a.viewport(0,0,n,i),a.uniform2f(o.size,n,i),a.uniform2f(o.pointer,c?e:h.x,c?e:h.y),a.uniform1f(o.time,c?40:m),a.uniform1f(o.alpha,l[3]),a.uniform3f(o.line,l[0],l[1],l[2]),a.uniform3f(o.hot,u[0],u[1],u[2]),a.clearColor(0,0,0,0),a.clear(a.COLOR_BUFFER_BIT),a.drawArrays(a.TRIANGLES,0,3)}function y(e){f=requestAnimationFrame(y),m+=Math.min(e-p,100)/1e3,p=e,h.x+=(g.x-h.x)*.08,h.y+=(g.y-h.y)*.08,v()}function b(){let e=!!o&&d&&!document.hidden&&!s.matches;e&&!f?(p=performance.now(),f=requestAnimationFrame(y)):!e&&f&&(cancelAnimationFrame(f),f=0),f||v()}function x(){_(),f||v()}function S(e){let t=r.getBoundingClientRect();if(!t.width)return;let n=r.clientWidth/t.width*Math.min(devicePixelRatio||1,2);g.x=(e.clientX-t.left)*n,g.y=(t.height-(e.clientY-t.top))*n}function C(e){e.preventDefault(),o=null,b()}function w(){o=n(a),b()}let T=new IntersectionObserver(([e])=>{d=e.isIntersecting,b()}),E=new ResizeObserver(()=>{f||v()}),D=new MutationObserver(x);return _(),T.observe(r),E.observe(r),D.observe(document.documentElement,{attributes:!0,attributeFilter:[`data-theme`]}),c.addEventListener(`change`,x),s.addEventListener(`change`,b),document.addEventListener(`visibilitychange`,b),window.addEventListener(`pointermove`,S,{passive:!0}),r.addEventListener(`webglcontextlost`,C),r.addEventListener(`webglcontextrestored`,w),()=>{cancelAnimationFrame(f),T.disconnect(),E.disconnect(),D.disconnect(),c.removeEventListener(`change`,x),s.removeEventListener(`change`,b),document.removeEventListener(`visibilitychange`,b),window.removeEventListener(`pointermove`,S),r.removeEventListener(`webglcontextlost`,C),r.removeEventListener(`webglcontextrestored`,w)}}export{r as startTopo};