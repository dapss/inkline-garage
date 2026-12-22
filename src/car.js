import * as THREE from 'three';
import { Kit, clamp01, decal, mix, ramp, track, vec } from './kit.js';
import { BLACK, CARBON, createLook, GREY, LAMP, METAL, RED, RUBBER, TAILLAMP, VOID, WHITE } from './ink.js';

// The coupe, in metres. The nose points to -x, the ground is y = 0, and +z is the near side.
// It is modelled the way it ends up: low. The stock car is the same body, sitting DROP higher.
export const PARTS = ['bumper', 'turbo', 'hood', 'fenders', 'skirts', 'wheels', 'coilovers', 'diffuser', 'wing', 'exhaust'];
export const DROP = 0.06;
// Where a model can be swapped for another: the old part is gone and the new one is not in sight yet.
export const REST = { bumper: 0.42, turbo: 0.42, hood: 0.42, fenders: 0, skirts: 0, wheels: 0.5, coilovers: 0.3, diffuser: 0, wing: 0, exhaust: 0.42 };
export const FRONT = { x: -1.36, w: 0.25 };
export const REAR = { x: 1.25, w: 0.29 };
const R = 0.31; // tyres
const ARCH = 0.345;
const [NOSE, TAIL] = [-2.13, 2.08];
const [NOSE_SEAM, TAIL_SEAM] = [-1.712, 2.03]; // where the body is cut away behind the bumpers
const [NOSE_LOW, TAIL_LOW] = [0.56, 0.6]; // and how high they reach

/* ---------- Body ---------- */
// The middle of the car, its shoulders, and half its width: narrow at the doors, full over the wheels.
const deck = track([-2.13, 0.706], [-2.06, 0.732], [-1.96, 0.762], [-1.76, 0.811], [-1.52, 0.852], [-1.245, 0.885], [-0.9, 0.903], [0, 0.905], [1.2, 0.917], [1.66, 0.935], [2.0, 0.92], [2.08, 0.903]);
const edge = track([-2.13, 0.696], [-1.96, 0.743], [-1.76, 0.782], [-1.52, 0.815], [-1.245, 0.85], [-0.9, 0.872], [0, 0.886], [1.2, 0.902], [1.66, 0.915], [2.0, 0.9], [2.08, 0.884]);
const half = track([-2.13, 0.772], [-2.02, 0.802], [-1.86, 0.828], [-1.65, 0.848], [-1.36, 0.862], [-0.95, 0.836], [-0.5, 0.826], [0.4, 0.832], [0.9, 0.856], [1.25, 0.876], [1.6, 0.862], [1.9, 0.825], [2.08, 0.785]);
export const HOOD = { from: -2.075, to: -0.86, columns: 7 }; // the opening over the engine; columns are counted from the middle
function hem(x) {
  let y = x < NOSE_SEAM ? NOSE_LOW : x > TAIL_SEAM ? TAIL_LOW : x > REAR.x ? 0.285 : 0.17;
  for (const wheel of [FRONT, REAR]) {
    const reach = ARCH ** 2 - (x - wheel.x) ** 2;
    if (reach > 0) y = Math.max(y, R + Math.sqrt(reach));
  }
  return y;
}
// How far the ends curve back at the sides. The face is nearly flat and turns late, the tail is one soft arc.
const bow = (x, z) => clamp01((-1.72 - x) / 0.41) ** 1.4 * (0.1 * z * z + 0.4 * z ** 6) - 0.16 * clamp01((x - 1.7) / 0.38) ** 1.4 * z * z;

const cached = (make) => {
  const known = new Map();
  return (x) => {
    const key = Math.round(x * 1e5);
    if (!known.has(key)) {
      const ring = make(x);
      const top = ring.pop();
      known.set(key, new THREE.CatmullRomCurve3([...ring.map(([z, y]) => vec(0, y, -z)), vec(0, top[1], 0), ...ring.reverse().map(([z, y]) => vec(0, y, z))], false, 'centripetal'));
    }
    return known.get(key);
  };
};
const SKIRT = 0.17;
const bodySection = cached((x) => {
  const [w, e, top] = [half(x), edge(x), deck(x)];
  const h = e - SKIRT;
  const crisp = ramp(-x, 1.55, 2.08);
  // A barrel side that rolls over into the top. Only the nose has something like an edge.
  return [[w * 0.965, SKIRT], [w * 0.995, SKIRT + h * 0.36], [w, SKIRT + h * 0.62], [w * mix(0.978, 0.99, crisp), e - mix(0.085, 0.05, crisp)], [w * mix(0.905, 0.95, crisp), e - mix(0.024, 0.01, crisp)], [w * 0.74, mix(e, top, 0.3)], [w * 0.38, mix(e, top, 0.82)], [0, top]];
});
// The arches and the bumpers are cut out of that shape, so they never bend it.
const FIXED = 4 / 7;
const cuts = new Map();
function cut(x) {
  const key = Math.round(x * 1e5);
  if (!cuts.has(key)) {
    const [curve, low] = [bodySection(x), hem(x)];
    cuts.set(key, search((s) => curve.getPoint((s + 1) / 2).y > low, FIXED + 0.004, 1));
  }
  return cuts.get(key);
}
// s runs over the car: 1 is the hem on the near side, 0 the middle, -1 the far side.
export function body(x, s) {
  const far = Math.abs(s);
  const at = far <= FIXED ? far : mix(FIXED, cut(x), (far - FIXED) / (1 - FIXED));
  const p = bodySection(x).getPoint(clamp01((Math.sign(s) * at + 1) / 2));
  p.x = x + bow(x, p.z);
  return p;
}
const search = (inside, a, b) => {
  for (let i = 0; i < 18; i++) {
    const m = (a + b) / 2;
    if (inside(m)) a = m;
    else b = m;
  }
  return a;
};
const atHeight = (x, y) => search((s) => body(x, s).y > y, 0.36, 1);
const atSide = (x, z) => search((s) => body(x, s).z < z, 0, 0.5);
const onSide = (points) => points.map(([x, y]) => [x, atHeight(x, y)]);
const onTop = (points) => points.map(([x, z]) => [x, Math.sign(z) * atSide(x, Math.abs(z))]);
// The front and the back lean: the foot sticks out further than the top.
const lean = (x, y) => {
  const [low, out] = x < 0 ? [NOSE_LOW, -0.06] : [TAIL_LOW, 0.065];
  return out * (1 - 0.85 * clamp01((y - low) / (deck(x) - low)));
};
const noseAt = (y, z) => vec(NOSE + bow(NOSE, z) + lean(NOSE, y), y, z);
const tailAt = (y, z) => vec(TAIL + bow(TAIL, z) + lean(TAIL, y), y, z);

/* ---------- Cabin ---------- */
// One arc from the bonnet to the boot.
const [GLASS, BOOT] = [-0.82, 1.56];
const roof = track([-0.82, 0.86], [-0.5, 1.055], [-0.19, 1.238], [0, 1.277], [0.39, 1.292], [0.8, 1.275], [1.1, 1.178], [1.42, 1.0], [1.56, 0.91]);
const girth = track([-0.82, 0.7], [-0.2, 0.735], [0.5, 0.74], [1.0, 0.718], [1.56, 0.65]);
const cabinSection = cached((x) => {
  const [w, top, low] = [girth(x), roof(x), 0.84];
  return [[w, low], [w * 0.915, mix(low, top, 0.5)], [w * 0.8, top - 0.075], [w * 0.69, top - 0.036], [w * 0.38, top - 0.012], [0, top]];
});
function cabin(x, s) {
  const p = cabinSection(x).getPoint(clamp01((s + 1) / 2));
  p.x = x + 0.24 * clamp01((0.05 - x) / 0.7) * p.z * p.z - 0.16 * clamp01((x - 0.8) / 0.6) * p.z * p.z;
  return p;
}
const cabinHeight = (x, y) => search((s) => cabin(x, s).y > y, 0.3, 1);
const onCabin = (points) => points.map(([x, y]) => [x, cabinHeight(x, y)]);

