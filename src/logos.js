import * as THREE from 'three';

// Lettering for the car and ten made-up tuning brands. One set of bare letters, bent into a different character for each.
const LETTERS = {
  A: 'M0 100L35 0L70 100M13 68H57', B: 'M0 0H50L66 14V38L54 50L70 62V86L54 100H0ZM0 50H54', E: 'M68 0H0V100H68M0 50H58',
  G: 'M70 0H0V100H70V52H38', H: 'M0 0V100M70 0V100M0 50H70', I: 'M0 0V100', K: 'M0 0V100M68 0L8 52L70 100', L: 'M0 0V100H64', N: 'M0 100V0L70 100V0',
  O: 'M0 0H70V100H0Z', R: 'M0 100V0H66V54H0M30 54L70 100', S: 'M70 0H0V50H70V100H0', T: 'M0 0H70M35 0V100',
  U: 'M0 0V100H70V0', W: 'M0 0L20 100L40 14L60 100L80 0', Z: 'M0 0H66L4 100H70',
};
const WIDTH = { I: 0, W: 80 };

// Scales a letter without scaling its pen.
const scaled = (d, sx, sy) => {
  let x = true;
  return d.replace(/([MLHVZ])|(-?[\d.]+)/g, (all, command, number) => {
    if (command) {
      x = command !== 'V';
      return command;
    }
    const value = (number * (x ? sx : sy)).toFixed(1);
    // After an M or L the numbers alternate between x and y.
    x = !x;
    return `${value} `;
  });
};
function word(text, { sx = 1, sy = 1, gap = 30, pen = 18, own = {} }) {
  let x = pen / 2;
  let out = '';
  for (const letter of text) {
    if (letter === ' ') {
      x += gap * 1.6;
      continue;
    }
    out += `<path transform="translate(${x.toFixed(1)} ${pen / 2})" d="${scaled(own[letter] ?? LETTERS[letter], sx, sy)}"/>`;
    x += (WIDTH[letter] ?? 70) * sx + gap;
  }
  return { out, w: x - gap + pen / 2, h: 100 * sy + pen };
}
const lean = (h, k) => `matrix(1 0 ${-k} 1 ${(h * k).toFixed(1)} 0)`;
const lines = (inner, pen, more = '') => `<g fill="none" stroke="currentColor" stroke-width="${pen}" stroke-linejoin="miter" stroke-miterlimit="6" ${more}>${inner}</g>`;

