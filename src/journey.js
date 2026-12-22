import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { PARTS, REST, RIVETS, flareWidth } from './car.js';
import { loadLogos } from './logos.js';
import { createWorld, initialState } from './world.js';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

// How many screens of scrolling one unit of timeline takes. Raise it for a slower build.
const PACE = 0.68;
// And how long it waits at each stop, so there is time to choose.
const BROWSE = 0.5;

export async function prepare(parts) {
  const logos = await loadLogos();
  const canvas = document.createElement('canvas');
  canvas.className = 'scene';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  document.documentElement.classList.add('cinema');
  const world = createWorld(canvas, logos);
  world.warmUp();
  return () => begin(world, canvas, parts);
}

function begin(world, canvas, parts) {
  const { state, layout, intro, hand, own, pick, dial, ownHot } = world;
  const root = document.documentElement;
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  scrollTo(0, 0);

  const landed = {}; // the moment in the tour at which each part is on
  let length = 1;

  function direct() {
    const { phone, fit } = layout;
    const tl = gsap.timeline({ defaults: { ease: 'sine.inOut' } });
    const shot = (tx, ty, tz, w, h, az, el, fov = 30) => ({ tx, ty, tz, size: fit(w, h), az, el, fov, sx: 0, sy: phone ? -0.035 : -0.1 });
    // Where there is a slider, the picture moves up to make room for it.
    const raised = (framing) => ({ ...framing, sy: phone ? 0.01 : 0 });
    const whole = (az, el) => shot(0, 0.56, 0, 4.7, 1.55, az, el);
    const flat = shot(0.06, 0.6, 0, 5.3, 1.6, 0, 0, 8);
    // Camera moves are quick and end hard, like a cut that you can follow.
    const cut = (to, at, duration = 0.75) => tl.to(state, { ...to, duration, ease: 'expo.inOut' }, at);
    const show = (sheet, at) => {
      tl.set(sheet.el, { visibility: 'visible' }, at);
      tl.fromTo(sheet.name.children, { yPercent: 104 }, { yPercent: 0, duration: 0.32, stagger: 0.06, ease: 'expo.out' }, at);
      tl.fromTo(sheet.rest, { opacity: 0 }, { opacity: 1, duration: 0.16, stagger: 0.07, ease: 'none' }, at + 0.22);
    };
    const hide = (sheet, at) => {
      tl.to(sheet.name.children, { yPercent: -104, duration: 0.24, stagger: 0.04, ease: 'power3.in' }, at);
      tl.to(sheet.rest, { opacity: 0, duration: 0.12, ease: 'none' }, at);
      tl.set(sheet.el, { visibility: 'hidden' }, at + 0.3);
    };
    const hit = (at, hard = 1) => {
      tl.to(state, { hit: hard, duration: 0.03, ease: 'none' }, at);
      tl.to(state, { hit: 0, duration: 0.12, ease: 'power3.out' }, at + 0.03);
    };
    const tap = (at, hard) => tl.to(state, { tap: hard, duration: 0.03, ease: 'none' }, at).to(state, { tap: 0, duration: 0.12, ease: 'power3.out' }, at + 0.03);
    // The part comes on in red, and goes white once it belongs to the car.
    const hot = (part, from, until) => {
      tl.set(state, { [`${part}Hot`]: 1 }, from);
      tl.to(state, { [`${part}Hot`]: 0, duration: 0.3, ease: 'none' }, until);
    };

    gsap.set(state, flat);

    /* Stock */
    tl.set(parts.opening.el, { visibility: 'visible' }, 0);
    hide(parts.opening, 0.45);

    /* KAZE: the old bumper falls off, the new one arrives */
    let at = 0.6;
    cut(shot(-1.98, 0.4, 0.2, 2.1, 0.95, -0.98, 0.1, 34), at);
    show(parts.bumper, at + 0.4);
    hot('bumper', at + 0.5, at + 3.1 + BROWSE);
    at += BROWSE;
    tl.to(state, { bumper: 0.42, duration: 0.45, ease: 'none' }, at + 0.95);
    tl.to(state, { bumper: 1, duration: 0.5, ease: 'none' }, at + 1.4);
    hit(at + 1.89);
    landed.bumper = at + 2.19;
    tl.to(state, { az: -1.2, el: 0.05, duration: 0.8 }, at + 2.25);
    at += 3.05;
    hide(parts.bumper, at - 0.05);
    cut(whole(-0.7, 0.12), at);
    at += 1.15;

    /* UZU: the hood lifts, the small turbo leaves, the big one drops in */
    cut(shot(-1.5, 0.64, 0.1, 1.75, 1.0, -0.72, 0.74, 32), at);
    show(parts.turbo, at + 0.4);
    hot('turbo', at, at + 3.2 + BROWSE);
    tl.to(state, { lid: 3, duration: 0.5, ease: 'power2.in' }, at + 0.75);
    at += BROWSE;
    tl.to(state, { turbo: 0.42, duration: 0.35, ease: 'none' }, at + 1.3);
    tl.to(state, { turbo: 1, duration: 0.5, ease: 'none' }, at + 1.65);
    hit(at + 2.14);
    landed.turbo = at + 2.44;
    tl.to(state, { az: -0.95, duration: 0.7 }, at + 2.5);
    at += 3.2;
    hide(parts.turbo, at - 0.05);

    /* KURO: the lid goes on, and it is not the old one */
    cut(shot(-1.42, 0.72, 0, 2.5, 1.15, -0.62, 0.55, 32), at);
    show(parts.hood, at + 0.4);
    hot('hood', at, at + 2.7 + BROWSE);
    at += BROWSE;
    tl.set(state, { hood: 0.42, lid: 0 }, at + 0.85);
    tl.to(state, { hood: 1, duration: 0.55, ease: 'none' }, at + 0.87);
    hit(at + 1.41);
    landed.hood = at + 1.71;
    tl.to(state, { az: -0.95, duration: 0.85 }, at + 1.75);
    at += 2.75;
    hide(parts.hood, at - 0.05);

    /* HABA: from above, then down to the rivets */
    cut(shot(0, 0.5, 0.1, 4.7, 2.1, -0.18, 1.12), at);
    show(parts.fenders, at + 0.4);
    hot('fenders', at, at + 3.6 + BROWSE);
    at += BROWSE;
    tl.to(state, { fenders: 0.55, duration: 0.5, ease: 'none' }, at + 0.95);
    hit(at + 1.25, 0.6);
    cut(raised(shot(-1.3, 0.5, 0.85, 1.35, 0.95, -0.42, 0.3)), at + 1.55, 0.7);
    tl.to(state, { fenders: 1, duration: 1, ease: 'none' }, at + 2.15);
    for (let i = 0; i < RIVETS; i++) tap(at + 2.33 + i * 0.222, 0.25);
    landed.fenders = at + 3.2;
    at += 3.6;
    hide(parts.fenders, at - 0.05);
    cut(whole(-0.48, 0.2), at);
    at += 1.1;

    /* SEN: along the sill */
    cut(shot(-0.12, 0.42, 0.85, 3.1, 0.9, -0.62, 0.07, 34), at);
    show(parts.skirts, at + 0.4);
    hot('skirts', at, at + 2.7 + BROWSE);
    at += BROWSE;
    tl.to(state, { skirts: 1, duration: 0.55, ease: 'none' }, at + 0.95);
    hit(at + 1.49);
    landed.skirts = at + 1.79;
    tl.to(state, { az: 0.3, duration: 0.9 }, at + 1.8);
    at += 2.8;
    hide(parts.skirts, at - 0.05);

    /* ONI: spins up, stops dead on the logo */
    cut(raised(shot(-1.34, 0.36, 0.9, 1.15, 0.8, -0.2, 0.03, 34)), at);
    show(parts.wheels, at + 0.4);
    hot('wheels', at + 0.4, at + 3.5 + BROWSE);
    at += BROWSE;
    tl.to(state, { wheels: 0.5, duration: 0.5, ease: 'none' }, at + 0.9);
    tl.to(state, { wheels: 1, duration: 0.45, ease: 'none' }, at + 1.4);
    hit(at + 1.84);
    landed.wheels = at + 3.25;
    tl.to(state, { spin: 5, duration: 1.05, ease: 'power2.inOut' }, at + 1.9);
    hit(at + 2.93, 0.5);
    at += 3.5;
    hide(parts.wheels, at - 0.05);

    /* TETSU: x-ray from the side while it drops. A phone only has room for the front half */
    cut(phone ? { ...flat, tx: -1.15, ty: 0.55, size: fit(2.3, 1.2) } : flat, at);
    tl.set(state, { aside: 1 }, at + 0.4);
    tl.to(state, { ghost: 1, duration: 0.4, ease: 'none' }, at + 0.35);
    show(parts.coilovers, at + 0.4);
    hot('coilovers', at, at + 2.7 + BROWSE);
    at += BROWSE;
    tl.to(state, { coilovers: 1, duration: 0.7, ease: 'none' }, at + 1.05);
    hit(at + 1.5);
    landed.coilovers = at + 1.9;
    tl.to(state, { ghost: 0, duration: 0.45, ease: 'none' }, at + 2.35);
    at += 2.9;
    tl.set(state, { aside: 0 }, at - 0.1);
    hide(parts.coilovers, at - 0.05);

    /* KIBA: from the ground, straight at the fins */
    cut(shot(2.2, 0.42, 0, 2.3, 0.98, 1.22, 0.0, 34), at);
    show(parts.diffuser, at + 0.4);
    hot('diffuser', at, at + 2.65 + BROWSE);
    at += BROWSE;
    tl.to(state, { diffuser: 1, duration: 0.55, ease: 'none' }, at + 0.95);
    hit(at + 1.49);
    landed.diffuser = at + 1.79;
    tl.to(state, { az: 1.72, duration: 0.85 }, at + 1.75);
    at += 2.75;
    hide(parts.diffuser, at - 0.05);

    /* HANE: low, from behind */
    cut({ ...raised(shot(1.95, 1.0, 0, 2.8, 1.25, 2.42, 0.0, 34)), sx: phone ? 0 : 0.05 }, at, 0.95);
    show(parts.wing, at + 0.6);
    hot('wing', at, at + 3 + BROWSE);
    at += BROWSE;
    tl.to(state, { wing: 0.42, duration: 0.4, ease: 'none' }, at + 1.05);
    tl.to(state, { wing: 1, duration: 0.5, ease: 'none' }, at + 1.5);
    hit(at + 1.99);
    landed.wing = at + 2.29;
    tl.to(state, { az: 1.98, duration: 0.75, el: 0.03 }, at + 2.3);
    at += 3.1;
    hide(parts.wing, at - 0.05);

    /* RAI: one bang per lift of the throttle */
    cut({ ...shot(2.36, 0.42, 0.5, 1.75, 0.8, 0.62, 0.06, 34), sx: phone ? 0 : 0.1 }, at);
    show(parts.exhaust, at + 0.4);
    hot('exhaust', at, at + 3.15 + BROWSE);
    at += BROWSE;
    tl.to(state, { exhaust: 0.42, duration: 0.35, ease: 'none' }, at + 0.95);
    tl.to(state, { exhaust: 1, duration: 0.45, ease: 'none' }, at + 1.35);
    hit(at + 1.79);
    landed.exhaust = at + 2.09;
    for (const [when, big] of [[2.3, 1], [2.62, 0.55]]) {
      tl.to(state, { flare: big, duration: 0.05, ease: 'none' }, at + when);
      hit(at + when, big * 0.5);
      tl.to(state, { flare: 0, duration: 0.14, ease: 'power2.in' }, at + when + 0.12);
    }
    at += 3.15;
    hide(parts.exhaust, at - 0.05);

    /* Finished: before and after, then the lights go out */
    cut(flat, at, 0.95);
    show(parts.finish, at + 0.6);
    tl.to(state, { outline: 1, duration: 0.9, ease: 'none' }, at + 0.95);
    at += 2.5;
    hide(parts.finish, at - 0.05);
    tl.to(state, { outline: 0, duration: 0.35, ease: 'none' }, at);
    cut({ ...whole(-0.86, 0.05), sy: phone ? 0 : -0.02 }, at + 0.1, 1);
    tl.to(state, { dark: 1, duration: 0.3, ease: 'none' }, at + 0.45);
    tl.fromTo(root, { '--dark': 0 }, { '--dark': 1, duration: 0.3, ease: 'none' }, at + 0.45);
    // Two flickers, then on.
    for (const [when, level] of [[1.3, 0.7], [1.36, 0.1], [1.44, 1]]) tl.to(state, { lights: level, duration: 0.04, ease: 'none' }, at + when);
    tl.to(state, { az: -1.06, duration: 1.2 }, at + 1.7);
    at += 3;

    /* The visitor's turn */
    tl.to(state, { lights: 0, duration: 0.15, ease: 'none' }, at);
    tl.to(state, { dark: 0, duration: 0.3, ease: 'none' }, at + 0.1);
    tl.to(root, { '--dark': 0, duration: 0.3, ease: 'none' }, at + 0.1);
    cut({ ...whole(-0.62, 0.15), size: fit(5.2, 2.3), sy: phone ? 0.03 : -0.01 }, at + 0.1, 0.9);
    show(parts.build, at + 0.7);
    tl.to({}, { duration: 0.4 }, at + 1.3);

    length = tl.duration();
    parts.journey.style.height = `calc(${tl.duration() * PACE + 1} * var(--screen))`;
    ScrollTrigger.create({ trigger: parts.journey, start: 'top top', end: 'bottom bottom', scrub: 0.7, animation: tl });
  }

  // Every name is as big as the screen allows.
  function fitNames() {
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    const edge = parts.opening.name.offsetLeft * 2;
    for (const { name } of parts.sheets) {
      name.style.fontSize = '100px';
      const words = [...name.children].map((line) => line.offsetWidth);
      const widest = layout.phone ? Math.max(...words) : words.reduce((sum, word) => sum + word + 17, -17);
      const rows = layout.phone ? name.children.length : 1;
      name.style.fontSize = `${Math.min(((w - edge) / widest) * 100, (h * (layout.phone ? 0.3 : 0.44)) / rows / 0.78)}px`;
    }
  }
  fitNames();
  let directed = gsap.context(direct);
  gsap.to(intro, { draw: 1, duration: 2, ease: 'power1.inOut', delay: 0.2 });

  /* Choosing: at its stop, or at the end, where a part can also go back to stock */
  const finished = () => parts.build.el.style.visibility === 'visible';
  const chosen = Object.fromEntries(PARTS.map((part) => [part, 1])); // -1 is stock
  const swaps = {};
  function choose(part, model) {
    if (model === chosen[part]) return;
    const rest = REST[part];
    const gone = state[part] * own[part] <= rest;
    chosen[part] = model;
    parts[part].show(model);
    if (part === 'fenders' && model >= 0) showWidth();
    swaps[part]?.kill();
    const swap = (swaps[part] = gsap.timeline({ defaults: { ease: 'none' } }));
    const settle = () => { if (model >= 0) pick[part] = model; };
    // Not on the car yet: it will come on by itself.
    if (state[part] <= rest) return void settle();
    // The turbo is under the hood, so that has to lift first.
    const lift = part === 'turbo' && finished();
    if (lift) swap.to(hand, { lid: 1, duration: 0.4, ease: 'power2.inOut' });
    if (model < 0) swap.to(own, { [part]: 0, duration: 0.6 });
    else {
      if (!gone) swap.to(own, { [part]: rest, duration: 0.3 });
      swap.call(settle).set(ownHot, { [part]: 1 }).to(own, { [part]: 1, duration: gone ? 0.75 : 0.45 });
      swap.to(state, { hit: 0.8, duration: 0.03 }).to(state, { hit: 0, duration: 0.25, ease: 'power3.out' });
      if (part === 'exhaust') swap.to(hand, { flare: 0.9, duration: 0.05 }, '-=0.1').to(hand, { flare: 0, duration: 0.2, ease: 'power2.in' }, '+=0.1');
      swap.to(ownHot, { [part]: 0, duration: 0.4 }, '+=0.25');
    }
    if (lift) swap.to(hand, { lid: 0, duration: 0.4, ease: 'power2.inOut' }, '-=0.3');
    else if (hand.lid) swap.to(hand, { lid: 0, duration: 0.3 }, 0);
  }
  // Setting up a part also bolts it on: the page scrolls to where that has happened.
  const fetch = (part) => {
    if (state[part] < 1 && !finished()) lenis.scrollTo((landed[part] / length) * (root.scrollHeight - innerHeight), { duration: 1.5, easing: (t) => 0.5 - Math.cos(Math.PI * t) / 2 });
  };
  function showWidth() {
    parts.dials.width.show(dial.width, `+${Math.round(flareWidth(Math.max(0, chosen.fenders), dial.width) * 1000)} mm`);
  }
  let open = null;
  const openPanel = (part) => {
    if (part === open) return;
    const last = open;
    open = part;
    parts.build.el.classList.toggle('open', !!part);
    if (last) parts.panels[last].box.hidden = true;
    if (part) {
      parts.panels[part].box.hidden = false;
      parts.panels[part].close.focus({ preventScroll: true });
    } else if (finished()) parts.switches[last].focus({ preventScroll: true });
  };
  for (const part of PARTS) {
    for (const { inputs } of [parts.stops[part], parts.panels[part]]) {
      for (const [model, input] of Object.entries(inputs)) input.addEventListener('click', () => {
        choose(part, Number(model));
        fetch(part);
      });
    }
    parts.switches[part].addEventListener('click', () => openPanel(part));
    parts.panels[part].close.addEventListener('click', () => openPanel(null));
  }
  for (const [name, { part, start, ranges, show }] of Object.entries(parts.dials)) {
    dial[name] = start;
    for (const range of ranges) range.addEventListener('input', () => {
      dial[name] = Number(range.value);
      if (name === 'width') showWidth();
      else show(dial[name]);
      if (part === 'coilovers') hand.look = name === 'tilt' ? 1 : 0;
      // A slider for something that is not on the car has nothing to move.
      if (chosen[part] < 0) choose(part, pick[part]);
      fetch(part);
    });
  }
  showWidth();

  /* Turning the car at the end, by dragging or with the arrow keys */
  const drag = { x: null, wish: 0 };
  addEventListener('pointerdown', (event) => {
    if (finished() && !event.target.closest('button, label, .panel')) drag.x = event.clientX;
  });
  addEventListener('pointermove', (event) => {
    if (drag.x === null) return;
    drag.wish -= ((event.clientX - drag.x) / Math.min(innerWidth, 900)) * 4;
    drag.x = event.clientX;
  });
  for (const end of ['pointerup', 'pointercancel']) addEventListener(end, () => (drag.x = null));
  addEventListener('keydown', (event) => {
    const way = { ArrowLeft: 1, ArrowRight: -1 }[event.key];
    if (event.key === 'Escape') openPanel(null);
    if (way && finished() && !event.target.closest?.('input')) drag.wish += way * 0.3;
  });

  let size = `${canvas.clientWidth}x${canvas.clientHeight}`;
  let progress = 0;
  let beside = 0;

  // One clock drives scrolling, timelines and rendering.
  const lenis = new Lenis({ lerp: 0.1, autoRaf: false });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.lagSmoothing(0);
  gsap.ticker.add((time, delta) => {
    // Remembered every frame: by the time a rotation is reported, the page has already changed height.
    if (`${canvas.clientWidth}x${canvas.clientHeight}` === size) progress = scrollY / Math.max(1, root.scrollHeight - innerHeight);
    lenis.raf(time * 1000);
    const dt = Math.min(delta / 1000, 0.25);
    const free = finished();
    root.classList.toggle('turning', free);
    // Scrolling back unwinds to the nearest full turn, and puts every part back.
    if (!free) {
      drag.wish = Math.round(drag.wish / (Math.PI * 2)) * Math.PI * 2;
      openPanel(null);
      for (const part of PARTS) if (chosen[part] < 0) choose(part, pick[part]);
    }
    // Leaving the coilovers puts the camera back at the side for next time.
    if (beside && !state.aside) hand.look = 0;
    beside = state.aside;
    hand.turn += (drag.wish - hand.turn) * (1 - Math.exp(-dt * 7));
    if (!free && Math.abs(hand.turn - drag.wish) < 0.001) hand.turn = drag.wish = 0;
    world.render(time, dt);
  });

  // The framing depends on the screen shape, so rebuild it at the same place in the tour.
  new ResizeObserver(() => {
    const next = `${canvas.clientWidth}x${canvas.clientHeight}`;
    if (next === size) return;
    size = next;
    directed.revert();
    Object.assign(state, initialState());
    world.resize();
    fitNames();
    directed = gsap.context(direct);
    ScrollTrigger.refresh();
    lenis.resize();
    lenis.scrollTo(progress * (root.scrollHeight - innerHeight), { immediate: true, force: true });
  }).observe(canvas);

  canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
  parts.again.addEventListener('click', () => lenis.scrollTo(0, { duration: 4, easing: (t) => 0.5 - Math.cos(Math.PI * t) / 2 }));
}