/* ---------- Bumpers: a profile swept around the corner of the car ---------- */
const around = (points) => {
  const curve = new THREE.CatmullRomCurve3([...points.map(([x, z]) => vec(x, 0, -z)), ...points.slice(0, -1).reverse().map(([x, z]) => vec(x, 0, z))], false, 'centripetal');
  const way = Math.sign(points.at(-1)[0]);
  return (u) => {
    const t = clamp01((u + 1) / 2);
    const tangent = curve.getTangent(t);
    const out = vec(tangent.z, 0, -tangent.x);
    const p = curve.getPoint(t);
    if (out.x * way + out.z * Math.sign(p.z) < 0) out.negate();
    return { p, out };
  };
};
const noseLine = around([[NOSE_SEAM + 0.004, 0.85], [-1.9, 0.836], [-2.085, 0.79], [-2.185, 0.61], [-2.215, 0.3], [-2.225, 0]]);
const tailLine = around([[1.955, 0.822], [2.06, 0.79], [2.13, 0.7], [2.18, 0.5], [2.202, 0.24], [2.208, 0]]);
// Points of a profile are [out, y], from the top down.
const sweep = (line, profile) => (v, u) => {
  const at = clamp01(v) * (profile.length - 1);
  const i = Math.min(profile.length - 2, Math.floor(at));
  const [a, b] = [profile[i], profile[i + 1]];
  const { p, out } = line(u);
  p.addScaledVector(out, mix(a[0], b[0], at - i));
  p.y = mix(a[1], b[1], at - i);
  return p;
};
const byHeight = (P) => (y, u) => P(search((v) => P(v, u).y > y, 0, 1), u);
function bumperSkin(kit, line, profile) {
  const P = sweep(line, profile);
  const rows = profile.map((_, i) => Array.from({ length: 49 }, (_, j) => P(i / (profile.length - 1), (j / 48) * 2 - 1)));
  kit.sheet(rows, WHITE, { flip: line(0).p.x > 0, round: true });
  for (const v of [1 / (profile.length - 1), 1]) kit.line(P, Array.from({ length: 33 }, (_, j) => [v, (j / 32) * 2 - 1]), { curved: false, both: false });
  return byHeight(P);
}

/* ---------- Building ---------- */
const HALF = HOOD.columns / 24;
const hoodSteps = Array.from({ length: 24 }, (_, i) => mix(HOOD.from, HOOD.to, i / 23));
const hoodRim = [...hoodSteps.map((x) => [x, HALF]), ...[...hoodSteps].reverse().map((x) => [x, -HALF])];
const grid = (P, xs, count) => xs.map((x) => Array.from({ length: count + 1 }, (_, j) => P(x, (j / count) * 2 - 1)));

// A box with every corner rounded off.
function pebble() {
  const g = new THREE.SphereGeometry(1, 28, 18);
  const { position } = g.attributes;
  const p = vec();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    p.multiplyScalar((p.x ** 4 + p.y ** 4 + p.z ** 4) ** -0.25);
    position.setXYZ(i, p.x * (1 - p.y * 0.12), p.y, p.z);
  }
  g.computeVertexNormals();
  return g;
}

function createBody(look, logos) {
  const group = new THREE.Group();
  const kit = new Kit();
  const xs = new Set(Array.from({ length: 70 }, (_, i) => mix(NOSE, TAIL, i / 69)));
  for (const { x } of [FRONT, REAR]) {
    for (let i = 0; i <= 14; i++) xs.add(x - ARCH * Math.cos((i / 14) * Math.PI) * 0.99999);
    xs.add(x - ARCH - 0.003).add(x + ARCH + 0.003);
  }
  xs.add(HOOD.from).add(HOOD.to);
  for (const x of [NOSE_SEAM, TAIL_SEAM]) xs.add(x - 0.002).add(x + 0.002);
  const stations = [...xs].sort((a, b) => a - b);
  const close = (x, y0) => {
    const ring = Array.from({ length: 49 }, (_, j) => body(x, (j / 48) * 2 - 1));
    return [[1, 0.6], [0.94, 1], [0.6, 1], [0.3, 1], [0, 1]].map(([k, out]) => ring.map((p) => {
      const z = p.z * k;
      const y = y0 + (p.y - y0) * k;
      return vec(x + bow(x, z) + lean(x, y) * out, y, z);
    }));
  };
  const front = close(NOSE, NOSE_LOW).reverse();
  const open = (i, j) => stations[i - front.length] >= HOOD.from - 1e-6 && stations[i - front.length + 1] <= HOOD.to + 1e-6 && Math.abs(j - 23.5) < HOOD.columns;
  kit.sheet([...front, ...grid(body, stations, 48), ...close(TAIL, TAIL_LOW)], WHITE, { round: true, skip: open });
  kit.line(body, hoodRim, { closed: true, curved: false, both: false });
  engineBay(kit);

  // Hem, arches, the seams of the bumpers.
  const sill = stations.filter((x) => x > NOSE_SEAM && x < 1.95);
  kit.line(body, sill.map((x) => [x, 0.9999]), { curved: false });
  for (const x of [NOSE, TAIL]) kit.path(Array.from({ length: 41 }, (_, j) => body(x, (j / 40) * 1.08 - 0.54).add(vec(Math.sign(x) * 0.008, 0.005, 0))));
  // Dark inside the arches, and underneath.
  for (const { x } of [FRONT, REAR]) for (const side of [1, -1]) {
    kit.add(new THREE.CylinderGeometry(ARCH + 0.008, ARCH + 0.008, 0.422, 30, 1, true, Math.PI / 2 - 0.4, Math.PI + 0.8), VOID, x, R, side * 0.621, { rx: Math.PI / 2, bare: true });
    kit.box(ARCH * 2 + 0.1, 0.47, 0.01, VOID, x, 0.19, side * 0.42, { bare: true });
  }
  kit.box(3.7, 0.03, 1.3, VOID, -0.1, 0.17, 0, { bare: true });
  kit.box(0.02, 0.3, 1.36, VOID, 1.96, 0.29, 0, { bare: true }).box(0.02, 0.3, 1.3, VOID, -1.98, 0.22, 0, { bare: true });
  kit.box(0.07, 0.1, 1.24, METAL, -2.02, 0.34, 0); // the beam behind the front bumper
  for (const side of [1, -1]) kit.box(1.72, 0.055, 0.05, BLACK, -0.1, 0.145, side * 0.82);

  // Cabin and glass.
  const cx = Array.from({ length: 38 }, (_, i) => mix(GLASS, BOOT, i / 37));
  kit.sheet(grid(cabin, cx, 32), WHITE, { round: true });
  const seam = [];
  for (const x of cx) {
    const above = (s) => {
      const p = cabin(x, s);
      return p.y > body(p.x, atSide(p.x, p.z)).y;
    };
    if (above(0)) seam.push([x, search(above, 0, 1)]);
  }
  kit.line(cabin, [[seam[0][0], 0], ...seam, [seam.at(-1)[0], 0]], { curved: false });
  const screen = [[-0.72, 0.66], [-0.5, 0.585], [-0.3, 0.52], [-0.2, 0.44]];
  kit.patch(cabin, [...screen, [-0.17, 0], ...[...screen].reverse().map(([x, s]) => [x, -s]), [-0.74, 0]], BLACK, { both: false, curved: false });
  const back = [[0.88, 0.4], [1.12, 0.47], [1.42, 0.58]];
  kit.patch(cabin, [[0.85, 0], ...back, [1.48, 0], ...[...back].reverse().map(([x, s]) => [x, -s])], BLACK, { both: false, curved: false });
  // The door glass, and the quarter glass that follows the roof down.
  kit.patch(cabin, onCabin([[-0.57, 0.9], [-0.4, 1.01], [-0.17, 1.15], [-0.05, 1.195], [0.1, 1.212], [0.37, 1.218], [0.42, 1.06], [0.47, 0.905], [0.2, 0.903], [-0.1, 0.901], [-0.35, 0.9]]), BLACK, { curved: false });
  kit.patch(cabin, onCabin([[0.43, 1.216], [0.64, 1.203], [0.72, 1.165], [0.94, 0.945], [0.93, 0.925], [0.72, 0.915], [0.53, 0.912], [0.48, 1.06]]), BLACK, { curved: false });
  group.add(decal((x, y) => {
    const p = cabin(-0.33 + y * 0.07, mix(0.32, -0.32, 1 - x));
    return p.add(vec(-0.016, 0.024, 0));
  }, logos.inkline, { onBlack: true, columns: 40 }));

  // The door, its handle, and the crease low on the side that runs from arch to arch.
  kit.line(body, onSide([[-0.66, 0.865], [-0.715, 0.72], [-0.75, 0.5], [-0.74, 0.32], [-0.71, 0.225]]));
  kit.line(body, onSide([[-0.71, 0.225], [0.4, 0.225]]));
  kit.line(body, onSide([[0.4, 0.225], [0.49, 0.34], [0.525, 0.5], [0.53, 0.7], [0.5, 0.88]]));
  for (const y of [0.452, 0.437]) kit.line(body, onSide(Array.from({ length: 9 }, (_, i) => [mix(-0.985, 0.875, i / 8), y])), { curved: false });
  kit.patch(body, onSide([[0.28, 0.755], [0.43, 0.76], [0.435, 0.735], [0.42, 0.715], [0.29, 0.715]]), BLACK, { curved: false });
  // Boot lid.
  kit.line(body, onTop([[1.62, 0.6], [1.85, 0.6], [2.07, 0.585]]));
  kit.line(tailAt, [[0.88, 0.585], [0.84, 0.3], [0.64, 0.27]], { curved: false });
  kit.line(tailAt, [[0.64, -0.27], [0.64, 0.27]], { curved: false, both: false });
  // The face: lamps and a slatted grille in one straight band from corner to corner.
  const [foot, brow] = [0.58, 0.654];
  kit.patch(noseAt, [[foot, -0.335], [brow, -0.345], [brow, 0.345], [foot, 0.335]], BLACK, { both: false, curved: false });
  for (const y of [0.602, 0.633]) kit.patch(noseAt, [[y - 0.0085, -0.33], [y + 0.0085, -0.334], [y + 0.0085, 0.334], [y - 0.0085, 0.33]], WHITE, { both: false, curved: false, lift: 0.016 });
  kit.patch(noseAt, [[foot, 0.355], [brow, 0.37], [brow - 0.009, 0.715], [foot, 0.725]], BLACK, { curved: false });
  kit.patch(noseAt, [[foot + 0.009, 0.372], [brow - 0.009, 0.385], [brow - 0.018, 0.702], [foot + 0.009, 0.71]], LAMP, { curved: false, lift: 0.016 });
  const ring = (y, z, r) => Array.from({ length: 24 }, (_, i) => [y + Math.sin((i / 24) * Math.PI * 2) * r, z + Math.cos((i / 24) * Math.PI * 2) * r]);
  kit.line((y, z) => noseAt(y, z).add(vec(-0.014, 0, 0)), ring(0.616, 0.5, 0.026), { closed: true, curved: false });
  kit.patch(body, onSide([[-2.124, 0.577], [-2.124, 0.642], [-1.93, 0.636], [-1.9, 0.577]]), METAL, { curved: false });
  // Two round lamps a side, each pair in a pod with soft corners.
  const pod = [[0.63, 0.36], [0.63, 0.74], [0.8, 0.735], [0.825, 0.55], [0.815, 0.36], [0.72, 0.3]];
  kit.line(tailAt, pod, { closed: true });
  for (const [z, r] of [[0.645, 0.083], [0.43, 0.083]]) {
    kit.patch(tailAt, ring(0.722, z, r), BLACK, { curved: false, lift: 0.012 });
    kit.patch(tailAt, ring(0.722, z, r * 0.84), TAILLAMP, { curved: false, lift: 0.018 });
    kit.patch(tailAt, ring(0.722, z, r * 0.34), BLACK, { curved: false, lift: 0.024 });
  }
  // Mirrors.
  for (const side of [1, -1]) {
    kit.rod(vec(-0.5, 0.92, side * 0.73), vec(-0.52, 0.965, side * 0.83), 0.022, BLACK);
    kit.add(pebble(), WHITE, -0.53, 0.985, side * 0.865, { sx: 0.062, sy: 0.052, sz: 0.1, ry: side * 0.22, round: true });
  }
  const tail = bumperSkin(kit, tailLine, [[-0.1, 0.612], [0.0, 0.604], [0.022, 0.575], [0.022, 0.38], [0.004, 0.31], [-0.08, 0.295]]);
  kit.patch(tail, [[0.5, -0.2], [0.5, 0.2], [0.39, 0.18], [0.39, -0.18]], BLACK, { both: false, curved: false });
  group.add(kit.mesh(look));

  return group;
}

