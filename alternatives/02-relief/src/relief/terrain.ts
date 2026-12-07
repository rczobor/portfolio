// The height field, twice: as GLSL for the shaders that draw it, and as TypeScript for the
// code that has to stand on it (the camera's clearance, the labels at the summits, the
// point under the pointer). The two must stay the same function. They can be, because the
// noise is built on an integer hash, which WebGL2 and JavaScript compute bit for bit alike.
//
// World units: x runs east, z runs south, y is up. One unit of height is `LEVELS` contour
// lines.

/** Contour lines per unit of height. Every fifth is an index line. */
export const LEVELS = 8

/** A summit: where it stands, how high it rises above the rolling ground, and how wide. */
export type Peak = { x: number; z: number; height: number; radius: number }

/** One for each employer, in order of time, climbing from the south-west to the north-east. */
export const PEAKS: Peak[] = [
  { x: -7.5, z: 4.5, height: 3.1, radius: 2.5 },
  { x: 0.5, z: -0.5, height: 3.7, radius: 2.7 },
  { x: 8, z: -6.5, height: 4.4, radius: 3 },
]

/**
 * The shape of a summit's profile: 1 is a bell, and less than 1 draws the top to more of
 * a point, with flanks that sweep out to the plain.
 */
const SHARPNESS = 0.72

// The notes on the GLSL are here and not in it, where they would be sent to every visitor.
//
// uPeaks: x, z, height, radius. uPointer: x, z, radius, strength of the bump under the
// pointer. uLift: how high that bump is.
//
// `noise` is value noise with a quintic fade, so that the contour lines have no kinks at
// cell edges. `nearPointer` is how near the pointer a place is, from 1 under it to 0 far
// away. In `height` the summits are measured from a warped position `q`, so their
// contours are not circles.
export const HEIGHT_GLSL = /* glsl */ `
const float SHARPNESS = ${SHARPNESS};
uniform vec4 uPeaks[${PEAKS.length}];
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
  for (int i = 0; i < ${PEAKS.length}; i++) {
    vec2 d = q - uPeaks[i].xy;
    h += uPeaks[i].z * exp(-pow(dot(d, d) / (uPeaks[i].w * uPeaks[i].w), SHARPNESS));
  }
  return h + uLift * nearPointer(p);
}
`

function hash(x: number, y: number) {
  let h = Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca77)
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d)
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39)
  h ^= h >>> 15
  return (h >>> 8) / 16777216
}

function noise(x: number, y: number) {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fade = (f: number) => f * f * f * (f * (f * 6 - 15) + 10)
  const fx = fade(x - ix)
  const fy = fade(y - iy)
  const south = hash(ix, iy) + (hash(ix + 1, iy) - hash(ix, iy)) * fx
  const north = hash(ix, iy + 1) + (hash(ix + 1, iy + 1) - hash(ix, iy + 1)) * fx
  return south + (north - south) * fy
}

function fbm(x: number, y: number) {
  let v = 0
  let w = 0.5
  for (let i = 0; i < 4; i++) {
    v += w * noise(x, y)
    x = x * 2.03 + 17
    y = y * 2.03 + 9
    w *= 0.5
  }
  return v
}

/** The height of the ground at a place, without the bump under the pointer. */
export function height(x: number, z: number) {
  let h = 1.8 * fbm(x * 0.13, z * 0.13)
  const qx = x + 1.7 * (noise(x * 0.31 + 40, z * 0.31 + 40) - 0.5)
  const qz = z + 1.7 * (noise(x * 0.31 + 90, z * 0.31 + 90) - 0.5)
  for (const peak of PEAKS) {
    const dx = qx - peak.x
    const dz = qz - peak.z
    h += peak.height * Math.exp(-(((dx * dx + dz * dz) / (peak.radius * peak.radius)) ** SHARPNESS))
  }
  return h
}

/** The top of a peak: the highest place near where it stands, found by walking uphill. */
export function summit(peak: Peak) {
  let { x, z } = peak
  let top = height(x, z)
  for (let step = 0.5; step > 0.01; step /= 2) {
    for (let moved = true; moved; ) {
      moved = false
      for (const [dx, dz] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
        const h = height(x + dx, z + dz)
        if (h > top) {
          top = h
          x += dx
          z += dz
          moved = true
        }
      }
    }
  }
  return { x, y: top, z }
}
