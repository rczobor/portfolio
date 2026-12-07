// The contour lines of the contour tile: isolines of layered noise that drift slowly, drawn
// by one fragment shader. Near the pointer the terrain lifts a little and the lines warm to
// the accent colour. Taken from the current site's background, unchanged but for this note.
//
// Colours come from the canvas's own CSS, so a theme change needs no code here:
// `color` is the line colour, its alpha the line opacity, and `outline-color` the accent.

const VERTEX = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.0,1.0);}'

// r: canvas size in pixels. m: pointer position in pixels, from the bottom left. t: seconds.
// a: line opacity. FW is the width of one pixel in contour units, which keeps lines one
// pixel wide however steep the terrain is.
const FRAGMENT = `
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
`

const MAX_PIXEL_RATIO = 2
/** The moment of the animation that the still frame shows, in seconds. */
const STILL_TIME = 40
const FAR_AWAY = -9999

type Rgba = [red: number, green: number, blue: number, alpha: number]

/** Reads a computed colour such as `rgba(140, 122, 85, 0.34)` as numbers from 0 to 1. */
export function parseColour(computed: string): Rgba {
  const [red = 0, green = 0, blue = 0, alpha = 1] = computed.match(/[\d.]+/g)?.map(Number) ?? []
  return [red / 255, green / 255, blue / 255, alpha]
}

function compile(gl: WebGLRenderingContext) {
  // Without the derivatives extension, assume a fixed line width.
  const head = gl.getExtension('OES_standard_derivatives')
    ? '#extension GL_OES_standard_derivatives : enable\n#define FW(x) fwidth(x)\n'
    : '#define FW(x) 0.06\n'
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, head + FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return null
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  gl.useProgram(program)

  // One triangle that covers the whole canvas.
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const position = gl.getAttribLocation(program, 'p')
  gl.enableVertexAttribArray(position)
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)

  const uniform = (name: string) => gl.getUniformLocation(program, name)
  return {
    size: uniform('r'),
    pointer: uniform('m'),
    time: uniform('t'),
    alpha: uniform('a'),
    line: uniform('line'),
    hot: uniform('hot'),
  }
}

/**
 * Starts the background on a canvas and returns a function that stops it, or null if
 * WebGL is unavailable, in which case nothing is drawn.
 *
 * It animates only while the tab is showing and the canvas is on screen. A visitor who
 * prefers reduced motion gets one still frame and no pointer effect.
 */
export function startTopo(canvas: HTMLCanvasElement): (() => void) | null {
  const context = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: false, antialias: false })
  if (!context) return null
  const gl = context
  let uniforms = compile(gl)
  if (!uniforms) return null

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const darkScheme = matchMedia('(prefers-color-scheme: dark)')
  let line: Rgba = [0.5, 0.5, 0.5, 0.35]
  let hot: Rgba = [0.8, 0.1, 0.1, 1]
  let onScreen = false
  let frame = 0
  let lastFrame = 0
  let time = STILL_TIME
  // The pointer as drawn trails the real one, so the lift glides instead of jumping.
  const pointer = { x: FAR_AWAY, y: FAR_AWAY }
  const target = { x: FAR_AWAY, y: FAR_AWAY }

  function readColours() {
    const style = getComputedStyle(canvas)
    line = parseColour(style.color)
    hot = parseColour(style.outlineColor)
  }

  function draw() {
    if (!uniforms) return
    const ratio = Math.min(devicePixelRatio || 1, MAX_PIXEL_RATIO)
    const width = Math.round(canvas.clientWidth * ratio)
    const height = Math.round(canvas.clientHeight * ratio)
    if (!width || !height) return
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    const still = reducedMotion.matches
    gl.viewport(0, 0, width, height)
    gl.uniform2f(uniforms.size, width, height)
    gl.uniform2f(uniforms.pointer, still ? FAR_AWAY : pointer.x, still ? FAR_AWAY : pointer.y)
    gl.uniform1f(uniforms.time, still ? STILL_TIME : time)
    gl.uniform1f(uniforms.alpha, line[3])
    gl.uniform3f(uniforms.line, line[0], line[1], line[2])
    gl.uniform3f(uniforms.hot, hot[0], hot[1], hot[2])
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  function animate(now: number) {
    frame = requestAnimationFrame(animate)
    // Time counts only while animating, and a long gap between frames never makes the
    // pattern jump.
    time += Math.min(now - lastFrame, 100) / 1000
    lastFrame = now
    pointer.x += (target.x - pointer.x) * 0.08
    pointer.y += (target.y - pointer.y) * 0.08
    draw()
  }

  /** Starts or stops the animation to match the conditions, and redraws when it is stopped. */
  function update() {
    const shouldAnimate = Boolean(uniforms) && onScreen && !document.hidden && !reducedMotion.matches
    if (shouldAnimate && !frame) {
      lastFrame = performance.now()
      frame = requestAnimationFrame(animate)
    } else if (!shouldAnimate && frame) {
      cancelAnimationFrame(frame)
      frame = 0
    }
    if (!frame) draw()
  }

  function refreshColours() {
    readColours()
    if (!frame) draw()
  }

  function onPointerMove(event: PointerEvent) {
    const box = canvas.getBoundingClientRect()
    if (!box.width) return
    // From CSS pixels on the page to canvas pixels, measured from the bottom left.
    const scale = (canvas.clientWidth / box.width) * Math.min(devicePixelRatio || 1, MAX_PIXEL_RATIO)
    target.x = (event.clientX - box.left) * scale
    target.y = (box.height - (event.clientY - box.top)) * scale
  }

  // A browser may take the WebGL context away, for example from a tab in the background,
  // and hand it back later.
  function onContextLost(event: Event) {
    event.preventDefault()
    uniforms = null
    update()
  }
  function onContextRestored() {
    uniforms = compile(gl)
    update()
  }

  const visibility = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting
    update()
  })
  const resize = new ResizeObserver(() => {
    if (!frame) draw()
  })
  // The theme is the system's, or the visitor's choice set as an attribute on <html>.
  const theme = new MutationObserver(refreshColours)

  readColours()
  visibility.observe(canvas)
  resize.observe(canvas)
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  darkScheme.addEventListener('change', refreshColours)
  reducedMotion.addEventListener('change', update)
  document.addEventListener('visibilitychange', update)
  window.addEventListener('pointermove', onPointerMove, { passive: true })
  canvas.addEventListener('webglcontextlost', onContextLost)
  canvas.addEventListener('webglcontextrestored', onContextRestored)

  return () => {
    cancelAnimationFrame(frame)
    visibility.disconnect()
    resize.disconnect()
    theme.disconnect()
    darkScheme.removeEventListener('change', refreshColours)
    reducedMotion.removeEventListener('change', update)
    document.removeEventListener('visibilitychange', update)
    window.removeEventListener('pointermove', onPointerMove)
    canvas.removeEventListener('webglcontextlost', onContextLost)
    canvas.removeEventListener('webglcontextrestored', onContextRestored)
  }
}