// What is under the hood: a straight six.
function engineBay(kit) {
  const hidden = { bare: true };
  kit.box(1.24, 0.01, 1.24, VOID, -1.46, 0.43, 0, hidden).box(0.01, 0.38, 1.24, VOID, -0.845, 0.44, 0, hidden);
  for (const side of [1, -1]) {
    kit.box(1.19, 0.23, 0.01, VOID, -1.445, 0.44, side * 0.625, hidden);
    kit.rod(vec(-1.36, 0.66, side * 0.5), vec(-1.36, 0.69, side * 0.5), 0.085, METAL, { sides: 20 });
  }
  kit.box(0.05, 0.17, 0.84, BLACK, -1.98, 0.44, 0);
  kit.box(0.95, 0.2, 0.26, GREY, -1.32, 0.45, -0.06);
  kit.box(0.92, 0.09, 0.2, METAL, -1.32, 0.65, -0.06);
  kit.box(0.84, 0.014, 0.075, BLACK, -1.32, 0.74, -0.06);
  for (let i = 0; i < 6; i++) kit.rod(vec(-1.68 + i * 0.144, 0.754, -0.06), vec(-1.68 + i * 0.144, 0.766, -0.06), 0.022, METAL, { sides: 12 });
  kit.rod(vec(-1.74, 0.66, -0.36), vec(-0.94, 0.68, -0.36), 0.055, METAL, { sides: 18 });
  for (let i = 0; i < 6; i++) kit.rod(vec(-1.66 + i * 0.135, 0.66, -0.33), vec(-1.66 + i * 0.135, 0.63, -0.17), 0.022, METAL);
}

function hoodSkin(kit, P, tint) {
  kit.sheet(hoodSteps.map((x) => Array.from({ length: 29 }, (_, j) => P(x, mix(-HALF, HALF, j / 28)))), tint, { round: true });
  kit.line(P, hoodRim, { closed: true, curved: false, both: false });
}
function createStockHood(look) {
  const kit = new Kit();
  hoodSkin(kit, body, WHITE);
  kit.line(body, onTop([[-2.03, 0.3], [-1.5, 0.37], [-0.95, 0.44]]));
  return kit.mesh(look);
}

const mix3 = (a, b, t) => a.clone().lerp(b, t);

// A tube with its end cut at a slant. `up` is the side that sticks out furthest.
function slashed(kit, from, way, length, r, up, tint, slant = 0.9) {
  const dir = way.clone().normalize();
  const u = up.clone().addScaledVector(dir, -up.dot(dir)).normalize();
  const v = dir.clone().cross(u);
  const ring = (far, wide, cut) => Array.from({ length: 33 }, (_, i) => {
    const a = (i / 32) * Math.PI * 2;
    return from.clone().addScaledVector(dir, far + Math.cos(a) * r * cut).addScaledVector(u, Math.cos(a) * wide).addScaledVector(v, Math.sin(a) * wide);
  });
  kit.sheet([ring(0, r, 0), ring(length, r, slant)], tint, { round: true });
  kit.sheet([ring(length, r, slant), ring(length, r * 0.84, slant)], METAL, { round: true });
  kit.sheet([ring(length - 0.004, r * 0.84, slant), ring(length - 0.004, 0.0001, slant)], VOID, { bare: true });
  return from.clone().addScaledVector(dir, length);
}

// KURO: black. Smooth, with two slim vents, or with a raised middle and one deep V.
function createHood(look, model, logos) {
  const group = new THREE.Group();
  const kit = new Kit();
  const rise = [0, 0.022, 0.052][model];
  const P = (x, s) => {
    const p = body(x, s);
    p.y += 0.004 + rise * ramp(Math.abs(p.z), 0.5, 0.38) * ramp(x, -2.03, -1.7) * ramp(x, -0.9, -1.12);
    return p;
  };
  hoodSkin(kit, P, CARBON);
  if (model) kit.line(P, onTop([[-2.0, 0.34], [-1.72, 0.43], [-1.12, 0.43], [-0.93, 0.36]]));
  else kit.line(P, onTop([[-2.03, 0.24], [-1.5, 0.3], [-0.95, 0.36]]));
  if (model === 1) {
    const slit = (front, back, from, to) => onTop([[front, from], [front + 0.05, to], [back + 0.05, to + 0.05], [back, from + 0.05]]);
    kit.patch(P, slit(-1.56, -1.12, 0.145, 0.245), METAL, { curved: false });
    kit.patch(P, slit(-1.54, -1.15, 0.16, 0.23), VOID, { curved: false, lift: 0.014 });
  }
  if (model === 2) {
    const vee = (tip, wing, back, heel, wide) => onTop([[tip, 0], [wing, wide], [back, wide], [heel, 0], [back, -wide], [wing, -wide]]);
    kit.patch(P, vee(-1.665, -1.235, -1.07, -1.42, 0.38), METAL, { both: false, curved: false });
    kit.patch(P, vee(-1.63, -1.222, -1.09, -1.445, 0.355), VOID, { both: false, curved: false, lift: 0.014 });
    kit.patch(P, vee(-1.55, -1.163, -1.14, -1.52, 0.335), METAL, { both: false, curved: false, lift: 0.02 });
  }
  group.add(kit.mesh(look));
  const w = 0.42;
  // Reads from the front.
  group.add(decal((x, y) => {
    const px = -1.86 + (y * w) / logos.kuro.ratio;
    return P(px, atSide(px, Math.abs(x - 0.5) * w) * Math.sign(x - 0.5)).add(vec(0, 0.012, 0));
  }, logos.kuro, { onBlack: true }));
  return group;
}

