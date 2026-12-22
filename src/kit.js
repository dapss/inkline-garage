import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';
import { createDecal, drawLines, edgesOf } from './ink.js';

export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const ramp = (v, a, b) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const vec = (x, y, z) => new THREE.Vector3(x, y, z);

// A smooth value along the car, from a few [x, value] pairs.
export function track(...keys) {
  const slope = keys.map(([x, v], i) => {
    const [a, b] = [keys[Math.max(0, i - 1)], keys[Math.min(keys.length - 1, i + 1)]];
    return (b[1] - a[1]) / (b[0] - a[0]);
  });
  return (x) => {
    if (x <= keys[0][0]) return keys[0][1];
    if (x >= keys.at(-1)[0]) return keys.at(-1)[1];
    const i = keys.findIndex(([k]) => k > x) - 1;
    const [[x0, v0], [x1, v1]] = [keys[i], keys[i + 1]];
    const h = x1 - x0;
    const t = (x - x0) / h;
    const u = 1 - t;
    return v0 * (1 + 2 * t) * u * u + slope[i] * h * t * u * u + v1 * t * t * (3 - 2 * t) - slope[i + 1] * h * t * t * u;
  };
}

const smooth = (points, closed) => {
  const at = new THREE.CatmullRomCurve3(points.map(([u, v]) => vec(u, v, 0)), closed, 'centripetal').getPoints(points.length * 5);
  if (closed) at.pop();
  return at.map((p) => [p.x, p.y]);
};

const tessellate = new TessellateModifier(0.06, 7);
const LIFT = 0.01; // how far drawings float above the surface they are on

// The normal of a surface P(u, v), pointing away from the middle of the car.
function outward(P, u, v) {
  const e = 0.004;
  const n = P(u + e, v).sub(P(u - e, v)).cross(P(u, v + e).sub(P(u, v - e))).normalize();
  const p = P(u, v);
  if (n.dot(vec(p.x * 0.12, p.y - 0.4, p.z)) < 0) n.negate();
  return { p, n };
}

// Collects shapes and merges them into one mesh, so each part of the car costs one draw call.
// x and z are centres, y is the underside.
export class Kit {
  parts = [];
  strokes = [];

