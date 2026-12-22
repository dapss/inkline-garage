import * as THREE from 'three';
import { createCar, PARTS } from './car.js';
import { BLACK, createLook, shared } from './ink.js';
import { Kit, clamp01 } from './kit.js';

// The timeline in journey.js animates these numbers. Everything on screen is derived from them.
export const initialState = () => ({
  tx: 0, ty: 0.55, tz: 0, size: 3, fov: 8, az: 0, el: 0, sx: 0, sy: 0,
  ...Object.fromEntries(PARTS.flatMap((part) => [[part, 0], [`${part}Hot`, 0]])),
  spin: 0, ghost: 0, hit: 0, flare: 0, outline: 0, dark: 0, lid: 0, lights: 0, tap: 0, aside: 0,
});

export function createWorld(canvas, logos) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 100);
  const state = initialState();
  const intro = { draw: 0 }; // the stock car is drawn once, on arrival
  const hand = { turn: 0, lid: 0, flare: 0, look: 0, spin: 0, hit: 0, quiet: 0 }; // what a visitor does: turn the car, lift the hood, rev it, look from the front, bolt something on
  const own = Object.fromEntries(PARTS.map((part) => [part, 1])); // what the visitor has bolted on
  const soon = Object.fromEntries(PARTS.map((part) => [part, 0])); // what went on at a tap, ahead of the scroll
  const pick = Object.fromEntries(PARTS.map((part) => [part, 1])); // and which model of it
  const dial = { height: 60, rim: 17, tilt: 2, width: 50, angle: 6 }; // where the sliders are
  const set = { ...dial }; // and how far the car has followed them
  const ownHot = Object.fromEntries(PARTS.map((part) => [part, 0]));

  // One light, over the left shoulder of whoever is looking. It only decides where the hatching goes.
  const sun = new THREE.DirectionalLight('#fff', 2.2);
  sun.position.set(-4, 8, 5);
  scene.add(sun, new THREE.HemisphereLight('#fff', '#555', 1.1));

  const car = createCar(logos);
  scene.add(car.group);

  // A flat black shadow, like a stamp.
  const kit = new Kit();
  const flat = createLook();
  const blob = Array.from({ length: 36 }, (_, i) => {
    const a = (i / 36) * Math.PI * 2;
    return new THREE.Vector2(Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.35 * 2.12, Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.35 * 0.9);
  });
  kit.add(new THREE.ShapeGeometry(new THREE.Shape(blob)), BLACK, 0, 0.002, 0, { rx: -Math.PI / 2, bare: true });
  const shadow = kit.mesh(flat);
  scene.add(shadow);

  // What the headlamps throw on the floor.
  const beams = new THREE.Group();
  const glow = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uOn: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uOn; varying vec2 vUv;
