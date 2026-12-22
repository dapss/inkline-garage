import gsap from 'gsap';
import { PARTS, REST, flareWidth } from './car.js';
import { loadLogos } from './logos.js';
import { createWorld, initialState } from './world.js';

// Seconds per unit of the tour. Raise it for slower moves between stops.
const PACE = 1.1;
export const STOPS = ['opening', ...PARTS, 'finish', 'night', 'build'];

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
  const { state, layout, intro, hand, own, on, pick, dial, ownHot } = world;
  const root = document.documentElement;
  let stop = 0;
  const at = {}; // the moment in the tour at which each stop is reached

  function direct() {
    const { phone, fit } = layout;
    const tl = gsap.timeline({ paused: true, defaults: { ease: 'sine.inOut' } });
    const shot = (tx, ty, tz, w, h, az, el, fov = 30) => ({ tx, ty, tz, size: fit(w, h), az, el, fov, sx: 0, sy: phone ? -0.035 : -0.1 });
    // Where there is a slider, the picture moves up to make room for it.
    const raised = (framing) => ({ ...framing, sy: phone ? 0.01 : 0 });
    const whole = (az, el) => shot(0, 0.56, 0, 4.7, 1.55, az, el);
    const flat = shot(0.06, 0.6, 0, 5.3, 1.6, 0, 0, 8);
    const glide = (to, when, duration = 0.95) => tl.to(state, { ...to, duration, ease: 'power2.inOut' }, when);
    const show = (sheet, when) => {
      tl.set(sheet.el, { visibility: 'visible' }, when);
      tl.fromTo(sheet.name.children, { yPercent: 104 }, { yPercent: 0, duration: 0.4, stagger: 0.07, ease: 'expo.out' }, when);
      const words = sheet.rest.filter((el) => el !== sheet.controls);
      if (words.length) tl.fromTo(words, { opacity: 0 }, { opacity: 1, duration: 0.2, stagger: 0.07, ease: 'none' }, when + 0.2);
      // Only once the camera is there: whatever you can see, you can use.
      if (sheet.controls) tl.fromTo(sheet.controls, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.12, ease: 'none' }, when + 0.4);
    };
    const hide = (sheet, when) => {
      tl.to(sheet.name.children, { yPercent: -104, duration: 0.24, stagger: 0.04, ease: 'power3.in' }, when);
      tl.to(sheet.rest, { autoAlpha: 0, duration: 0.12, ease: 'none' }, when);
      tl.set(sheet.el, { visibility: 'hidden' }, when + 0.3);
    };

    gsap.set(state, flat);
    tl.set(parts.opening.el, { visibility: 'visible' }, 0);
    at.opening = 0.01;
    let now = 0.05;
    let last = parts.opening;
    // Leaves one stop for the next. The two overlap a little, so it is one movement.
    const travel = (name, framing, { via } = {}) => {
      hide(last, now);
      if (via) {
        glide(via, now, 0.8);
        now += 0.8;
      }
      glide(framing, now);
      last = parts[name];
      show(last, now + 0.45);
      if (PARTS.includes(name)) tl.set(state, { [`${name}Hot`]: 1 }, now + 0.35);
      at[name] = now + 1;
      now += 1.05;
      // Red while it is being shown, white once it belongs to the car.
      if (PARTS.includes(name)) tl.to(state, { [`${name}Hot`]: 0, duration: 0.3, ease: 'none' }, now);
      return at[name];
    };

    travel('bumper', shot(-1.98, 0.4, 0.2, 2.1, 0.95, -0.98, 0.1, 34));
    // The hood comes off for the turbo, and stays off until there is another one.
    travel('turbo', shot(-1.5, 0.64, 0.1, 1.75, 1.0, -0.72, 0.74, 32), { via: whole(-0.7, 0.12) });
    tl.to(state, { lid: 3, duration: 0.55, ease: 'power2.in' }, at.turbo - 0.65);
    travel('hood', shot(-1.42, 0.72, 0, 2.5, 1.15, -0.62, 0.55, 32));
    tl.set(state, { lid: 0 }, now);
    travel('fenders', raised(shot(-1.3, 0.5, 0.85, 1.35, 0.95, -0.42, 0.3)));
    travel('skirts', shot(-0.12, 0.42, 0.85, 3.1, 0.9, -0.62, 0.07, 34), { via: whole(-0.48, 0.2) });
    travel('wheels', raised(shot(-1.34, 0.36, 0.9, 1.15, 0.8, -0.2, 0.03, 34)));
    // X-ray from the side. A phone only has room for the front half.
    travel('coilovers', phone ? { ...flat, tx: -1.15, ty: 0.55, size: fit(2.3, 1.2) } : flat);
    tl.set(state, { aside: 1 }, at.coilovers - 0.3);
    tl.to(state, { ghost: 1, duration: 0.45, ease: 'none' }, at.coilovers - 0.5);
    tl.set(state, { aside: 0 }, now);
    tl.to(state, { ghost: 0, duration: 0.45, ease: 'none' }, now);
    travel('diffuser', shot(2.2, 0.42, 0, 2.3, 0.98, 1.22, 0.0, 34));
    travel('wing', { ...raised(shot(1.95, 1.0, 0, 2.8, 1.25, 2.42, 0.0, 34)), sx: phone ? 0 : 0.05 });
    travel('exhaust', { ...shot(2.36, 0.42, 0.5, 1.75, 0.8, 0.62, 0.06, 34), sx: phone ? 0 : 0.1 });

    /* Finished: before and after */
    travel('finish', flat);
    tl.to(state, { outline: 1, duration: 0.9, ease: 'none' }, at.finish - 0.15);
    at.finish += 0.8;
    now = at.finish + 0.05;

    /* Then the lights go out, and two flickers later the car's own come on */
    hide(last, now);
    tl.to(state, { outline: 0, duration: 0.35, ease: 'none' }, now);
    glide({ ...whole(-1.0, 0.05), sy: phone ? 0 : -0.02 }, now, 1.3);
    tl.to(state, { dark: 1, duration: 0.35, ease: 'none' }, now + 0.35);
    tl.fromTo(root, { '--dark': 0 }, { '--dark': 1, duration: 0.35, ease: 'none' }, now + 0.35);
    for (const [when, level] of [[1.2, 0.7], [1.28, 0.1], [1.38, 1]]) tl.to(state, { lights: level, duration: 0.05, ease: 'none' }, now + when);
    at.night = now + 1.5;
    now = at.night + 0.05;

    /* The visitor's turn */
    tl.to(state, { lights: 0, duration: 0.15, ease: 'none' }, now);
    tl.to(state, { dark: 0, duration: 0.35, ease: 'none' }, now + 0.1);
    tl.to(root, { '--dark': 0, duration: 0.35, ease: 'none' }, now + 0.1);
    glide({ ...whole(-0.62, 0.15), size: fit(5.2, 2.3), sy: phone ? 0.03 : -0.01 }, now + 0.05, 1);
    show(parts.build, now + 0.6);
    at.build = now + 1.2;
    tl.to({}, { duration: 0.05 }, at.build);
    return tl;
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
  let tour;
  let directed = gsap.context(() => { tour = direct(); });
  tour.time(at.opening);
  gsap.to(intro, { draw: 1, duration: 2, ease: 'power1.inOut', delay: 0.2 });

  /* Choosing: at its stop, or at the end. What is lit is what is on the car, so it all starts out stock */
  const finished = () => parts.build.el.style.visibility === 'visible';
  const chosen = Object.fromEntries(PARTS.map((part) => [part, -1])); // -1 is stock
  const swaps = {};
  function choose(part, model) {
    if (model === chosen[part]) return;
    const rest = REST[part];
    const gone = on[part] * own[part] <= rest;
    chosen[part] = model;
    parts[part].show(model);
    if (part === 'fenders' && model >= 0) showWidth();
    swaps[part]?.kill();
    const swap = (swaps[part] = gsap.timeline({ defaults: { ease: 'none' } }));
    const settle = () => { if (model >= 0) pick[part] = model; };
    // Not on the car yet, so there is nothing to swap.
    if (on[part] <= rest) {
      if (model >= 0) return void settle();
      // Changed their mind while it was still on its way.
      halt(part);
      on[part] = 0;
      return;
    }
    // The turbo is under the hood, so that has to lift first.
    const lift = part === 'turbo' && finished();
    if (lift) swap.to(hand, { lid: 1, duration: 0.4, ease: 'power2.inOut' });
    if (model < 0) swap.to(own, { [part]: 0, duration: 0.6 });
    else {
      if (!gone) swap.to(own, { [part]: rest, duration: 0.3 });
      swap.call(settle).set(ownHot, { [part]: 1 }).to(own, { [part]: 1, duration: gone ? 0.75 : 0.45 });
      swap.to(hand, { hit: 0.8, duration: 0.03 }).to(hand, { hit: 0, duration: 0.25, ease: 'power3.out' });
      if (part === 'exhaust') swap.to(hand, { flare: 0.9, duration: 0.05 }, '-=0.1').to(hand, { flare: 0, duration: 0.2, ease: 'power2.in' }, '+=0.1');
      swap.to(ownHot, { [part]: 0, duration: 0.4 }, '+=0.25');
    }
    if (lift) swap.to(hand, { lid: 0, duration: 0.4, ease: 'power2.inOut' }, '-=0.3');
    else if (hand.lid) swap.to(hand, { lid: 0, duration: 0.3 }, 0);
  }
  /* Choosing or setting up a part bolts it on there and then */
  const arrivals = {};
  const coming = (part) => arrivals[part]?.data === 'coming';
  function halt(part) {
    arrivals[part]?.kill();
    delete arrivals[part];
  }
  function bolt(part) {
    if (part !== STOPS[stop] || on[part] >= 1 || coming(part)) return;
    halt(part);
    // The engine is open at the hood's stop, so there is no old one to take off.
    if (part === 'hood') {
      on.hood = Math.max(on.hood, REST.hood);
      hand.shut = 1;
    }
    const arrival = (arrivals[part] = gsap.timeline({ defaults: { ease: 'none' }, data: 'coming', onComplete: () => (arrival.data = '') }));
    if (on[part] < REST[part]) arrival.to(on, { [part]: REST[part], duration: part === 'wheels' ? 0.4 : 0.3 });
    arrival.to(on, { [part]: 1, duration: part === 'fenders' ? 0.8 : 0.5 });
    arrival.to(hand, { hit: 1, duration: 0.03 }).to(hand, { hit: 0, duration: 0.25, ease: 'power3.out' });
    if (part === 'wheels') arrival.to(hand, { spin: 3, duration: 0.9, ease: 'power2.inOut' }, '<').set(hand, { spin: 0 });
    // One bang per lift of the throttle.
    if (part === 'exhaust') for (const big of [0.9, 0.5]) arrival.to(hand, { flare: big, duration: 0.05 }, big > 0.6 ? '<' : '+=0.1').to(hand, { flare: 0, duration: 0.2, ease: 'power2.in' }, '+=0.1');
  }
  // Stock counts as fitted too: the place is taken, by the part that was there all along.
  function keepStock(part) {
    if (part !== STOPS[stop] || on[part] > 0) return;
    Object.assign(own, { [part]: 0 });
    on[part] = 1;
    if (part !== 'hood') return;
    // The hood was off for the turbo, so it has to come back.
    halt(part);
    const arrival = (arrivals.hood = gsap.timeline({ defaults: { ease: 'none' }, data: 'coming', onComplete: () => (arrival.data = '') }));
    arrival.to(hand, { shut: 1, duration: 0.55, ease: 'power2.out' }).to(hand, { hit: 0.6, duration: 0.03 }).to(hand, { hit: 0, duration: 0.25, ease: 'power3.out' });
  }
  function toStock(part) {
    halt(part);
    swaps[part]?.kill();
    Object.assign(hand, { hit: 0, spin: 0, flare: 0, lid: 0 });
    Object.assign(ownHot, { [part]: 0 });
    on[part] *= own[part];
    own[part] = 1;
    chosen[part] = -1;
    parts[part].show(-1);
    for (const [name, { part: whose, start, show }] of Object.entries(parts.dials)) {
      if (whose !== part) continue;
      show((dial[name] = start));
      if (name === 'width') showWidth();
    }
  }
  function takeOff(part) {
    toStock(part);
    const off = (arrivals[part] = gsap.timeline({ defaults: { ease: 'none' } }));
    if (on[part]) off.to(on, { [part]: part === 'hood' ? REST.hood : 0, duration: 0.35 }).set(on, { [part]: 0 });
    else if (part === 'hood') off.to(hand, { shut: 0, duration: 0.45, ease: 'power2.in' });
    if (part === 'hood') off.set(hand, { shut: 0 });
  }

  /* The tour: one scroll, one stop */
  const head = { time: 0, fade: 1 };
  let trip = null;
  const moving = () => !!trip?.isActive();
  let rested = 0; // when the last trip ended
  function arrive(next) {
    stop = next;
    parts.ticks.forEach((tick, i) => {
      tick.classList.toggle('done', i < stop);
      if (i === stop) tick.setAttribute('aria-current', 'step');
      else tick.removeAttribute('aria-current');
    });
  }
  arrive(0);
  function go(next) {
    if (moving() || next === stop || next < 0 || next >= STOPS.length) return;
    const from = STOPS[stop];
    const play = (time) => tour.time((head.time = time));
    trip = gsap.timeline({ onComplete: () => (rested = performance.now()) });
    if (Math.abs(next - stop) > 1) {
      // Further than the next stop: a cut, with everything on the car that should be.
      const fade = () => (canvas.style.opacity = parts.journey.style.opacity = head.fade);
      trip.to(head, { fade: 0, duration: 0.2, ease: 'none', onUpdate: fade });
      trip.call(() => {
        PARTS.forEach((part, i) => {
          const keep = i + 1 < next || (i + 1 === next && on[part] > 0);
          if (!keep) {
            toStock(part);
            on[part] = 0;
          } else {
            halt(part);
            swaps[part]?.kill();
            Object.assign(ownHot, { [part]: 0 });
            on[part] = 1;
            own[part] = chosen[part] < 0 ? 0 : 1;
            if (chosen[part] >= 0) pick[part] = chosen[part];
          }
          if (part === 'hood') hand.shut = keep ? 1 : 0;
        });
        Object.assign(hand, { hit: 0, spin: 0, flare: 0, lid: 0 });
        arrive(next);
        play(at[STOPS[next]]);
      });
      trip.to(head, { fade: 1, duration: 0.3, ease: 'none', onUpdate: fade });
      return;
    }
    if (next > stop && PARTS.includes(from)) {
      // Nobody chose: it stays stock.
      if (chosen[from] < 0) keepStock(from);
      // Whatever is still on its way lands first.
      if (coming(from)) trip.to({}, { duration: arrivals[from].duration() - arrivals[from].time() + 0.15 });
    }
    trip.call(() => {
      if (next < stop && PARTS.includes(from)) takeOff(from);
      arrive(next);
    });
    const far = Math.abs(at[STOPS[next]] - at[from]);
    trip.to(head, { time: () => at[STOPS[next]], duration: next > stop ? far * PACE : far * PACE * 0.8, ease: 'none', onUpdate: () => play(head.time) });
  }
  const step = (way) => go(stop + way);

  // A wheel or trackpad keeps sending long after the hand has let go. Only a new push counts.
  const push = { last: 0, sum: 0, size: 0, spent: false };
  addEventListener('wheel', (event) => {
    if (event.ctrlKey) return; // zooming
    event.preventDefault();
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    const now = performance.now();
    const delta = event.deltaY * (event.deltaMode === 1 ? 33 : event.deltaMode === 2 ? innerHeight : 1);
    const size = Math.abs(delta);
    const notch = event.deltaMode !== 0 || (size >= 90 && size === push.size);
    // A pause, a harder push, or a push the other way starts a new one.
    if (now - push.last > 160 || (size > push.size * 1.6 + 8 && !moving()) || delta * push.sum < 0) Object.assign(push, { sum: 0, spent: false });
    Object.assign(push, { last: now, size, sum: push.sum + delta });
    if (moving() || now - rested < 150) return void (push.spent = true);
    if (notch && now - rested > 350) push.spent = false;
    if (push.spent || Math.abs(push.sum) < 24) return;
    push.spent = true;
    step(Math.sign(delta));
  }, { passive: false });

  const touch = { x: 0, y: 0, way: '' };
  addEventListener('touchstart', (event) => {
    const [{ clientX, clientY }] = event.touches;
    Object.assign(touch, { x: clientX, y: clientY, way: event.touches.length > 1 || event.target.closest('.range') ? 'none' : '' });
  }, { passive: true });
  addEventListener('touchmove', (event) => {
    if (event.touches.length > 1 || touch.way === 'none') return void (touch.way = 'none');
    if (event.cancelable) event.preventDefault();
    const [x, y] = [event.touches[0].clientX - touch.x, event.touches[0].clientY - touch.y];
    // The first bit of movement settles whether this turns the car or moves on.
    if (!touch.way && Math.hypot(x, y) > 10) touch.way = Math.abs(y) > Math.abs(x) ? 'step' : 'turn';
    if (touch.way !== 'step' || Math.abs(y) < 36) return;
    touch.way = 'spent';
    step(-Math.sign(y));
  }, { passive: false });

  addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.target.closest?.('input')) return;
    if (event.key === ' ' && event.target.closest?.('button')) return;
    const way = { ArrowDown: 1, PageDown: 1, ' ': event.shiftKey ? -1 : 1, ArrowUp: -1, PageUp: -1 }[event.key];
    if (way) step(way);
    else if (event.key === 'Home') go(0);
    else if (event.key === 'End') go(STOPS.length - 1);
    else return;
    event.preventDefault();
  });
  parts.ticks.forEach((tick, i) => tick.addEventListener('click', () => go(i)));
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
        if (chosen[part] < 0) keepStock(part);
        else bolt(part);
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
      // Coilovers have no models: they are stock when nothing is lowered or tilted.
      if (part === 'coilovers') choose(part, dial.height > 0 || dial.tilt > 0 ? 1 : -1);
      if (chosen[part] >= 0) bolt(part);
    });
  }
  showWidth();
  for (const part of PARTS) parts[part].show(-1);

  /* Turning the car at the end, by dragging or with the arrow keys */
  const drag = { x: null, wish: 0 };
  addEventListener('pointerdown', (event) => {
    if (finished() && !event.target.closest('button, label, .panel, .ticks')) drag.x = event.clientX;
  });
  addEventListener('pointermove', (event) => {
    if (drag.x === null || (event.pointerType === 'touch' && touch.way !== 'turn')) return void (drag.x &&= event.clientX);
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
  let beside = 0;

  // One clock drives timelines and rendering.
  gsap.ticker.add((time, delta) => {
    const dt = Math.min(delta / 1000, 0.25);
    const free = finished();
    root.classList.toggle('turning', free);
    // Going back unwinds to the nearest full turn.
    if (!free) {
      drag.wish = Math.round(drag.wish / (Math.PI * 2)) * Math.PI * 2;
      openPanel(null);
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
    trip?.progress(1);
    directed.revert();
    Object.assign(state, initialState());
    world.resize();
    fitNames();
    directed = gsap.context(() => { tour = direct(); });
    tour.time((head.time = at[STOPS[stop]]));
  }).observe(canvas);

  canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
  parts.again.addEventListener('click', () => go(0));
}
