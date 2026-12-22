import * as THREE from 'three';

// Black ink on white bodywork, hatching for shade, and one red for whatever is being shown.

/* ---------- Grain, baked once into a small repeating texture ---------- */
function grainTexture(size = 256) {
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const layer = (cells) => {
    const grid = Float32Array.from({ length: cells * cells }, random);
    const at = (x, y) => grid[(y % cells) * cells + (x % cells)];
    const smooth = (t) => t * t * (3 - 2 * t);
    return (px, py) => {
      const [x, y] = [(px / size) * cells, (py / size) * cells];
      const [ix, iy] = [Math.floor(x), Math.floor(y)];
      const [fx, fy] = [smooth(x - ix), smooth(y - iy)];
      const a = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * fx;
      const b = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * fx;
      return a + (b - a) * fy;
    };
  };
  const [fine, fine2, mid, mid2, low, low2, low3] = [128, 64, 32, 16, 4, 8, 16].map(layer);
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      data[i] = 255 * (fine(x, y) * 0.65 + fine2(x, y) * 0.35);
      data[i + 1] = 255 * (mid(x, y) * 0.6 + mid2(x, y) * 0.4);
      data[i + 2] = 255 * (low(x, y) * 0.55 + low2(x, y) * 0.3 + low3(x, y) * 0.15);
      data[i + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export const shared = {
  uGrain: { value: grainTexture() },
  uPx: { value: 1 }, // device pixels per CSS pixel
  uView: { value: new THREE.Vector2(1, 1) }, // screen size in CSS pixels
  uUnit: { value: 100 }, // CSS pixels per metre
  uDark: { value: 0 }, // lights out: the page turns black and the ink turns white
  uBoil: { value: 0 }, // changes a few times a second, so the lines feel alive
};

/* ---------- Tints ---------- */
export const tint = (color, kind = 0) => ({ color: new THREE.Color(color), kind });
export const WHITE = tint('#fffefb', 1); // bodywork: turns red while its part is shown
export const CARBON = tint('#201f22', 1); // the same, but black once it is on the car
export const METAL = tint('#cfcfcc');
export const GREY = tint('#8b8a8b');
export const BLACK = tint('#1c1b1e');
export const RUBBER = tint('#29282b');
export const VOID = tint('#0b0b0c');
export const LAMP = tint('#fff6d8', 2); // these two shine when the lights are on
export const TAILLAMP = tint('#e5261c', 2);
export const RED = tint('#e0201b', 3); // red whatever happens

const common = /* glsl */ `
uniform sampler2D uGrain;
uniform float uPx, uUnit, uDark, uHot, uGhost;
uniform vec2 uView;
const vec3 HOT = vec3(0.745, 0.014, 0.011);`;

export function createLook() {
  const own = {
    uDraw: { value: 1 }, // how much of the lines is there
    uHot: { value: 0 }, // 1 while this part is being shown
    uGhost: { value: 0 }, // x-ray: the fill dissolves and thin lines stay
    uLights: { value: 0 },
    uInk: { value: 0 }, // 1 draws the lines in red
    uDash: { value: 0 },
    uPen: { value: 1 }, // line weight
  };
  const uniforms = { ...shared, ...own };

  const fill = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  fill.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute float kind;
varying float vKind;
varying vec3 vOwn, vFace;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vKind = kind;
vOwn = position;
vFace = normal;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying float vKind;
varying vec3 vOwn, vFace;
uniform float uLights;
${common}
// Strokes that stay on the object and keep their spacing on screen.
float strokes(vec2 uv, vec2 dir, float gap, float weight) {
  float v = dot(uv, vec2(-dir.y, dir.x)) / gap;
  float u = dot(uv, dir) / gap;
  v += (textureLod(uGrain, uv / gap / 90.0, 0.0).b - 0.5) * 0.4;
  float each = textureLod(uGrain, vec2(u / 160.0, floor(v) * 0.137), 0.0).g;
  float d = abs(fract(v) - 0.5) * 2.0;
  return smoothstep(weight, weight - 0.3, d + (each - 0.5) * 0.7);
}
float hatch(vec2 uv, vec2 dir, float weight) {
  float level = log2(7.0 / uUnit);
  float base = exp2(floor(level));
  float k = smoothstep(0.25, 0.75, fract(level));
  float lines = 0.0;
  if (k < 1.0) lines += strokes(uv, dir, base, weight) * (1.0 - k);
  if (k > 0.0) lines += strokes(uv, dir, base * 2.0, weight) * k;
  return lines;
}`)
      .replace('#include <color_fragment>', '')
      .replace('#include <opaque_fragment>', /* glsl */ `
vec2 css = gl_FragCoord.xy / uPx;
if (uGhost > 0.0 && texture2D(uGrain, css / 260.0).r * 0.7 + 0.15 < uGhost) discard;
float paint = step(0.5, vKind) * step(vKind, 1.5);
float lamp = step(1.5, vKind) * step(vKind, 2.5);
float always = step(2.5, vKind);
vec3 own = mix(vColor.rgb, HOT, paint * uHot);
float light = clamp(dot(outgoingLight, vec3(0.33)), 0.0, 1.2);
vec3 af = abs(vFace);
vec2 uv = af.z > 0.6 ? vOwn.xy : (af.y > 0.6 ? vOwn.xz : vOwn.zy);
vec2 dir = af.y > 0.6 ? vec2(0.12, 0.993) : vec2(0.5, 0.866);
float bright = dot(own, vec3(0.3, 0.6, 0.1));
float shade = (1.0 - smoothstep(0.28, 0.62, light)) * smoothstep(0.02, 0.12, bright);
vec3 day = own;
if (shade > 0.01) day = mix(day, vec3(0.006), hatch(uv, dir, shade * 0.95) * 0.92);
// One hard streak of light across everything black and glossy.
vec3 night = mix(own * 0.012 + vec3(0.0035), HOT, paint * uHot);
night += vec3(0.05) * paint * (1.0 - uHot) * smoothstep(0.55, 0.95, light);
vec3 col = mix(day, night, uDark);
col = mix(col, mix(own * 0.94, own * 1.1, uLights), lamp * max(uLights, 1.0 - uDark));
col = mix(col, HOT, always);
gl_FragColor = vec4(col, 1.0);`);
  };
  fill.customProgramCacheKey = () => 'ink-fill';

  const line = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
attribute vec3 iA, iB, iN1, iN2;
attribute float iSweep;
attribute vec3 iInfo; // seed, order, kind (0 outline, 1 edge, 2 free line)
uniform vec2 uView;
uniform float uBoil, uUnit, uGhost, uPen;
varying float vT, vSide, vSeed, vOrder, vLength, vSweep, vBold;
varying vec3 vAt;
float wave(float x) { return sin(x) * 0.6 + sin(x * 2.3 + 1.3) * 0.4; }
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vec3 a = (modelMatrix * vec4(iA, 1.0)).xyz;
  vec3 b = (modelMatrix * vec4(iB, 1.0)).xyz;
  if (iInfo.z < 1.5) {
    vec3 look = cameraPosition - (a + b) * 0.5;
    float f1 = dot(mat3(modelMatrix) * iN1, look);
    float f2 = dot(mat3(modelMatrix) * iN2, look);
    if (iInfo.z < 0.5 ? (f1 > 0.0) == (f2 > 0.0) : max(f1, f2) <= 0.0) return;
  }
  vec4 ca = projectionMatrix * viewMatrix * vec4(a, 1.0);
  vec4 cb = projectionMatrix * viewMatrix * vec4(b, 1.0);
  if (ca.w < 0.1 || cb.w < 0.1) return;
  vec2 along = (cb.xy / cb.w - ca.xy / ca.w) * uView * 0.5;
  float len = length(along);
  if (len < 0.05) return;
  along /= len;
  // Outlines are the heaviest. Close up, the pen gets heavier too.
  vBold = (iInfo.z < 0.5 ? 1.75 : iInfo.z < 1.5 ? 1.15 : 0.95) * clamp(pow(uUnit / 190.0, 0.4), 0.62, 1.9) * mix(1.0, 0.5, uGhost) * uPen;
  float isLong = smoothstep(30.0, 90.0, len);
  float past = 0.6 * vBold / len;
  float t = mix(-past, 1.0 + past, position.x);
  vec3 p = mix(a, b, t);
  vAt = p;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  mv.xyz += normalize(-mv.xyz) * 0.018;
  gl_Position = projectionMatrix * mv;
  float drift = wave(t * len * 0.012 + iInfo.x * 60.0 + uBoil * 1.7) * 0.7 * isLong;
  vec2 offset = vec2(-along.y, along.x) * (drift + position.y * (vBold + 0.8));
  gl_Position.xy += offset / uView * 2.0 * gl_Position.w;
  vSweep = iSweep;
  vT = t; vSide = position.y * (vBold + 0.8); vSeed = iInfo.x; vOrder = iInfo.y; vLength = len;
}`,
    fragmentShader: /* glsl */ `
${common}
uniform float uDraw, uInk, uDash;
varying float vT, vSide, vSeed, vOrder, vLength, vSweep, vBold;
varying vec3 vAt;
void main() {
  if (uDash > 0.0 && fract((vAt.x + vAt.y) * 7.0) > 0.58) discard;
  float there = step(0.001, uDraw) * step(vSweep < 0.0 ? vT : vSweep, (uDraw * 1.22 - vOrder) / 0.2);
  float press = texture2D(uGrain, vec2(vT * vLength / 380.0 + vSeed, vSeed * 3.0)).g;
  float width = vBold * (0.72 + press * 0.55);
  float alpha = (1.0 - smoothstep(width - 0.45, width + 0.45, abs(vSide))) * there * mix(1.0, 0.45, uGhost * (1.0 - uHot));
  if (alpha < 0.01) discard;
  vec3 ink = mix(vec3(0.005), vec3(0.86, 0.85, 0.82), uDark);
  gl_FragColor = vec4(mix(ink, HOT, uInk), alpha);
  #include <colorspace_fragment>
}`,
  });
  return { ...own, fill, line };
}

