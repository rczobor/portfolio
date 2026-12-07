// The model's shaders. One uniform, `uNight`, takes every surface from the pale daylight
// model (0) to the lit city at night (1), so changing theme is a dissolve, not a reload.

/**
 * How much of a point is lost to distance: the model fades out away from the avenue, like
 * the edge of an architect's base board, and a little with distance from the camera.
 */
const veil = /* glsl */ `
  uniform vec4 uAxis;
  uniform float uFogRange;

  float fromAvenue(vec2 p) {
    vec2 along = uAxis.zw - uAxis.xy;
    float t = clamp(dot(p - uAxis.xy, along) / dot(along, along), -0.3, 1.3);
    return length(p - (uAxis.xy + along * t));
  }

  float veil(vec3 world) {
    float edge = smoothstep(900.0, 2100.0, fromAvenue(world.xz));
    float haze = 1.0 - exp(-pow(distance(world, cameraPosition) / uFogRange, 2.0));
    return 1.0 - (1.0 - edge) * (1.0 - haze);
  }
`

/** Ground, water, parks, roads and rails: flat colour by kind. */
export const flat = {
  vertexShader: /* glsl */ `
    attribute float kind;
    uniform vec3 uDay[12];
    uniform vec3 uDusk[12];
    uniform float uNight;
    varying vec3 vColor;
    varying vec3 vWorld;
    void main() {
      int k = int(kind + 0.5);
      vColor = mix(uDay[k], uDusk[k], uNight);
      vWorld = position;
      gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uFog;
    varying vec3 vColor;
    varying vec3 vWorld;
    ${veil}
    void main() {
      gl_FragColor = vec4(mix(vColor, uFog, veil(vWorld)), 1.0);
    }
  `,
}

const buildingVertex = (shadow: boolean) => /* glsl */ `
  attribute vec3 info;
  ${shadow ? 'uniform vec2 uSlant;' : ''}
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying vec3 vInfo;
  varying float vVeil;
  varying float vAvenue;
  ${veil}
  void main() {
    vec3 p = position;
    ${shadow ? 'p.xz += uSlant * p.y; p.y = 0.0;' : ''}
    vNormal = normal;
    vWorld = p;
    vInfo = info;
    vVeil = veil(p);
    vAvenue = fromAvenue(p.xz);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`

/**
 * By day: white massing shaded by one sun, the marked buildings in red.
 * By night: dark walls with a grid of windows, some of them lit, and warm light from the
 * avenue's lamps on the lower floors that face it.
 */
export const building = {
  vertexShader: buildingVertex(false),
  fragmentShader: /* glsl */ `
    uniform float uNight;
    uniform vec3 uFog;
    uniform vec3 uSun;
    uniform vec3 uActive;
    uniform vec3 uWallLit;
    uniform vec3 uWallShade;
    uniform vec3 uRoofDay;
    uniform vec3 uAccentDay;
    uniform vec3 uWallNight;
    uniform vec3 uRoofNight;
    uniform vec3 uLamp;
    uniform vec3 uWindowWarm;
    uniform vec3 uWindowPale;
    uniform vec3 uAccentNight;
    varying vec3 vNormal;
    varying vec3 vWorld;
    varying vec3 vInfo;
    varying float vVeil;
    varying float vAvenue;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }

    /** Whether this spot is a lit pane, and the cell's own random number. */
    vec2 windows(vec2 grid, float seed, float share) {
      vec2 f = fract(grid);
      float chance = hash(floor(grid) + seed * 91.7);
      float pane = step(0.2, f.x) * step(f.x, 0.8) * step(0.28, f.y) * step(f.y, 0.78);
      return vec2(pane * step(1.0 - share, chance), chance);
    }

    void main() {
      float roof = step(0.5, vNormal.y);
      float sun = clamp(dot(normalize(vNormal), uSun), 0.0, 1.0);
      float marked = step(0.5, vInfo.z);
      float picked = vInfo.z < 0.5 ? 0.0 : vInfo.z < 1.5 ? uActive.x : vInfo.z < 2.5 ? uActive.y : uActive.z;

      vec3 day = mix(mix(uWallShade, uWallLit, sun), uRoofDay, roof);
      // Walls darken a little towards the ground, where less sky reaches them.
      day *= mix(mix(0.88, 1.0, smoothstep(0.0, 14.0, vWorld.y)), 1.0, roof);
      vec3 red = uAccentDay * mix(mix(0.72, 1.0, sun), 1.05, roof);
      day = mix(day, red, marked * mix(0.25, 1.0, picked));

      vec3 night = mix(uWallNight * (0.72 + 0.5 * smoothstep(0.0, 45.0, vWorld.y)), uRoofNight, roof);
      float spill = (1.0 - smoothstep(16.0, 160.0, vAvenue)) * (1.0 - smoothstep(1.0, 28.0, vWorld.y));
      night += uLamp * spill * mix(0.17, 0.04, roof);

      // Windows: a grid along each wall, one cell per bay and per storey. From far away the
      // cells double in size, twice over, so a distant wall still sparkles instead of greying.
      vec2 grid = vec2(vInfo.x / 3.6, vWorld.y / 3.3);
      float share = mix(0.2, 0.92, marked * mix(0.3, 1.0, picked));
      float level = clamp(log2(max(fwidth(grid.x), fwidth(grid.y)) * 3.0), 0.0, 3.0);
      float coarse = exp2(floor(level));
      vec2 near = windows(grid / coarse, vInfo.y, share);
      vec2 far = windows(grid / (coarse * 2.0), vInfo.y, share);
      vec2 lights = mix(near, far, fract(level));
      float glow = mix(lights.x, share * 0.45, smoothstep(2.4, 3.0, level)) * (1.0 + 0.3 * level) * (1.0 - roof);
      float chance = lights.y;
      vec3 window = mix(uWindowWarm, uWindowPale, step(0.62, fract(chance * 13.7)));
      night += window * glow * mix(0.8, 1.2, marked * picked);
      night += uAccentNight * marked * mix(0.05, 0.3, picked) * mix(1.0, 0.55, roof);

      vec3 color = mix(day, night, uNight);
      gl_FragColor = vec4(mix(color, uFog, vVeil), 1.0);
    }
  `,
}