// UZU: two that fit under the hood, and one that does not. The stock car has a small one.
const SNAILS = {
  stock: { ring: 0.05, tube: 0.027, pipe: 0.022 },
  0: { ring: 0.064, tube: 0.035, pipe: 0.03 },
  1: { ring: 0.08, tube: 0.043, pipe: 0.036 },
  2: { ring: 0.1, tube: 0.054, pipe: 0.045, stack: 0.05 },
};
function createTurbo(look, model, logos) {
  const { ring, tube, pipe: r, stack } = SNAILS[model];
  const cx = -1.64;
  const tuned = model !== 'stock';
  const group = new THREE.Group();
  const kit = new Kit();
  const [y, z] = [0.6, 0.31];
  const tint = tuned ? WHITE : GREY;
  const across = { ry: Math.PI / 2, round: true };
  kit.add(new THREE.TorusGeometry(ring, tube, 12, 36), tint, 0, 0, 0, across);
  kit.add(new THREE.TorusGeometry(ring * 0.8, tube * 0.9, 12, 30), METAL, tube * 2.6, 0, 0, across);
  kit.rod(vec(-tube * 0.6, 0, 0), vec(-tube * 1.9, 0, 0), ring * 0.84, METAL, { sides: 30, r2: ring * 1.02, open: true });
  kit.rod(vec(-tube * 0.7, 0, 0), vec(-tube * 0.8, 0, 0), ring * 0.84, VOID, { sides: 30 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    kit.rod(vec(-tube, 0, 0), vec(-tube, Math.sin(a) * ring * 0.76, Math.cos(a) * ring * 0.76), ring * 0.07, METAL, { sides: 6 });
  }
  kit.rod(vec(-tube * 0.9, 0, 0), vec(-tube * 1.4, 0, 0), ring * 0.2, METAL, { sides: 12 });
  const snail = kit.mesh(look, () => 0.4);
  // Tipped, so its mouth points at the hood.
  snail.position.set(cx, y, z);
  snail.rotation.z = -1;
  group.add(snail);
  // The manifold behind it, and the charge pipe across the front of the engine.
  for (let i = 0; i < 4; i++) kit.pipe([vec(-1.42 + i * 0.14, 0.6, 0.07), vec(-1.42 + i * 0.13, 0.62, 0.17 + i * 0.01), vec(cx + 0.08, 0.55, 0.27)], tuned ? 0.022 : 0.014, METAL);
  const [px, py] = [-1.885, 0.665];
  kit.pipe([vec(cx, y + 0.01, z + ring), vec(cx - 0.12, y + 0.03, z + ring + 0.01), vec(px, py, z + 0.03), vec(px, py, 0.2)], r, tint);
  kit.rod(vec(px, py, 0.21), vec(px, py, -0.4), r, tint, { sides: 26 });
  // A short pipe that comes out through the hood, so the turbo shows even when it is shut.
  if (stack) {
    kit.pipe([vec(-1.6, 0.6, 0.36), vec(-1.68, 0.64, 0.4), vec(-1.68, 0.74, 0.42)], stack * 0.75, METAL);
    slashed(kit, vec(-1.68, 0.7, 0.42), vec(-0.3, 1, 0.14), 0.18, stack, vec(1, 0, 0), WHITE, 0.45);
  }
  if (tuned) for (const side of [0.2, -0.36]) kit.rod(vec(px, py, side), vec(px, py, side - 0.02), r * 1.12, METAL, { sides: 26 });
  group.add(kit.mesh(look, () => 0.4));
  if (tuned) {
    const w = r * 5.3;
    group.add(decal((u, v) => {
      // Wrapped over the top of the pipe, to be read from the front.
      const a = Math.PI * 0.72 - (v - 0.5) * (w / logos.uzu.ratio / r);
      return vec(px + Math.cos(a) * (r + 0.002), py + Math.sin(a) * (r + 0.002), -0.2 + u * w);
    }, logos.uzu, { columns: 2 }));
  }
  return group;
}

// SEN: a slim sill, a straight blade, or one that climbs to a fin.
function createSkirts(look, model, logos) {
  return [1, -1].map((side) => {
    const group = new THREE.Group();
    const kit = new Kit();
    const z = (v) => v * side;
    const [a, b] = [-0.9, 0.83];
    const climb = model === 2 ? 1 : 0;
    const face = model ? 0.888 : 0.87;
    const rows = [[0.845, 0.262], [face - 0.016, 0.25], [face, 0.13], [face - 0.028, 0.095]].map(([out, y]) => Array.from({ length: 13 }, (_, i) => vec(mix(a, b, i / 12), y + (y > 0.2 ? 0.06 * climb * ramp(i, 4, 12) : 0), z(out + 0.035 * climb * ramp(i, 5, 12)))));
    kit.sheet(rows, WHITE, { round: true, flip: side > 0 });
    for (const row of rows.slice(0, 3)) kit.path(row.map((p) => p.clone().add(vec(0, 0.002, z(0.005)))));
    for (const end of [0, 12]) kit.path(rows.map((row) => row[end]));
    if (model === 1) kit.plate([[a - 0.03, z(0.8)], [a + 0.05, z(0.925)], [b - 0.06, z(0.925)], [b + 0.03, z(0.8)]], 0.014, WHITE, 0.082);
    if (model === 2) {
      kit.plate([[a - 0.03, z(0.8)], [a + 0.02, z(0.92)], [0.4, z(0.945)], [b - 0.03, z(0.99)], [b + 0.03, z(0.8)]], 0.014, BLACK, 0.082);
      kit.fin([vec(0.5, 0.094, z(0.945)), vec(b - 0.03, 0.094, z(0.98)), vec(b - 0.05, 0.31, z(0.97)), vec(b - 0.13, 0.31, z(0.965))], 0.012, BLACK);
    }
    group.add(kit.mesh(look));
    const w = 0.38;
    group.add(decal((x, y) => vec(-0.36 + (x - 0.5) * w * side, 0.19 + ((y - 0.5) * w) / logos.sen.ratio, z(face - 0.002 - y * 0.012)), logos.sen, { columns: 2 }));
    return { group, side };
  });
}

function createStockBumper(look) {
  const kit = new Kit();
  const P = bumperSkin(kit, noseLine, [[-0.1, 0.572], [0.0, 0.564], [0.018, 0.53], [0.018, 0.34], [0.004, 0.2], [-0.07, 0.17]]);
  kit.patch(P, [[0.425, -0.2], [0.425, 0.2], [0.25, 0.23], [0.25, -0.23]], VOID, { both: false, curved: false });
  for (const y of [0.29, 0.335, 0.38]) kit.patch(P, [[y - 0.009, -0.2], [y + 0.009, -0.2], [y + 0.009, 0.2], [y - 0.009, 0.2]], METAL, { both: false, curved: false, lift: 0.016 });
  kit.patch(P, [[0.505, 0.13], [0.505, 0.22], [0.47, 0.22], [0.47, 0.13]], VOID, { curved: false });
  for (const y of [0.36, 0.305]) kit.patch(P, [[y, 0.42], [y, 0.55], [y - 0.032, 0.54], [y - 0.032, 0.41]], VOID, { curved: false });
  kit.line(P, Array.from({ length: 33 }, (_, j) => [0.225, (j / 32) * 1.96 - 0.98]), { curved: false, both: false });
  return kit.mesh(look);
}

// A blade under the nose, `reach` further out than the bumper.
function splitter(kit, reach, y, tint) {
  const rim = (u) => {
    const { p, out } = noseLine(u);
    return p.addScaledVector(out, reach + reach * 1.08 * Math.max(0, -out.x));
  };
  kit.plate(Array.from({ length: 41 }, (_, j) => rim(((j / 40) * 2 - 1) * 0.985)).map((p) => [p.x, p.z]), 0.016, tint, y);
}

// KAZE: a neat lip, one wide mouth, or the same with its corners cut into blades.
function createBumper(look, model, logos) {
  const group = new THREE.Group();
  const kit = new Kit();
  let logoAt;
  if (model === 0) {
    const P = bumperSkin(kit, noseLine, [[-0.1, 0.572], [0.0, 0.564], [0.02, 0.52], [0.026, 0.3], [0.014, 0.145], [-0.06, 0.13]]);
    kit.patch(P, [[0.4, -0.32], [0.4, 0.32], [0.24, 0.3], [0.24, -0.3]], VOID, { both: false, curved: false });
    kit.patch(P, [[0.378, -0.27], [0.378, 0.27], [0.262, 0.255], [0.262, -0.255]], METAL, { both: false, curved: false, lift: 0.018 });
    splitter(kit, 0.035, 0.115, WHITE);
    logoAt = (x, y) => P(0.32 + (y - 0.5) * 0.08, (x - 0.5) * 0.34).add(vec(-0.03, 0, 0));
  } else {
    const wild = model === 2;
    const P = bumperSkin(kit, noseLine, [[-0.1, 0.572], [0.0, 0.564], [0.026, 0.5], wild ? [0.07, 0.28] : [0.045, 0.28], wild ? [0.058, 0.115] : [0.032, 0.125], [-0.06, 0.105]]);
    kit.patch(P, [[0.42, -0.3], [0.42, 0.3], [0.31, 0.44], [0.16, 0.41], [0.16, -0.41], [0.31, -0.44]], VOID, { both: false, curved: false });
    kit.patch(P, [[0.375, -0.25], [0.375, 0.25], [0.3, 0.34], [0.195, 0.32], [0.195, -0.32], [0.3, -0.34]], METAL, { both: false, curved: false, lift: 0.018 });
    if (wild) {
      kit.patch(P, [[0.44, 0.66], [0.42, 0.88], [0.15, 0.82], [0.15, 0.54]], VOID, { curved: false });
      const outside = (y, u, far) => P(y, u).addScaledVector(noseLine(u).out, far);
      for (const side of [1, -1]) for (const u of [0.63, 0.79]) {
        kit.fin([outside(0.44, (u + 0.045) * side, -0.01), outside(0.13, (u - 0.05) * side, -0.01), outside(0.13, (u - 0.05) * side, 0.055), outside(0.34, (u + 0.015) * side, 0.04)], 0.014, WHITE);
      }
    }
    splitter(kit, wild ? 0.08 : 0.045, 0.09, wild ? BLACK : WHITE);
    logoAt = (x, y) => P(0.283 + (y - 0.5) * 0.105, (x - 0.5) * 0.41).add(vec(-0.03, 0, 0));
  }
  group.add(kit.mesh(look));
  group.add(decal(logoAt, logos.kaze));
  return group;
}

// HABA: a slim arch, a smooth wide one, or a wider one with a flat top, a slash and rivets.
export const RIVETS = 4;
const FLARES = [
  { rows: [[0, -0.03], [0, 0.042], [0.012, 0.05], [0.045, 0.036], [0.08, 0.008], [0.095, 0.006], [0.095, -0.02]], cap: 1, corner: 0.05 },
  { rows: [[0, -0.03], [0, 0.084], [0.016, 0.092], [0.07, 0.074], [0.12, 0.014], [0.145, 0.007], [0.145, -0.02]], cap: 1, corner: 0.05 },
  { rows: [[0, -0.03], [0, 0.124], [0.02, 0.13], [0.075, 0.108], [0.115, 0.014], [0.16, 0.007], [0.16, -0.02]], cap: 0.09, corner: 0.16, rivet: 0.137 },
];
// The width slider goes from 0 to 100 and stretches whatever is on.
const stretch = (width) => mix(0.55, 1.45, width / 100);
export const flareWidth = (model, width) => FLARES[model].rows[2][1] * stretch(width);

// Lets a finished flare be made wider: every point keeps its place on the body, and what sticks out is scaled.
function elastic(group, side, skinAt) {
  const pieces = [];
  group.traverse((node) => {
    for (const name of ['position', 'iA', 'iB']) {
      const attribute = node.geometry?.attributes[name];
      if (!attribute || (name === 'position' && node.geometry.isInstancedBufferGeometry)) continue;
      const base = Float32Array.from(attribute.array);
      const out = Float32Array.from({ length: attribute.count }, (_, i) => Math.max(0, base[i * 3 + 2] * side - skinAt(base[i * 3], base[i * 3 + 1])));
      attribute.setUsage(THREE.DynamicDrawUsage);
      pieces.push({ attribute, base, out });
    }
  });
  let now = 1;
  return (k) => {
    if (Math.abs(k - now) < 0.0005) return;
    now = k;
    for (const { attribute, base, out } of pieces) {
      for (let i = 0; i < out.length; i++) attribute.array[i * 3 + 2] = base[i * 3 + 2] + side * out[i] * (k - 1);
      attribute.needsUpdate = true;
    }
  };
}
function createFlares(look, model, logos) {
  const { rows: outline, cap, corner, rivet: where } = FLARES[model];
  const end = Math.PI + 0.36;
  const spot = (x, y) => `${Math.round(x * 5000)},${Math.round(y * 5000)}`;
  return [1, -1].map((side) => {
    const group = new THREE.Group();
    const kit = new Kit();
    const spots = [];
    const skins = new Map();
    const skinZ = (x, y) => body(x, y < hem(x) ? 1 : atHeight(x, Math.min(y, edge(x) - 0.03))).z;
    for (const { x: wx } of [FRONT, REAR]) {
      const thetas = Array.from({ length: 33 }, (_, i) => mix(-0.36, end, i / 32));
      // The outline is squared off and cut flat along the top.
      const at = (theta, r, out) => {
        const square = r + (r - ARCH) * corner * Math.abs(Math.sin(theta * 2));
        const [x, y] = [wx - Math.cos(theta) * square, Math.max(0.16, Math.min(R + ARCH + cap, R + Math.sin(theta) * square))];
        const id = spot(x, y);
        if (!skins.has(id)) skins.set(id, skinZ(x, y));
        return vec(x, y, side * (skins.get(id) + out));
      };
      const rows = outline.map(([r, out]) => thetas.map((t) => at(t, ARCH + r, out)));
      kit.sheet(rows, WHITE, { round: true, flip: side < 0 });
      for (const i of model === 2 ? [1, 2, 4, 5] : [1, 2, 5]) kit.path(rows[i].map((p) => p.clone().add(vec(0, 0, side * 0.006))));
      for (const last of [0, 32]) kit.path(rows.map((row) => row[last].clone().add(vec(0, 0, side * 0.004))));
      if (model === 2 && wx === FRONT.x) {
        const face = (theta, k) => at(theta, ARCH + mix(0.02, 0.115, k), k < 0.58 ? mix(0.13, 0.108, k / 0.58) : mix(0.108, 0.014, (k - 0.58) / 0.42));
        kit.patch(face, [[2.66, 0.1], [2.74, 0.56], [2.8, 0.92], [3.12, 0.92], [3.06, 0.56], [2.98, 0.1]], VOID, { both: false, curved: false });
      }
      if (where) spots.push(Array.from({ length: RIVETS }, (_, i) => at(mix(0.3, Math.PI - 0.3, i / (RIVETS - 1)), ARCH + where, 0.014)));
    }
    group.add(kit.mesh(look));
    const widen = elastic(group, side, (x, y) => skins.get(spot(x, y)) ?? skinZ(x, y));
    const rivets = !where ? [] : Array.from({ length: RIVETS }, (_, i) => spots.map((spot) => {
      kit.add(new THREE.CylinderGeometry(0.012, 0.015, 0.012, 14), BLACK, 0, 0, 0, { rx: (side * Math.PI) / 2 });
      const rivet = kit.mesh(look, () => 0);
      rivet.position.copy(spot[i]);
      rivet.userData.z = spot[i].z * side;
      group.add(rivet);
      return rivet;
    }));
    // The logo sits behind the front flare, low on the wing.
    group.add(decal((x, y) => {
      const along = side > 0 ? x : 1 - x;
      const [px, py] = [-0.69 + along * 0.2, 0.31 + y * 0.034];
      return body(px, atHeight(px, py)).multiply(vec(1, 1, side));
    }, logos.haba));
    return { group, rivets, side, widen };
  });
}

const WIDER = 0.04;
// The outside of the tyre never changes. A bigger rim leaves less of it.
export const RIMS = [15, 16, 17, 18, 19];
const RIM = 0.243; // the size they are drawn at
const rimSize = (inches) => inches * 0.0127 + 0.01;
function createTyre(look, { w }, inches, logos) {
  const group = new THREE.Group();
  const kit = new Kit();
  const [f, r] = [(w + WIDER) / 2, rimSize(inches)];
  const points = [[r - 0.008, -f + 0.03], [mix(r, R, 0.7), -f + 0.012], [R, -f + 0.04], [R, f - 0.045], [0.308, f - 0.014], [r - 0.003, f - 0.004]];
  kit.add(new THREE.LatheGeometry(points.map(([a, b]) => new THREE.Vector2(a, b)), 48), RUBBER, 0, 0, 0, { rx: Math.PI / 2 });
  group.add(kit.mesh(look, () => 0.3));
  // White letters, top and bottom.
  const tall = Math.min(0.036, (0.304 - r) * 0.62);
  const low = (r + 0.306 - tall) / 2;
  for (const half of [0, Math.PI]) {
    group.add(decal((x, y) => {
      const a = Math.PI / 2 + half + (0.5 - x) * tall * 14.5;
      const at = low + y * tall;
      return vec(Math.cos(a) * at, Math.sin(a) * at, mix(f - 0.004, f - 0.014, (at - r) / (0.308 - r)) + 0.001);
    }, logos.oni, { onBlack: true }));
  }
  return group;
}
function createWheel(look, { w }, model, logos) {
  const tuned = model !== 'stock';
  const kit = new Kit();
  const turn = { rx: Math.PI / 2 };
  const lathe = (points, tint) => kit.add(new THREE.LatheGeometry(points.map(([a, b]) => new THREE.Vector2(a, b)), 48), tint, 0, 0, 0, turn);
  const group = new THREE.Group();
  const f = (w + (tuned ? WIDER : 0)) / 2;
  if (!tuned) {
    lathe([[0.19, -f + 0.02], [0.285, -f], [0.308, -f + 0.03], [0.308, f - 0.03], [0.285, f], [0.19, f - 0.012]], RUBBER);
    lathe([[0.19, f - 0.012], [0.172, f - 0.03], [0.12, f - 0.022], [0.05, f - 0.005], [0, f - 0.005]], METAL);
    for (let i = 0; i < 10; i++) kit.add(new THREE.CylinderGeometry(0.018, 0.018, 0.01, 12), BLACK, Math.cos(i * 0.628) * 0.145, Math.sin(i * 0.628) * 0.145, f - 0.022, turn);
    group.add(kit.mesh(look, () => 0.3));
    return group;
  }
  // ONI: five spokes, six that twist down a very deep lip, or a flat disc.
  const deep = f - [0.075, 0.14, 0.035][model];
  lathe([[0.243, f - 0.006], [0.243, f + 0.004], [0.228, f + 0.004], [0.222, f - 0.014], [0.212, deep], [0.2, deep - 0.05]], WHITE);
  if (model < 2) {
    kit.add(new THREE.CylinderGeometry(0.205, 0.205, 0.01, 40), VOID, 0, 0, deep - 0.07, { ...turn, bare: true });
    kit.add(new THREE.CylinderGeometry(0.15, 0.15, 0.014, 40), GREY, 0, 0, deep - 0.058, turn);
    const count = model ? 6 : 5;
    const arm = model
      ? [[0.05, -0.036], [0.11, -0.016], [0.16, 0.006], [0.218, 0.05], [0.21, 0.078], [0.15, 0.036], [0.1, 0.016], [0.05, 0.022]]
      : [[0.05, -0.042], [0.13, -0.03], [0.216, -0.036], [0.216, 0.036], [0.13, 0.03], [0.05, 0.042]];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (model ? Math.PI / 6 : Math.PI / 2);
      const spoke = new THREE.Shape(arm.map(([x, y]) => new THREE.Vector2(x, y)));
      kit.add(new THREE.ExtrudeGeometry(spoke, { depth: 0.036, bevelEnabled: false }), WHITE, 0, 0, deep - 0.03, { rz: a });
      const nut = a + Math.PI / count;
      kit.add(new THREE.CylinderGeometry(0.008, 0.008, 0.02, 6), METAL, Math.cos(nut) * 0.062, Math.sin(nut) * 0.062, deep + 0.012, turn);
    }
  } else {
    lathe([[0.212, deep - 0.01], [0.2, deep], [0.08, deep + 0.012], [0, deep + 0.012]], WHITE);
    // A ring of narrow slots, leaning the way it turns.
    for (let i = 0; i < 12; i++) {
      const slot = new THREE.Shape([[0.135, -0.009], [0.19, 0.004], [0.19, 0.02], [0.135, 0.005]].map(([x, y]) => new THREE.Vector2(x, y)));
      kit.add(new THREE.ExtrudeGeometry(slot, { depth: 0.006, bevelEnabled: false }), VOID, 0, 0, deep + 0.005, { rz: (i / 12) * Math.PI * 2 });
    }
  }
  kit.add(new THREE.CylinderGeometry(0.078, 0.082, 0.034, 32), WHITE, 0, 0, deep - 0.008, turn);
  kit.add(new THREE.CylinderGeometry(0.047, 0.047, 0.02, 32), BLACK, 0, 0, deep + 0.017, turn);
  group.add(kit.mesh(look, () => 0.3));
  const flat = (cx, cy, width, z, logo) => (x, y) => vec(cx + (x - 0.5) * width, cy + ((y - 0.5) * width) / logo.ratio, z);
  group.add(decal(flat(0, 0.003, 0.066, deep + 0.031, logos.oni), logos.oni, { onBlack: true, columns: 2 }));
  return group;
}