// Lettering on a part. `mask` is a texture with the logo in its alpha.
export function createDecal(mask, onBlack = false) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, uMask: { value: mask }, uOnBlack: { value: onBlack ? 1 : 0 } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv;
void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  mv.xyz += normalize(-mv.xyz) * 0.012;
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: `uniform sampler2D uMask;
uniform float uOnBlack, uDark;
varying vec2 vUv;
void main() {
  float a = texture2D(uMask, vUv).a;
  if (a < 0.02) discard;
  gl_FragColor = vec4(mix(vec3(0.005), vec3(0.93, 0.92, 0.89), max(uOnBlack, uDark)), a);
  #include <colorspace_fragment>
}`,
  });
}

/* ---------- Lines from geometry ---------- */
const SHORT = 0.22;
export function edgesOf(geometry, round, order, out) {
  // Curves are many short lines. Drawing them by angle makes a circle go round instead of appearing as dots.
  geometry.computeBoundingBox();
  const middle = geometry.boundingBox.getCenter(new THREE.Vector3());
  const size = geometry.boundingBox.getSize(new THREE.Vector3());
  const flat = size.y < Math.min(size.x, size.z);
  const { array } = geometry.attributes.position;
  const found = new Map();
  const key = (v) => `${Math.round(v.x * 2000)},${Math.round(v.y * 2000)},${Math.round(v.z * 2000)}`;
  for (let i = 0; i < array.length; i += 9) {
    const p = [0, 3, 6].map((o) => new THREE.Vector3().fromArray(array, i + o));
    const normal = new THREE.Vector3().crossVectors(p[1].clone().sub(p[0]), p[2].clone().sub(p[0]));
    if (normal.lengthSq() < 1e-14) continue;
    normal.normalize();
    const names = p.map(key);
    for (let e = 0; e < 3; e++) {
      const [a, b] = [e, (e + 1) % 3];
      if (names[a] === names[b]) continue;
      const id = names[a] < names[b] ? `${names[a]}|${names[b]}` : `${names[b]}|${names[a]}`;
      const known = found.get(id);
      if (known) known.n2 = normal;
      else found.set(id, { a: p[a], b: p[b], n1: normal, n2: normal });
    }
  }
  for (const edge of found.values()) {
    const bend = edge.n1.dot(edge.n2);
    if (bend > (round ? 0.99985 : 0.9995) && edge.n1 !== edge.n2) continue;
    const p = edge.a.clone().add(edge.b).multiplyScalar(0.5).sub(middle);
    const sweep = edge.a.distanceTo(edge.b) < SHORT ? Math.atan2(flat ? p.z : p.y, p.x) / (Math.PI * 2) + 0.5 : -1;
    out.push({ ...edge, order, sweep, kind: !round && (bend < 0.74 || edge.n1 === edge.n2) ? 1 : 0 });
  }
}

