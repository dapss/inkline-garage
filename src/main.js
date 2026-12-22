import '@fontsource-variable/saira/wdth.css';
import './style.css';
import content from './content.js';
import { logoSvg } from './logos.js';

const el = (tag, className, ...children) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
};
const logo = (name) => {
  const node = el('span', `logo ${name}`);
  node.innerHTML = logoSvg(name);
  return node;
};

function build() {
  const sheets = [];
  // One screen: a name as big as it gets, and at the foot whatever else there is to say.
  const sheet = (tag, words, ...foot) => {
    const name = el(tag, 'name', ...words.map((text) => el('span', 'line', el('span', '', text))));
    name.setAttribute('aria-label', words.join(' '));
    const box = el('div', 'foot', ...foot);
    const made = { el: el('section', 'sheet', name, box), name, rest: foot };
    sheets.push(made);
    return made;
  };
  const parts = { sheets, stops: {}, panels: {}, switches: {}, dials: {}, opening: sheet('h1', content.title, el('p', '', content.opening)) };
  // Everything you can set on a part. It is made twice: for its stop, and for the last screen.
  const controls = (part, { name, models, sliders = {} }, last) => {
    const box = el('div', 'controls');
    const inputs = {}; // by model, with -1 for stock
    if (models) {
      const labels = [-1, 0, 1, 2].map((model) => {
        inputs[model] = Object.assign(el('input'), { type: 'radio', name: last ? `${part}-build` : part, value: model });
        return el('label', 'option', inputs[model], el('b', '', model < 0 ? '00' : `0${model + 1}`), el('span', '', model < 0 ? content.stock : models[model][0]));
      });
      const options = el('div', 'options', ...labels);
      options.setAttribute('role', 'radiogroup');
      options.setAttribute('aria-label', name.join(' '));
      box.append(options);
    }
    for (const [dial, { label, from, to, step, start }] of Object.entries(sliders)) {
      const range = Object.assign(el('input', 'range'), { type: 'range', min: from, max: to, step, value: start });
      const output = el('output');
      box.append(el('label', 'slider', el('span', '', label), output, range));
      (parts.dials[dial] ??= { part, start, ranges: [], outputs: [] }).ranges.push(range);
      parts.dials[dial].outputs.push(output);
    }
    return { el: box, inputs };
  };
  for (const [part, spec] of Object.entries(content.parts)) {
    const { name, brand, means, models, sliders = {} } = spec;
    const title = name.join(' ');
    const text = el('p', '', models?.[1][1] ?? spec.text);
    const stop = (parts.stops[part] = controls(part, spec, false));
    parts[part] = sheet('h2', name, text, stop.el, el('div', 'brand', logo(brand), el('span', '', means)));
    parts[part].controls = stop.el;

    const now = el('span', 'now');
    const button = el('button', 'switch', el('i', '', ...(models ? [el('i'), el('i'), el('i')] : [])), logo(brand), el('span', 'part', title), now);
    button.type = 'button';
    parts.switches[part] = button;
    const panel = (parts.panels[part] = controls(part, spec, true));
    panel.close = Object.assign(el('button', 'close', content.build.all), { type: 'button' });
    panel.box = el('div', 'panel', el('div', 'which', logo(brand), el('span', '', title), panel.close), panel.el);
    panel.box.hidden = true;
    const label = (words) => {
      now.textContent = words;
      button.setAttribute('aria-label', `${title}: ${words}`);
    };
    // `model` is 0 to 2, or -1 for the part the car came with.
    parts[part].show = (model) => {
      if (!models) return;
      label(model < 0 ? content.stock : `0${model + 1} ${models[model][0]}`);
      button.dataset.model = model;
      panel.inputs[model].checked = true;
      stop.inputs[model].checked = true;
      text.textContent = model < 0 ? content.keep : models[model][1];
    };
    parts[part].show(1);
    for (const [dial, { unit = '', from, to, start }] of Object.entries(sliders)) {
      const { ranges, outputs } = parts.dials[dial];
      parts.dials[dial].show = (value, words = `${value}${unit}`) => {
        ranges.forEach((range) => {
          range.value = value;
          range.style.setProperty('--at', (value - from) / (to - from));
          range.setAttribute('aria-valuetext', words);
        });
        outputs.forEach((output) => (output.textContent = words));
        if (models) return;
        // A part with only sliders is known by the first one that is not at zero.
        const used = Object.entries(sliders).map(([name, spec]) => ({ ...spec, value: Number(parts.dials[name].ranges[0].value) })).find((spec) => spec.value > 0);
        label(used ? `${used.sign ?? ''}${used.value}${used.unit}` : content.stock);
        button.dataset.level = used ? 'on' : 'off';
        button.style.setProperty('--at', used ? used.value / used.to : 0);
      };
      parts.dials[dial].show(start);
    }
  }
  parts.finish = sheet('h2', content.finish.name, el('p', '', content.finish.text));
  parts.again = el('button', 'again', content.again);
  parts.again.type = 'button';
  parts.build = sheet('h2', content.build.name, el('div', 'hint', el('p', '', content.build.text), parts.again), el('div', 'garage', el('div', 'switches', ...Object.values(parts.switches)), ...Object.values(parts.panels).map((panel) => panel.box)));
  parts.build.el.classList.add('build');
  // Where you are in the tour, and a way to skip ahead.
  const places = [content.title, ...Object.values(content.parts).map(({ name }) => name), content.finish.name, content.night, content.build.name];
  parts.ticks = places.map((words) => {
    const tick = Object.assign(el('button', 'tick'), { type: 'button' });
    tick.setAttribute('aria-label', words.join(' '));
    tick.title = words.join(' ');
    return tick;
  });
  const ticks = el('nav', 'ticks', ...parts.ticks);
  ticks.setAttribute('aria-label', content.stops);
  parts.journey = el('div', 'journey', ...sheets.map((made) => made.el));
  document.getElementById('app').append(parts.journey, ticks);
  return parts;
}

const hasWebGL = () => {
  try {
    return !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
};

async function start() {
  const parts = build();
  const root = document.documentElement;
  // Without 3D: the same words, with a picture of the finished car.
  const showPlain = () => {
    root.classList.add('plain');
    const picture = el('img', 'still');
    Object.assign(picture, { src: './car.webp', alt: 'Ink drawing of a low white coupe with a flat square face, a black hood with two slim vents, wide smooth fenders, a front bumper with one wide mouth and a low rear wing.', width: 1600, height: 900 });
    parts.opening.el.after(picture);
  };
  if (new URLSearchParams(location.search).has('plain') || matchMedia('(prefers-reduced-motion: reduce)').matches || !hasWebGL()) {
    showPlain();
  } else {
    try {
      const { prepare } = await import('./journey.js');
      await document.fonts.load('900 100px "Saira Variable"');
      (await prepare(parts))();
    } catch (error) {
      console.error(error);
      root.classList.remove('cinema');
      document.querySelector('.scene')?.remove();
      showPlain();
    }
  }
  document.body.classList.add('ready');
}

start();