// TETSU: a threaded body and a fat spring.
function createStrut(look, tuned) {
  const kit = new Kit();
  const group = new THREE.Group();
  const [turns, thick, wide] = tuned ? [6.5, 0.0125, 0.062] : [5, 0.008, 0.056];
  const coil = Array.from({ length: turns * 12 + 1 }, (_, i) => vec(Math.cos((i / 12) * Math.PI * 2) * wide, 0.2 + (i / (turns * 12)) * 0.27, Math.sin((i / 12) * Math.PI * 2) * wide));
  kit.pipe(coil, thick, tuned ? WHITE : GREY, turns * 14);
  kit.rod(vec(0, 0, 0), vec(0, 0.2, 0), tuned ? 0.035 : 0.026, tuned ? METAL : BLACK, { sides: 18 });
  kit.rod(vec(0, 0.2, 0), vec(0, 0.5, 0), 0.012, METAL);
  if (tuned) {
    for (let i = 0; i < 7; i++) kit.rod(vec(0, 0.045 + i * 0.02, 0), vec(0, 0.05 + i * 0.02, 0), 0.039, METAL, { sides: 18 });
    kit.rod(vec(0, 0.18, 0), vec(0, 0.198, 0), 0.075, WHITE, { sides: 20 });
  }
  kit.rod(vec(0, 0.48, 0), vec(0, 0.5, 0), tuned ? 0.082 : 0.07, tuned ? WHITE : BLACK, { sides: 20 });
  group.add(kit.mesh(look, () => 0.5));
  return group;
}

