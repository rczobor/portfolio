import { HEIGHT_GLSL, LEVELS } from './terrain.ts'

// The landscape is one draw call: a square grid of the ground around the camera, lifted
// to the height field in the vertex shader, on which the fragment shader draws nothing
// but contour lines. Between the lines it writes full transparency, and still writes
// depth, so a near slope hides the lines behind it without any colour of its own. That
// is why blending is off: the canvas is see-through wherever no line is.

// The notes on the shaders are out here and not in them, where they would be sent to
// every visitor.

/** Cells along one side of the grid. */
export const GRID = 320

// uRelief: 1 is a landscape, 0 the same lines, flat, as a map.
const HEAD = `#version 300 es
precision highp float;
precision highp int;
uniform float uRelief;
${HEIGHT_GLSL}`

// There are no vertex buffers. One triangle strip snakes over the grid, a row of cells at
// a time, and each vertex works out its place from its index. Two extra vertices in each
// row repeat the row's first and last, which stitches the rows with empty triangles.
//
// uOrigin: the grid's corner in the world, snapped to whole cells. uCell: the width of a
// cell. vGround: x and z in the world.
export const VERTEX = /* glsl */ `${HEAD}
uniform mat4 uViewProjection;
uniform vec2 uOrigin;
uniform float uCell;
out vec2 vGround;

const int GRID = ${GRID};
const int ROW = 2 * GRID + 4;

void main() {
  int k = clamp(gl_VertexID % ROW - 1, 0, 2 * GRID + 1);
  vGround = uOrigin + uCell * vec2(k >> 1, gl_VertexID / ROW + (k & 1));
  float y = uRelief > 0.0 ? uRelief * height(vGround) : 0.0;
  gl_Position = uViewProjection * vec4(vGround.x, y, vGround.y, 1.0);
}
`

/** How many vertices the strip has. */
export const VERTICES = GRID * (2 * GRID + 4)

// uLine: the colour of the lines. uHot: the colour they warm to near the pointer. uAlpha:
// their opacity. uPixel: device pixels in a CSS pixel. uFog: the distances where lines
// start to fade and are gone, and how much of that applies.
//
// `isoline` is how much of this pixel the nearest isoline of v covers, for lines of the
// given half width in pixels. Where lines crowd closer than pixels, as on a far or edge-on
// slope, it returns what they average to instead of shimmering.
//
// Every fifth line is an index line: heavier, and it lasts further into the distance.
export const FRAGMENT = /* glsl */ `${HEAD}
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
  float v = h * ${LEVELS.toFixed(1)};
  float line = max(0.6 * isoline(v, 0.5 * uPixel), isoline(v / 5.0, 0.9 * uPixel));

  float away = distance(uEye, vec3(vGround.x, uRelief * h, vGround.y));
  float fog = mix(1.0, 1.0 - smoothstep(uFog.x, uFog.y, away), uFog.z);
  float near = nearPointer(vGround);

  float alpha = min(line * uAlpha * fog * (1.0 + 0.9 * near), 1.0);
  colour = vec4(mix(uLine, uHot, 0.85 * near) * alpha, alpha);
}
`
