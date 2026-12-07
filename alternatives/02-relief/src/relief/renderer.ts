import type { Camera } from './camera.ts'
import { FRAGMENT, GRID, VERTEX, VERTICES } from './shader.ts'
import { PEAKS } from './terrain.ts'

/** The width of a grid cell in world units. The grid is `GRID` of them on a side. */
const CELL = 0.18
const SIZE = GRID * CELL
/**
 * How far the camera stands from its subject in the film's usual views. The grid and the
 * fog are sized for that distance.
 */
const USUAL_RANGE = 19
const MAX_PIXEL_RATIO = 2
/** A frame slower than this many milliseconds, on average, lowers the resolution a step. */
const SLOW_FRAME = 30

type Rgba = [red: number, green: number, blue: number, alpha: number]

/** Reads a computed colour such as `rgba(140, 122, 85, 0.34)` as numbers from 0 to 1. */
function parseColour(computed: string): Rgba {
  const [red = 0, green = 0, blue = 0, alpha = 1] = computed.match(/[\d.]+/g)?.map(Number) ?? []
  return [red / 255, green / 255, blue / 255, alpha]
}

function compile(gl: WebGL2RenderingContext) {
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      if (import.meta.env.DEV) console.error(gl.getShaderInfoLog(shader))
      return null
    }
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  gl.useProgram(program)
  gl.enable(gl.DEPTH_TEST)
  gl.clearColor(0, 0, 0, 0)

  const uniform = (name: string) => gl.getUniformLocation(program, name)
  gl.uniform4fv(uniform('uPeaks'), PEAKS.flatMap((peak) => [peak.x, peak.z, peak.height, peak.radius]))
  return {
    cell: uniform('uCell'),
    viewProjection: uniform('uViewProjection'),
    origin: uniform('uOrigin'),
    relief: uniform('uRelief'),
    pointer: uniform('uPointer'),
    lift: uniform('uLift'),
    eye: uniform('uEye'),
    line: uniform('uLine'),
    hot: uniform('uHot'),
    alpha: uniform('uAlpha'),
    pixel: uniform('uPixel'),
    fog: uniform('uFog'),
  }
}

/** What one frame shows. */
export type Scene = {
  camera: Camera
  /** How far the camera stands from what it looks at. */
  range: number
  relief: number
  /** How much the lines fade with distance, from 0 to 1, and how much stronger they are than their CSS opacity. */
  fog: number
  bold: number
  /** The bump under the pointer: where it is, how wide, how high, and how present from 0 to 1. */
  pointer: { x: number; z: number; radius: number; lift: number; strength: number }
}

/**
 * Sets up WebGL2 on a canvas, or returns null where it cannot. The line colour, its
 * opacity and the accent come from the canvas's own CSS (`color` and `outline-color`), so
 * a theme change needs no code here beyond `readColours`.
 */
export function createRenderer(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: true })
  if (!context) return null
  const gl = context
  let uniforms = compile(gl)
  if (!uniforms) return null

  let line: Rgba = [0.5, 0.5, 0.5, 0.35]
  let hot: Rgba = [0.8, 0.1, 0.1, 1]
  let ratio = Math.min(devicePixelRatio || 1, MAX_PIXEL_RATIO)
  let frames = 0
  let spent = 0

  // A browser may take the WebGL context away, for example from a tab in the background,
  // and hand it back later.
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    uniforms = null
  })
  canvas.addEventListener('webglcontextrestored', () => {
    uniforms = compile(gl)
  })

  return {
    readColours() {
      const style = getComputedStyle(canvas)
      line = parseColour(style.color)
      hot = parseColour(style.outlineColor)
    },

    /**
     * Tells the renderer how long a frame took while animating. A device that cannot keep
     * up gets a coarser canvas, once and for good: sharpness matters less than smoothness.
     */
    pace(milliseconds: number) {
      spent += milliseconds
      if (++frames < 30) return
      if (spent / frames > SLOW_FRAME && ratio > 1) ratio = Math.max(1, ratio - 0.5)
      frames = spent = 0
    },

    draw({ camera, range, relief, fog, bold, pointer }: Scene) {
      if (!uniforms) return
      const width = Math.round(canvas.clientWidth * ratio)
      const height = Math.round(canvas.clientHeight * ratio)
      if (!width || !height) return
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }
      gl.viewport(0, 0, width, height)

      // A low or a narrow screen sees the opening from further away than the usual views,
      // and the land it looks at must still be there: the fog recedes in step with the
      // camera, and the grid reaches after it by doubling its cells. A coarser grid's
      // corners are corners of the finer one, so only the land's sharpest points change
      // with the cells, and the lines keep their places, as each pixel works out its own
      // height. The cells double a tenth late: the fog still hides the grid's edge there,
      // and by then the climb to the map has all but flattened the land.
      const far = Math.max(1, range / USUAL_RANGE)
      const cell = CELL * 2 ** Math.ceil(Math.log2(far / 1.1))
      const size = GRID * cell
      // The grid lies ahead of the camera: centred under it when it looks straight down,
      // pushed forward as it levels out. It moves in whole cells, so its vertices never
      // slide over the land.
      const reach = size * 0.36
      const corner = (eye: number, forward: number) => Math.floor((eye + forward * reach - size / 2) / cell) * cell
      gl.uniform1f(uniforms.cell, cell)
      gl.uniform2f(uniforms.origin, corner(camera.eye[0], camera.forward[0]), corner(camera.eye[2], camera.forward[2]))
      gl.uniformMatrix4fv(uniforms.viewProjection, false, camera.matrix)
      gl.uniform3fv(uniforms.eye, camera.eye)
      gl.uniform1f(uniforms.relief, relief)
      gl.uniform4f(uniforms.pointer, pointer.x, pointer.z, pointer.radius, pointer.strength)
      gl.uniform1f(uniforms.lift, pointer.lift)
      gl.uniform3f(uniforms.line, line[0], line[1], line[2])
      gl.uniform3f(uniforms.hot, hot[0], hot[1], hot[2])
      gl.uniform1f(uniforms.alpha, Math.min(line[3] * bold, 1))
      gl.uniform1f(uniforms.pixel, ratio)
      // Lines are gone well before the far edge of the grid.
      gl.uniform3f(uniforms.fog, SIZE * 0.3 * far, SIZE * 0.72 * far, fog)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, VERTICES)
    },
  }
}

export type Renderer = NonNullable<ReturnType<typeof createRenderer>>