// HANE: a kick at the end of the boot, one low blade, or a higher one on two swan necks.
function createWing(look, model, logos) {
  const [uprights, blade, tilt] = [new THREE.Group(), new THREE.Group(), new THREE.Group()];
  const kit = new Kit();
  // What the angle slider turns, and the point it turns around.
  const [px, py] = [[1.8, 0.93], [1.93, 1.075], [1.98, 1.245]][model];
  const onTilt = (part) => {
    part.position.set(-px, -py, 0);
    tilt.add(part);
  };
  tilt.position.set(px, py, 0);
  blade.add(tilt);
  if (model === 0) {
    const wide = 0.735;
    const lip = [[1.8, 0.003], [1.96, 0.018], [2.14, 0.085], [2.155, 0.077], [2.1, -0.03], [2.05, -0.1]];
    const P = (x, rise, z) => {
      const flat = Math.min(x, 2.05);
      const low = body(flat, atSide(flat, Math.abs(z) * 0.98)).y;
      return vec(x - 0.13 * z * z, low + rise * (rise > 0.01 ? 1 - 0.75 * (Math.abs(z) / wide) ** 6 : 1), z);
    };
    const rows = lip.map(([x, rise]) => Array.from({ length: 33 }, (_, j) => P(x, rise, mix(-wide, wide, j / 32))));
    kit.sheet(rows, WHITE, { round: true });
    for (const row of [rows[0], rows[2]]) kit.path(row);
    for (const last of [0, 32]) kit.path(rows.slice(0, 5).map((row) => row[last]));
    onTilt(kit.mesh(look, (p) => (p.z + 0.8) / 1.6));
    const w = 0.2;
    onTilt(decal((x, y) => P(mix(2.112, 2.15, y), mix(-0.012, 0.066, 0.12 + y * 0.76), (0.5 - x) * w).add(vec(0.005, 0, 0)), logos.hane, { columns: 2 }));
    return { uprights, blade, tilt };
  }
  const curve = [[-0.2, 0.034], [-0.12, 0.002], [0, -0.006], [0.12, 0.022], [0.2, 0.07], [0.19, 0.083], [0.1, 0.054], [0, 0.03], [-0.12, 0.034]];
  const low = model === 1;
  const [cx, cy, wide] = low ? [1.95, 1.065, 0.68] : [2.0, 1.225, 0.76];
  if (low) {
    for (const z of [0.46, -0.46]) kit.slab([[-0.1, 0], [-0.07, 0.15], [0.05, 0.15], [0.06, 0]], 0.02, WHITE, 1.91, 0.92, z, { curved: false });
    kit.slab(curve.map(([x, y]) => [x * 0.86, y * 0.9]), wide * 2, WHITE, cx, cy, 0, { round: true });
    for (const z of [wide, -wide]) kit.slab([[-0.19, 0.06], [0.19, 0.11], [0.2, 0.03], [0.12, -0.05], [-0.16, -0.03]], 0.03, WHITE, cx, cy, z, { curved: false });
  } else {
    const neck = [[-0.27, 0], [-0.265, 0.18], [-0.23, 0.33], [-0.15, 0.425], [-0.03, 0.455], [0.17, 0.46], [0.19, 0.36], [0.08, 0.33], [0.07, 0.395], [-0.03, 0.39], [-0.11, 0.35], [-0.15, 0.27], [-0.165, 0.16], [-0.1, 0]];
    for (const z of [0.4, -0.4]) {
      kit.slab(neck, 0.016, BLACK, 1.84, 0.925, z, { curved: false });
      kit.box(0.27, 0.01, 0.07, BLACK, 1.655, 0.928, z);
    }
  }
  // The posts of the low one are part of what comes down first.
  const parts = kit.parts;
  const posts = low ? parts.splice(0, 2) : parts.splice(0);
  const rest = parts.splice(0);
  kit.parts = posts;
  uprights.add(kit.mesh(look, (p) => (p.y - 0.9) / 0.5));
  kit.parts = rest;
  if (!low) {
    kit.slab(curve, wide * 2, WHITE, cx, cy, 0, { round: true });
    for (const z of [wide, -wide]) kit.slab([[-0.24, 0.07], [0.2, 0.15], [0.23, 0.14], [0.16, -0.13], [-0.08, -0.13], [-0.24, -0.04]], 0.04, WHITE, cx, cy + 0.015, z, { curved: false });
  }
  onTilt(kit.mesh(look, (p) => (p.z + 0.8) / 1.6));
  const w = low ? 0.19 : 0.25;
  for (const side of [1, -1]) onTilt(decal((x, y) => vec(cx + 0.005 + (x - 0.5) * w * side, cy + 0.02 + ((y - 0.5) * w) / logos.hane.ratio, side * (wide + (low ? 0.017 : 0.022))), logos.hane, { columns: 2 }));
  return { uprights, blade, tilt };
}