  add(geometry, tint, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, round = false, bare = false } = {}) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    g.applyMatrix4(new THREE.Matrix4().compose(vec(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), vec(sx, sy, sz)));
    g.userData = { tint, round, bare };
    this.parts.push(g);
    return this;
  }

  box(w, h, d, tint, x, y, z, options) {
    return this.add(new THREE.BoxGeometry(w, h, d), tint, x, y + h / 2, z, options);
  }

  // A straight tube between two points, wider at one end if asked.
  rod(a, b, r, tint, { r2 = r, sides = 10, open = false } = {}) {
    const way = b.clone().sub(a);
    const g = new THREE.CylinderGeometry(r2, r, way.length(), sides, 1, open);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(vec(0, 1, 0), way.clone().normalize()));
    const middle = a.clone().add(b).multiplyScalar(0.5);
    return this.add(g, tint, middle.x, middle.y, middle.z);
  }

  pipe(points, r, tint, steps = 24) {
    return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), steps, r, 8), tint, 0, 0, 0, { round: true });
  }

  // A side view given some width.
  slab(points, depth, tint, x, y, z, { curved = true, ...options } = {}) {
    const shape = new THREE.Shape((curved ? smooth(points, true) : points).map(([px, py]) => new THREE.Vector2(px, py)));
    return this.add(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2), tint, x, y, z, options);
  }

  stroke(a, b) {
    this.strokes.push([a, b]);
    return this;
  }

  path(points) {
    points.slice(1).forEach((p, i) => this.stroke(points[i], p));
    return this;
  }

  // A line drawn on a surface, given as points on it.
  line(P, points, { closed = false, curved = true, both = true } = {}) {
    const flat = curved && points.length > 2 ? smooth(points, closed) : [...points];
    if (closed) flat.push(flat[0]);
    for (const side of both ? [1, -1] : [1]) {
      this.path(flat.map(([u, v]) => {
        const { p, n } = outward(P, u, v * side);
        return p.addScaledVector(n, LIFT * 1.4);
      }));
    }
    return this;
  }

  // A window, a lamp or an opening: a piece of the surface in another colour, with a line around it.
  patch(P, points, tint, { curved = true, both = true, lift = LIFT } = {}) {
    const flat = curved ? smooth(points, true) : points;
    const shape = tessellate.modify(new THREE.ShapeGeometry(new THREE.Shape(flat.map(([u, v]) => new THREE.Vector2(u, v)))).toNonIndexed());
    for (const side of both ? [1, -1] : [1]) {
      const { array } = shape.attributes.position;
      const position = new Float32Array(array.length);
      const normal = new Float32Array(array.length);
      for (let i = 0; i < array.length; i += 3) {
        const { p, n } = outward(P, array[i], array[i + 1] * side);
        p.addScaledVector(n, lift).toArray(position, i);
        n.toArray(normal, i);
      }
      // Front faces have to look outwards.
      for (let i = 0; i < position.length; i += 9) {
        const [a, b, c] = [0, 3, 6].map((o) => vec().fromArray(position, i + o));
        if (b.clone().sub(a).cross(c.clone().sub(a)).dot(vec().fromArray(normal, i)) < 0) {
          b.toArray(position, i + 6);
          c.toArray(position, i + 3);
          const swap = normal.slice(i + 3, i + 6);
          normal.copyWithin(i + 3, i + 6, i + 9);
          normal.set(swap, i + 6);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(position, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
      this.add(g, tint, 0, 0, 0, { bare: true });
    }
    return this.line(P, flat, { closed: true, curved: false, both });
  }

  // A flat shape seen from above, `h` thick. Points are [x, z].
  plate(points, h, tint, y, options) {
    const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
    return this.add(new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2), tint, 0, y, 0, options);
  }

  // A thin piece of metal between corners in space.
  fin(corners, h, tint) {
    const [a, b, c] = corners;
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize().multiplyScalar(h / 2);
    const [top, low] = [corners.map((p) => p.clone().add(n)), corners.map((p) => p.clone().sub(n))];
    const out = [];
    const face = (...p) => p.slice(2).forEach((_, i) => out.push(p[0], p[i + 1], p[i + 2]));
    face(...top);
    face(...[...low].reverse());
    corners.forEach((_, i) => {
      const j = (i + 1) % corners.length;
      face(low[i], low[j], top[j], top[i]);
    });
    const g = new THREE.BufferGeometry().setFromPoints(out);
    g.computeVertexNormals();
    return this.add(g, tint);
  }

  // Rows of points around the car, on a surface P(a, b) with b from -1 to 1.
  sheet(rows, tint, options = {}) {
    const n = rows[0].length;
    const index = [];
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) {
      if (options.skip?.(i, j)) continue;
      const [a, b, c, d] = [i * n + j, i * n + j + 1, (i + 1) * n + j, (i + 1) * n + j + 1];
      if (options.flip) index.push(a, c, b, b, c, d);
      else index.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat().flatMap((p) => p.toArray()), 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return this.add(g, tint, 0, 0, 0, options);
  }

  // `order` says when each point gets drawn, from 0 to 1.
  mesh(look, order = (p) => clamp01((p.x + 2.4) / 4.8)) {
    const edges = [];
    for (const g of this.parts) {
      const { tint: { color, kind }, round, bare } = g.userData;
      if (!bare) edgesOf(g, round, 0, edges);
      const count = g.attributes.position.count;
      const colors = new Float32Array(count * 3);
      for (let v = 0; v < count; v++) colors.set([color.r, color.g, color.b], v * 3);
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      g.setAttribute('kind', new THREE.BufferAttribute(new Float32Array(count).fill(kind), 1));
    }
    for (const [a, b] of this.strokes) edges.push({ a, b, n1: null, kind: 2 });
    for (const edge of edges) edge.order = clamp01(order(edge.a.clone().add(edge.b).multiplyScalar(0.5)));
    const mesh = this.parts.length ? new THREE.Mesh(mergeGeometries(this.parts), look.fill) : new THREE.Group();
    if (edges.length) mesh.add(...drawLines(edges, look));
    this.parts = [];
    this.strokes = [];
    return mesh;
  }
}

// A logo on a surface: `at(x, y)` gives the point for x and y from 0 to 1.
export function decal(at, logo, { onBlack = false, columns = 16 } = {}) {
  const g = new THREE.PlaneGeometry(1, 1, columns, 6);
  const { position } = g.attributes;
  for (let i = 0; i < position.count; i++) {
    const p = at(position.getX(i) + 0.5, position.getY(i) + 0.5);
    position.setXYZ(i, p.x, p.y, p.z);
  }
  const mesh = new THREE.Mesh(g, createDecal(logo.mask, onBlack));
  mesh.renderOrder = 3;
  mesh.frustumCulled = false;
  return mesh;
}