// Wind: leaning hard, with one clean slice through it.
function kaze() {
  const pen = 24;
  const { out, w, h } = word('KAZE', { gap: 38, pen });
  const k = 0.32;
  return { w: w + h * k + 10, h, art: `<defs><mask id="slice"><rect x="-99" y="-99" width="999" height="999" fill="#fff"/><path d="M-60 76H560V83H-60Z" fill="#000"/></mask></defs><g transform="${lean(h, k)}"><g mask="url(#slice)">${lines(out, pen)}</g></g>` };
}
// Width: as wide as it goes.
function haba() {
  const pen = 22;
  const { out, w, h } = word('HABA', { sx: 2.3, sy: 0.5, gap: 36, pen });
  return { w, h, art: lines(out, pen) };
}
// Demon: a block with horns.
function oni() {
  const pen = 36;
  const { out, w, h } = word('ONI', { gap: 50, pen, sx: 1.05 });
  return { w, h: h + 44, art: `<g transform="translate(0 44)">${lines(out, pen)}<path fill="currentColor" d="M0 4L-2 -44Q8 -16 38 0ZM109.5 4L111.5 -44Q101.5 -16 71.5 0Z"/></g>` };
}
// Iron: tall and narrow, cut like a stencil.
function tetsu() {
  const pen = 17;
  const { out, w, h } = word('TETSU', { sx: 0.62, sy: 1.5, gap: 28, pen });
  return { w, h, art: `<defs><mask id="stencil"><rect x="-9" y="-9" width="999" height="999" fill="#fff"/><path d="M-9 44H900V51H-9ZM-9 116H900V123H-9Z" fill="#000"/></mask></defs><g mask="url(#stencil)">${lines(out, pen)}</g>` };
}
// Feather: hairline letters hanging from one long blade.
function hane() {
  const pen = 9;
  const { out, w, h } = word('HANE', { sx: 1.15, sy: 0.72, gap: 40, pen });
  return { w: w + 70, h: h + 32, art: `<g transform="translate(26 32)">${lines(out, pen)}</g><path fill="currentColor" d="M0 0H${w + 70}L${w + 44} 17H20Z"/>` };
}
// Thunder: the A is a bolt.
function rai() {
  const pen = 23;
  const { out, w, h } = word('RAI', { gap: 44, pen, own: { A: 'M0 0' } });
  const k = 0.16;
  return { w: w + h * k + 8, h, art: `<g transform="${lean(h, k)}">${lines(out, pen)}<path fill="currentColor" d="M176 0H214L188 48H222L142 123L162 68H128Z"/></g>` };
}
// Whirl: every letter is a groove running round itself.
function uzu() {
  const pen = 38;
  const { out, w, h } = word('UZU', { sx: 1.1, gap: 52, pen });
  return { w, h, art: `<defs><mask id="groove"><rect x="-9" y="-9" width="999" height="999" fill="#fff"/><g fill="none" stroke="#000" stroke-width="7">${out}</g></mask></defs><g mask="url(#groove)">${lines(out, pen)}</g>` };
}
// Black: a solid slab with the letters cut out.
function kuro() {
  const { out, w, h } = word('KURO', { sx: 0.95, sy: 0.72, gap: 34, pen: 19 });
  return { w: w + 48, h: h + 40, art: `<defs><mask id="cutout"><rect width="${w + 48}" height="${h + 40}" fill="#fff"/><g transform="translate(24 20)" fill="none" stroke="#000" stroke-width="19">${out}</g></mask></defs><path mask="url(#cutout)" fill="currentColor" d="M0 0H${w + 48}V${h + 40}H0Z"/>` };
}
// Line: the letters stand on one that never stops.
function sen() {
  const pen = 13;
  const { out, w, h } = word('SEN', { sx: 1.05, sy: 0.7, gap: 34, pen });
  return { w: w + 190, h, art: `${lines(`<g transform="translate(150 0)">${out}</g>`, pen)}<path fill="currentColor" d="M0 ${h - pen}H${w + 190}V${h}H0Z"/>` };
}
// Fang: the I is one, and it hangs below the rest.
function kiba() {
  const pen = 27;
  const { out, w, h } = word('KIBA', { sy: 0.86, gap: 52, pen, own: { I: 'M0 0' } });
  return { w, h: h + 30, art: `${lines(out, pen)}<path fill="currentColor" d="M113 0H158L135.5 ${h + 30}Z"/>` };
}
// The garage itself, across the top of the windscreen.
function inkline() {
  const pen = 22;
  const { out, w, h } = word('INKLINE GARAGE', { sx: 1.05, sy: 0.76, gap: 38, pen });
  const k = 0.2;
  return { w: w + h * k + 8, h, art: `<g transform="${lean(h, k)}">${lines(out, pen)}</g>` };
}

const marks = Object.fromEntries(Object.entries({ kaze, uzu, kuro, haba, sen, oni, tetsu, hane, kiba, rai, inkline }).map(([name, draw]) => [name, draw()]));

let copies = 0;
export const logoSvg = (name) => {
  const { w, h, art } = marks[name];
  // Each copy on the page needs its own mask ids.
  copies++;
  const own = art.replace(/slice|stencil|groove|cutout/g, (id) => `${id}${copies}`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w.toFixed(0)} ${h.toFixed(0)}" role="img" aria-label="${name.toUpperCase()}">${own}</svg>`;
};

// The same drawings as textures, for the parts themselves.
export async function loadLogos() {
  const entries = await Promise.all(Object.entries(marks).map(async ([name, { w, h }]) => {
    const image = new Image();
    image.src = `data:image/svg+xml,${encodeURIComponent(logoSvg(name).replace('<svg ', `<svg width="${w * 2}" height="${h * 2}" color="#000" `))}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [1024, Math.max(64, Math.round((1024 * h) / w))];
    canvas.getContext('2d').drawImage(image, 6, 6, canvas.width - 12, canvas.height - 12);
    const mask = new THREE.CanvasTexture(canvas);
    mask.anisotropy = 8;
    return [name, { mask, ratio: w / h }];
  }));
  return Object.fromEntries(entries);
}