// KIBA: a clean floor, two short fins, or four long ones.
function createDiffuser(look, model, logos) {
  const group = new THREE.Group();
  const kit = new Kit();
  kit.slab([[1.7, 0.15], [1.98, 0.19], [2.26, 0.29], [2.26, 0.305], [1.98, 0.21], [1.7, 0.165]], [0.7, 0.6, 0.74][model], CARBON, 0, 0, 0, { curved: false });
  const fang = [
    [],
    [[1.95, 0.15], [2.22, 0.14], [2.33, 0.31], [2.2, 0.3], [1.98, 0.21]],
    [[1.72, 0.12], [2.2, 0.095], [2.28, 0.105], [2.38, 0.32], [2.25, 0.31], [1.98, 0.21], [1.72, 0.16]],
  ][model];
  for (const z of [[], [0.2, -0.2], [0.36, 0.12, -0.12, -0.36]][model]) kit.slab(fang, 0.016, CARBON, 0, 0, z, { curved: false });
  group.add(kit.mesh(look));
  // On the plate, to be read from behind.
  const w = 0.27;
  group.add(decal((x, y) => vec(2.252, 0.445 + ((y - 0.5) * w) / logos.kiba.ratio, (0.5 - x) * w), logos.kiba, { onBlack: true, columns: 2 }));
  return group;
}

// RAI: one round tip, two, or one kicked up and cut at a slant.
const TIP = 0.24;
function createExhaust(look, model, logos) {
  const kit = new Kit();
  const group = new THREE.Group();
  if (model === 'stock') {
    kit.rod(vec(1.75, 0.215, 0.47), vec(2.2, 0.215, 0.47), 0.024, METAL, { sides: 18, open: true });
    kit.add(new THREE.CylinderGeometry(0.019, 0.019, 0.004, 18), VOID, 2.196, 0.215, 0.47, { rz: Math.PI / 2 });
    group.add(kit.mesh(look));
    return group;
  }
  const lift = 0.1; // it points up a little
  const along = (x) => vec(x, 0.212 + (x - 1.7) * lift, 0.47);
  const [can, from, to] = [[0.07, 1.96, 2.26], [0.078, 1.94, 2.28], [0.084, 2.02, 2.38]][model];
  kit.rod(along(1.55), along(from + 0.05), 0.03, METAL, { sides: 18 });
  kit.rod(along(from), along(to), can, WHITE, { sides: 36 });
  for (const x of [from - 0.02, to - 0.05]) kit.rod(along(x), along(x + 0.02), can + 0.004, METAL, { sides: 36 });
  if (model === 2) slashed(kit, along(2.35), vec(1, TIP, 0), 0.2, 0.066, vec(0, 1, 0), METAL, 0.7);
  else for (const z of model ? [0.047, -0.047] : [0]) slashed(kit, along(to - 0.02).add(vec(0, 0, z)), vec(1, lift, 0), 0.13, model ? 0.042 : 0.052, vec(0, 1, 0), METAL, 0);
  group.add(kit.mesh(look));
  const w = 0.17;
  group.add(decal((x, y) => {
    const a = (y - 0.5) * (w / logos.rai.ratio / can) + 0.16;
    return along(to - 0.24 + x * w).add(vec(0, Math.sin(a) * (can + 0.002), Math.cos(a) * (can + 0.002)));
  }, logos.rai));
  return group;
}

// One flame for every tip.
const TIPS = [
  [{ at: [2.37, 0.279, 0.47], up: 0.1, big: 0.55 }],
  [{ at: [2.39, 0.281, 0.517], up: 0.1, big: 0.55 }, { at: [2.39, 0.281, 0.423], up: 0.1, big: 0.55 }],
  [{ at: [2.54, 0.322, 0.47], up: Math.atan(TIP), big: 0.85 }],
];
function createFlames(look, model) {
  const group = new THREE.Group();
  const kit = new Kit();
  const outer = [[0, 0.05], [0.13, 0.1], [0.24, 0.055], [0.36, 0.11], [0.62, 0.02], [0.4, -0.02], [0.3, -0.075], [0.18, -0.05], [0.1, -0.08], [0, -0.05]];
  for (const { at, up, big } of TIPS[model]) {
    kit.slab(outer, 0.004, RED, 0, 0, 0, { curved: false });
    kit.slab(outer.map(([x, y]) => [x * 0.5, y * 0.5]), 0.02, LAMP, 0, 0, 0, { curved: false });
    const flame = kit.mesh(look, () => 0);
    flame.position.set(...at);
    flame.rotation.z = up;
    flame.userData.big = big;
    group.add(flame);
  }
  return group;
}

// The factory outline, for laying over the finished car.
function createOutline(look) {
  const kit = new Kit();
  const z = 1.02;
  const line = [[-2.245, 0.25], [-2.25, 0.6], [-2.2, 0.64], [-2.18, 0.755]];
  for (let x = -2.09; x <= 2.08; x += 0.06) line.push([x, Math.max(edge(x), deck(x), x > GLASS && x < BOOT ? roof(x) : 0) + DROP]);
  line.push([2.1, 0.95], [2.15, 0.67], [2.23, 0.63], [2.23, 0.44], [2.15, 0.355], [REAR.x + ARCH, 0.345]);
  const arch = (cx) => Array.from({ length: 15 }, (_, i) => [cx + ARCH * Math.cos((i / 14) * Math.PI), R + DROP + ARCH * Math.sin((i / 14) * Math.PI)]);
  line.push(...arch(REAR.x), [0.9, 0.23], [-1.01, 0.23], ...arch(FRONT.x), [-1.712, 0.23], [-2.2, 0.23], [-2.245, 0.25]);
  kit.path(line.map(([x, y]) => vec(x, y, z)));
  for (const { x } of [FRONT, REAR]) kit.path(Array.from({ length: 33 }, (_, i) => vec(x + Math.cos((i / 32) * Math.PI * 2) * 0.308, 0.308 + Math.sin((i / 32) * Math.PI * 2) * 0.308, z)));
  return kit.mesh(look, (p) => (p.x + 2.3) / 4.6);
}

// Parts come in fast and stop dead.
const slam = (t) => clamp01(t) ** 4.5;