/**
 * The same buildings laid flat along the sun's direction: their shadows. They are blended
 * with "keep the darker", so shadows that overlap do not add up, and at night they vanish.
 */
export const shadow = {
  vertexShader: buildingVertex(true),
  fragmentShader: /* glsl */ `
    uniform float uNight;
    uniform vec3 uShadow;
    varying float vVeil;
    void main() {
      gl_FragColor = vec4(mix(uShadow, vec3(1.0), max(uNight, vVeil)), 1.0);
    }
  `,
}

/**
 * The route. Behind the car it is solid (and glows at night, hottest at the car); ahead of
 * the car it is a faint dashed line, or in the opening shot (`uPreview`) the whole way drawn in. Far from the camera it widens so it never thins out.
 */
export const route = {
  vertexShader: /* glsl */ `
    attribute vec2 across;
    attribute float side;
    attribute float along;
    uniform float uHalfWidth;
    varying float vSide;
    varying float vAlong;
    varying float vClear;
    ${veil}
    void main() {
      vec3 p = position;
      float reach = uHalfWidth * clamp(distance(p, cameraPosition) / 560.0, 1.0, 5.0);
      p.xz += across * side * reach;
      vSide = side;
      vAlong = along;
      vClear = 1.0 - veil(p);
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uNight;
    uniform float uHead;
    uniform float uPreview;
    uniform vec3 uRouteDay;
    uniform vec3 uRouteNight;
    uniform vec3 uHot;
    varying float vSide;
    varying float vAlong;
    varying float vClear;
    void main() {
      float s = abs(vSide);
      float driven = 1.0 - smoothstep(uHead - 1.0, uHead + 1.0, vAlong);
      float core = 1.0 - smoothstep(0.12, 0.18, s);
      float halo = exp(-s * s * 6.5);
      float head = driven * exp(-(uHead - vAlong) / 110.0);
      // The road ahead: faint dashes during the drive, the whole route as a line in the opening shot.
      float ahead = 1.0 - driven;
      float dashes = step(0.5, fract(vAlong / 18.0)) * (1.0 - smoothstep(0.045, 0.085, s));
      float inkAhead = ahead * mix(dashes * 0.7, core, uPreview);
      float lightAhead = ahead * mix(dashes * 0.45, (core + halo * 0.4) * 0.85, uPreview);

      float inkDay = max(core * driven, inkAhead);
      vec3 light = uRouteNight * ((core + halo * 0.5) * driven + lightAhead) + uHot * head * (core * 0.9 + halo * 0.5);
      // Colour is premultiplied: by day the line covers what is under it, at night it adds light.
      vec3 rgb = mix(uRouteDay * inkDay, light, uNight) * vClear;
      float cover = mix(inkDay, core * 0.5 * max(driven, ahead * uPreview), uNight) * vClear;
      gl_FragColor = vec4(rgb, cover);
    }
  `,
}

/** Street lamps: soft discs of light, sized in metres. Only at night. */
export const lamp = {
  vertexShader: /* glsl */ `
    attribute float size;
    uniform float uPixelsPerMetre;
    uniform float uNight;
    varying float vLight;
    ${veil}
    void main() {
      gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
      gl_PointSize = min(size * uPixelsPerMetre / gl_Position.w, 160.0);
      vLight = (1.0 - veil(position)) * uNight;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uLamp;
    varying float vLight;
    void main() {
      float r = length(gl_PointCoord - 0.5) * 2.0;
      float glow = exp(-r * r * 6.0) * 0.42 + (1.0 - smoothstep(0.0, 0.14, r)) * 0.8;
      gl_FragColor = vec4(uLamp * glow * vLight * (1.0 - smoothstep(0.8, 1.0, r)), 1.0);
    }
  `,
}

/** The marker over each stop: a pin by day, a shaft of light at night. */
export const beam = {
  vertexShader: /* glsl */ `
    attribute vec2 corner;
    attribute float stop;
    uniform vec3 uActive;
    uniform vec3 uCameraRight;
    uniform float uNight;
    uniform float uBeamHeight;
    varying vec2 vCorner;
    varying float vStrength;
    void main() {
      float picked = stop < 0.5 ? uActive.x : stop < 1.5 ? uActive.y : uActive.z;
      vec3 p = position;
      float reach = mix(0.8, 7.0, uNight) * max(1.0, distance(p, cameraPosition) / mix(1100.0, 560.0, uNight));
      p += uCameraRight * corner.x * reach;
      p.y += corner.y * uBeamHeight * mix(0.55, 1.0, picked);
      vCorner = corner;
      vStrength = mix(0.3, 1.0, picked);
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uNight;
    uniform vec3 uAccentDay;
    uniform vec3 uAccentNight;
    uniform vec3 uHot;
    varying vec2 vCorner;
    varying float vStrength;
    void main() {
      float across = abs(vCorner.x);
      float shaft = exp(-across * across * 9.0) * pow(1.0 - vCorner.y, 1.4);
      vec3 light = mix(uAccentNight, uHot, exp(-across * across * 60.0) * 0.7) * shaft * vStrength;
      float pin = vStrength;
      gl_FragColor = vec4(mix(uAccentDay * pin, light, uNight), mix(pin, 0.0, uNight));
    }
  `,
}