const strip = (segments) => {
  const position = [];
  const index = [];
  for (let i = 0; i <= segments; i++) position.push(i / segments, -1, 0, i / segments, 1, 0);
  for (let i = 0; i < segments; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  return { position: new THREE.Float32BufferAttribute(position, 3), index };
};

export function drawLines(edges, look) {
  const none = new THREE.Vector3(0, 0, 1);
  const long = [];
  const short = [];
  let seed = 11;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (const edge of edges) {
    const length = edge.a.distanceTo(edge.b);
    const row = [edge, random()];
    if (length < SHORT) short.push(row);
    else long.push(row);
  }
  return [[long, 10], [short, 1]].filter(([rows]) => rows.length).map(([rows, segments]) => {
    const geometry = new THREE.InstancedBufferGeometry();
    const { position, index } = strip(segments);
    geometry.setAttribute('position', position);
    geometry.setIndex(index);
    geometry.instanceCount = rows.length;
    const attribute = (name, size, value) => geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(rows.flatMap(value)), size));
    attribute('iA', 3, ([e]) => e.a.toArray());
    attribute('iB', 3, ([e]) => e.b.toArray());
    attribute('iN1', 3, ([e]) => (e.n1 || none).toArray());
    attribute('iN2', 3, ([e]) => (e.n2 || none).toArray());
    attribute('iSweep', 1, ([e]) => [e.sweep ?? -1]);
    attribute('iInfo', 3, ([e, s]) => [s, e.order, e.kind]);
    const mesh = new THREE.Mesh(geometry, look.line);
    mesh.frustumCulled = false;
    return mesh;
  });
}