export function createCar(logos) {
  const looks = Object.fromEntries(['body', 'outline', 'old', ...PARTS].map((name) => [name, createLook()]));
  const group = new THREE.Group();
  const sprung = new THREE.Group(); // everything that rides on the springs
  group.add(sprung);

  const three = (make) => [0, 1, 2].map(make);
  const shell = createBody(looks.body, logos);
  const [oldBumper, oldHood, oldTurbo, oldPipe] = [createStockBumper(looks.old), createStockHood(looks.old), createTurbo(looks.old, 'stock', logos), createExhaust(looks.old, 'stock', logos)];
  const bumpers = three((m) => createBumper(looks.bumper, m, logos));
  const hoods = three((m) => createHood(looks.hood, m, logos));
  const turbos = three((m) => createTurbo(looks.turbo, m, logos));
  const flares = three((m) => createFlares(looks.fenders, m, logos));
  const skirts = three((m) => createSkirts(looks.skirts, m, logos));
  const wings = three((m) => createWing(looks.wing, m, logos));
  const diffusers = three((m) => createDiffuser(looks.diffuser, m, logos));
  const pipes = three((m) => createExhaust(looks.exhaust, m, logos));
  const flames = three((m) => createFlames(looks.exhaust, m));
  sprung.add(shell, oldBumper, oldHood, oldTurbo, oldPipe, ...bumpers, ...hoods, ...turbos, ...[...flares, ...skirts].flat().map((part) => part.group), ...wings.flatMap((wing) => [wing.uprights, wing.blade]), ...diffusers, ...pipes, ...flames);
  // Only the chosen model is ever on screen.
  const choose = (models, model) => {
    models.forEach((part, i) => { if (i !== model) for (const each of [part].flat()) (each.group ?? each).visible = false; });
    return models[model];
  };

  const corners = [FRONT, REAR].flatMap((spec) => {
    const [old, rims, tyres] = [createWheel(looks.old, spec, 'stock', logos), three((m) => createWheel(looks.wheels, spec, m, logos)), RIMS.map((inches) => createTyre(looks.wheels, spec, inches, logos))];
    const [oldStrut, strut] = [createStrut(looks.old, false), createStrut(looks.coilovers, true)];
    return [1, -1].map((side) => {
      // The far side shares its drawings with the near one.
      const own = (part) => (side > 0 ? part : part.clone());
      const corner = { spec, side, old: own(old), rims: rims.map(own), tyres: tyres.map(own), fresh: new THREE.Group(), oldStrut: own(oldStrut), strut: own(strut) };
      corner.fresh.add(...corner.rims, ...corner.tyres);
      for (const part of [corner.old, corner.fresh]) if (side < 0) part.rotation.y = Math.PI;
      for (const part of [corner.oldStrut, corner.strut]) part.position.set(spec.x, 0.29, side * 0.5);
      group.add(corner.old, corner.fresh, corner.oldStrut, corner.strut);
      return corner;
    });
  });
  const outline = createOutline(looks.outline);
  group.add(outline);

  // `fit` says for each part how far the swap is: 0 stock, 1 bolted on. `pick` says which model, `dial` how it is set.
  function pose(fit, pick, dial, { spin = 0, lid = 0, flare = 0, squash = 0 }) {
    const low = fit.coilovers;
    const down = ramp(low, 0.35, 0.8);
    // Down past its height, then back up a touch.
    const ride = DROP - dial.height * 0.001 * down - Math.sin(clamp01((low - 0.7) / 0.3) * Math.PI) * 0.014 - squash * 0.012;
    sprung.position.y = ride;

    const b = fit.bumper;
    const off = clamp01(b / 0.42);
    oldBumper.visible = off < 1;
    oldBumper.position.set(-off * 0.35, -(off ** 2) * 1.5, 0);
    oldBumper.rotation.z = off * 0.9;
    const bumper = choose(bumpers, pick.bumper);
    bumper.visible = b > 0.42;
    bumper.position.x = -(1 - slam((b - 0.42) / 0.58)) * 2.6;

    // The hood comes off for the turbo underneath. Past 3 it is out of the picture.
    const h = fit.hood;
    oldHood.visible = h < 0.42 && lid < 2.95;
    oldHood.position.y = lid * 0.5 + clamp01(h / 0.42) ** 2 * 2.2;
    const hood = choose(hoods, pick.hood);
    hood.visible = h > 0.42 && lid < 2.95;
    hood.position.y = lid * 0.5 + (1 - slam((h - 0.42) / 0.58)) * 2.2;

    const t = fit.turbo;
    oldTurbo.visible = t < 0.42;
    oldTurbo.position.y = clamp01(t / 0.42) ** 2 * 1.6;
    const turbo = choose(turbos, pick.turbo);
    turbo.visible = t > 0.42;
    turbo.position.y = (1 - slam((t - 0.42) / 0.58)) * 1.6;

    const k = slam(fit.skirts);
    for (const { group: skirt, side } of choose(skirts, pick.skirts)) {
      skirt.visible = fit.skirts > 0.001;
      skirt.position.z = side * (1 - k) * 1.5;
    }

    const out = 1 - (1 - clamp01(fit.fenders / 0.55)) ** 3;
    for (const { group: skin, rivets, side, widen } of choose(flares, pick.fenders)) {
      widen(stretch(dial.width));
      skin.visible = fit.fenders > 0.001;
      skin.position.z = side * (out - 1) * 0.2;
      rivets.forEach((pair, i) => {
        const t = clamp01((fit.fenders - 0.55 - i * 0.1) / 0.09);
        for (const rivet of pair) {
          rivet.visible = t > 0;
          rivet.position.z = side * (rivet.userData.z + 0.014 * (stretch(dial.width) - 1));
          rivet.scale.setScalar(1 + (1 - t) * 1.6);
        }
      });
    }

    const w = fit.wheels;
    const flared = flareWidth(pick.fenders, dial.width) * out;
    const lean = THREE.MathUtils.degToRad(dial.tilt) * down;
    // The wheels follow the fenders out. A very low car needs their tops inside the arch.
    const tucked = 0.862 + flared - 0.035 + R * Math.sin(lean);
    const wanted = Math.max(0.885, 0.822 + flared);
    const stance = mix(wanted, Math.min(wanted, tucked), ramp(dial.height * down, 65, 95));
    for (const { spec, side, old, fresh, rims, tyres, oldStrut, strut } of corners) {
      const rim = choose(rims, pick.wheels);
      rim.visible = true;
      rim.scale.setScalar(rimSize(dial.rim) / RIM).setZ(1);
      tyres.forEach((tyre, i) => (tyre.visible = RIMS[i] === Math.round(dial.rim)));
      const [pull, roll] = [ramp(w, 0, 0.16), clamp01((w - 0.14) / 0.36) ** 1.6];
      old.visible = w < 0.5;
      old.position.set(spec.x - roll * 5.5, 0.308, side * (0.702 - spec.w / 2 + 0.115 + pull * 0.42));
      old.rotation.z = (roll * 5.5 / 0.308) * side;
      fresh.visible = w > 0.5;
      fresh.position.set(spec.x, R + (spec.w / 2 - 0.025) * Math.sin(lean) - R * (1 - Math.cos(lean)), side * (stance - (spec.w + WIDER) / 2 + (1 - slam((w - 0.5) / 0.5)) * 2.2));
      fresh.rotation.z = spin * Math.PI * 2 * side;
      fresh.rotation.x = old.rotation.x = -side * lean;
      const height = (0.5 + ride) / 0.5;
      const swap = low > 0.3;
      oldStrut.visible = !swap;
      strut.visible = swap;
      for (const part of [oldStrut, strut]) part.scale.y = height * 0.9;
    }

    const [u, d] = [slam(fit.wing / 0.42), slam((fit.wing - 0.42) / 0.58)];
    wings.forEach((wing, i) => { if (i !== pick.wing) wing.uprights.visible = wing.blade.visible = false; });
    const { uprights, blade, tilt } = wings[pick.wing];
    tilt.rotation.z = THREE.MathUtils.degToRad(dial.angle) * (pick.wing ? 1 : 0.6);
    uprights.visible = fit.wing > 0.001;
    uprights.position.y = (1 - u) * -0.5;
    blade.visible = fit.wing > 0.42;
    blade.position.y = (1 - d) * 1.6;

    const diffuser = choose(diffusers, pick.diffuser);
    diffuser.visible = fit.diffuser > 0.001;
    diffuser.position.x = (1 - slam(fit.diffuser)) * 2.4;

    const e = fit.exhaust;
    oldPipe.visible = e < 0.42;
    oldPipe.position.x = clamp01(e / 0.42) ** 2 * 1.8;
    const pipe = choose(pipes, pick.exhaust);
    pipe.visible = e > 0.42;
    pipe.position.x = (1 - slam((e - 0.42) / 0.58)) * 2.2;
    const fire = choose(flames, pick.exhaust);
    fire.visible = flare > 0.02 && e >= 0.999;
    for (const flame of fire.children) flame.scale.set(0.35 + flare * 1.1, 0.5 + flare * 0.7, 1).multiplyScalar(flame.userData.big);

    outline.visible = looks.outline.uDraw.value > 0;
  }
  return { group, looks, pose };
}