void main() {
  float far = 1.0 - vUv.x;
  float side = abs(vUv.y - 0.5) * 2.0 / (0.16 + far * 0.8);
  gl_FragColor = vec4(1.0, 0.95, 0.8, (1.0 - smoothstep(0.86, 1.0, side)) * (1.0 - smoothstep(0.1, 1.0, far)) * 0.5 * uOn);
}`,
  });
  for (const z of [0.55, -0.55]) {
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.6).rotateX(-Math.PI / 2), glow);
    beam.position.set(-4.75, 0.004, z);
    beams.add(beam);
  }
  scene.add(beams);

  let [width, height] = [1, 1];
  let pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  const layout = {};
  function applySize() {
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    shared.uPx.value = pixelRatio;
    shared.uView.value.set(width, height);
  }
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    camera.aspect = width / height;
    layout.phone = width < height;
    applySize();
  }
  // How many metres the height of the screen shows, so that w by h metres fit in the room left by the words.
  layout.fit = (w, h) => (layout.phone ? Math.max(w / camera.aspect / 0.96, h / 0.42) : Math.max(w / camera.aspect / 0.8, h / 0.56));

  // Tilted wheels show best from the front, so the camera goes there while they are being set, and only the body stays see-through.
  let glance = 0;
  function setLooks() {
    shared.uDark.value = state.dark;
    for (const [name, look] of Object.entries(car.looks)) {
      look.uDraw.value = 1;
      look.uLights.value = state.lights;
      look.uGhost.value = name === 'coilovers' ? 0 : name === 'wheels' ? state.ghost * (1 - glance) : state.ghost;
      if (PARTS.includes(name)) look.uHot.value = Math.max(state[`${name}Hot`], ownHot[name]);
    }
    car.looks.body.uDraw.value = car.looks.old.uDraw.value = intro.draw;
    car.looks.coilovers.uPen.value = 0.45;
    const { outline } = car.looks;
    outline.uInk.value = outline.uDash.value = 1;
    outline.uDraw.value = state.outline;
    glow.uniforms.uOn.value = state.lights;
    beams.visible = state.lights > 0;
    shadow.visible = intro.draw > 0.95 && state.ghost < 0.4 && !(state.dark > 0.5);
  }

  const fit = {};
  // A part that is already on does not land again when the scroll catches up.
  const jolted = () => Math.max(state.hit * (1 - hand.quiet), hand.hit);
  function setCar(dt) {
    for (const key in dial) {
      const left = dial[key] - set[key];
      set[key] = Math.abs(left) < 0.01 ? dial[key] : set[key] + left * (1 - Math.exp(-dt * 14));
    }
    for (const part of PARTS) fit[part] = Math.max(state[part], soon[part]) * own[part];
    // The scroll leaves the engine open until its own hood arrives.
    const lid = soon.hood > 0 ? hand.lid : Math.max(state.lid, hand.lid);
    car.pose(fit, pick, set, { spin: state.spin + hand.spin, lid, flare: Math.max(state.flare, hand.flare), squash: jolted() });
  }

  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  if (matchMedia('(pointer: fine)').matches) {
    addEventListener('pointermove', (event) => {
      pointer.x = (event.clientX / innerWidth) * 2 - 1;
      pointer.y = (event.clientY / innerHeight) * 2 - 1;
    }, { passive: true });
  }
  const target = new THREE.Vector3();
  function placeCamera(dt) {
    const follow = 1 - Math.exp(-dt * 3);
    glance += (state.aside * hand.look - glance) * (1 - Math.exp(-dt * 6));
    pointer.sx += (pointer.x - pointer.sx) * follow;
    pointer.sy += (pointer.y - pointer.sy) * follow;
    const depth = clamp01((state.fov - 8) / 20);
    camera.fov = state.fov;
    sun.position.set(Math.sin(state.az - 0.67) * 6.4, 8, Math.cos(state.az - 0.67) * 6.4);
    const dist = state.size / (2 * Math.tan(THREE.MathUtils.degToRad(state.fov / 2)));
    const az = state.az - (Math.PI / 2) * glance + hand.turn + pointer.sx * 0.05 * depth;
    const el = state.el + pointer.sy * 0.02 * depth;
    target.set(state.tx, state.ty, state.tz);
    camera.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist).add(target);
    camera.lookAt(target);
    camera.near = Math.max(0.15, dist - 6);
    camera.far = dist + 14;
    // A part landing jolts the picture.
    const jolt = (jolted() + (pick.fenders === 2 ? state.tap * (1 - hand.quiet) : 0)) * height * 0.012;
    camera.setViewOffset(width, height, state.sx * width, state.sy * height - jolt, width, height);
    camera.updateMatrixWorld();
    shared.uUnit.value = height / state.size;
  }

  // Lower the resolution if the device cannot keep up.
  let slow = 0;
  function watchSpeed(dt) {
    slow = dt > 1 / 40 && dt < 0.2 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 45 && pixelRatio > 1) {
      pixelRatio = Math.max(1, pixelRatio * 0.8);
      slow = 0;
      applySize();
    }
  }

  function render(t, dt) {
    shared.uBoil.value = Math.floor(t * 3) % 3;
    placeCamera(dt);
    setLooks();
    setCar(dt);
    renderer.render(scene, camera);
    watchSpeed(dt);
  }

  resize();
  return {
    state, intro, hand, own, soon, pick, dial, ownHot, render, resize, layout,
    // Draw everything once behind the loader, so nothing stutters later.
    warmUp() {
      const pixel = new Uint8Array(4);
      const gl = renderer.getContext();
      intro.draw = 1;
      const all = Object.fromEntries(PARTS.map((part) => [part, 1]));
      for (const [model, rim, moment] of [[1, 17, {}], [0, 15, { ...all, flare: 1 }], [2, 16, { ...all, flare: 1 }], [1, 18, all], [1, 19, all], [1, 17, { ...all, dark: 1, lights: 1, flare: 1, outline: 1 }]]) {
        for (const part of PARTS) pick[part] = model;
        set.rim = dial.rim = rim;
        Object.assign(state, initialState(), moment);
        render(0, 0.016);
        // Reading one pixel back makes the graphics card finish now, not during the first scroll.
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      }
      intro.draw = 0;
      Object.assign(state, initialState());
    },
  };
}
