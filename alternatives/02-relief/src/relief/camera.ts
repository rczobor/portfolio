// The camera: a pose (what it looks at, from which side, how steeply and how far), and
// the matrix and rays that follow from one.

export type Vec3 = [x: number, y: number, z: number]

export type Pose = {
  /** The place in the world the camera looks at. */
  x: number
  y: number
  z: number
  /** Which side it looks from, in radians: 0 from the south, positive from the east. */
  azimuth: number
  /** How steeply it looks down, in radians: 0 level, a quarter turn straight down. */
  pitch: number
  distance: number
  /** Where on the screen that place appears: -1 to 1, from the left and from the bottom. */
  screenX: number
  screenY: number
  /** 1 for the landscape, 0 for the flat map. */
  relief: number
  /** How much the lines fade with distance, and how much stronger they are than the background's. */
  fog: number
  bold: number
}

export function mixPose(from: Pose, to: Pose, t: number): Pose {
  const pose = { ...from }
  for (const key of Object.keys(pose) as (keyof Pose)[]) pose[key] = from[key] + (to[key] - from[key]) * t
  return pose
}

export type Camera = {
  eye: Vec3
  right: Vec3
  up: Vec3
  forward: Vec3
  /** Half the view's width and height at one unit's distance. */
  tanX: number
  tanY: number
  screenX: number
  screenY: number
  /** World to clip space, by columns, as WebGL takes it. */
  matrix: Float32Array
}

const NEAR = 0.1
const FAR = 400

/**
 * The camera for a pose. `tanY` sets the lens, and `floor(x, z)` is the ground it must
 * stay above.
 */
export function cameraFor(pose: Pose, aspect: number, tanY: number, floor: (x: number, z: number) => number): Camera {
  const sinA = Math.sin(pose.azimuth)
  const cosA = Math.cos(pose.azimuth)
  const sinP = Math.sin(pose.pitch)
  const cosP = Math.cos(pose.pitch)
  const forward: Vec3 = [-sinA * cosP, -sinP, -cosA * cosP]
  const right: Vec3 = [cosA, 0, -sinA]
  const up: Vec3 = [-sinA * sinP, cosP, -cosA * sinP]
  const eye: Vec3 = [
    pose.x - forward[0] * pose.distance,
    pose.y - forward[1] * pose.distance,
    pose.z - forward[2] * pose.distance,
  ]
  eye[1] = Math.max(eye[1], floor(eye[0], eye[2]) + 0.6)

  const tanX = tanY * aspect
  // The view matrix has right, up and backward as its rows. The projection then scales x
  // and y by the lens and slides the picture, so that the place looked at lands at
  // (screenX, screenY) and not in the middle.
  const dot = (axis: Vec3) => axis[0] * eye[0] + axis[1] * eye[1] + axis[2] * eye[2]
  const rows = [
    [...right, -dot(right)],
    [...up, -dot(up)],
    [-forward[0], -forward[1], -forward[2], dot(forward)],
  ]
  const depth = [-(FAR + NEAR) / (FAR - NEAR), (-2 * FAR * NEAR) / (FAR - NEAR)]
  const matrix = new Float32Array(16)
  for (let column = 0; column < 4; column++) {
    const [x, y, z] = [rows[0][column], rows[1][column], rows[2][column]]
    matrix[column * 4] = x / tanX - pose.screenX * z
    matrix[column * 4 + 1] = y / tanY - pose.screenY * z
    matrix[column * 4 + 2] = depth[0] * z + (column === 3 ? depth[1] : 0)
    matrix[column * 4 + 3] = -z
  }
  return { eye, right, up, forward, tanX, tanY, screenX: pose.screenX, screenY: pose.screenY, matrix }
}

/** Where a place in the world appears: x and y from -1 to 1, or null if it is behind the camera. */
export function project(camera: Camera, x: number, y: number, z: number) {
  const m = camera.matrix
  const w = m[3] * x + m[7] * y + m[11] * z + m[15]
  if (w <= NEAR) return null
  return {
    x: (m[0] * x + m[4] * y + m[8] * z + m[12]) / w,
    y: (m[1] * x + m[5] * y + m[9] * z + m[13]) / w,
    distance: w,
  }
}

/** The direction of the ray through a point of the screen, x and y from -1 to 1. Not of unit length. */
export function rayThrough(camera: Camera, x: number, y: number): Vec3 {
  const { right, up, forward } = camera
  const a = (x - camera.screenX) * camera.tanX
  const b = (y - camera.screenY) * camera.tanY
  return [forward[0] + a * right[0] + b * up[0], forward[1] + a * right[1] + b * up[1], forward[2] + a * right[2] + b * up[2]]
}
