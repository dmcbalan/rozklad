// 🖼 Приклади для «Піксель-арту»: малі (16×16), великі (32×32) і важкі (64–100 клітинок).
// Малюємо кодом із простих фігур — так менше помилок, ніж набирати тисячі клітинок вручну. app.js читає PIX_ART через typeof.
const PA = { K: '#212121', W: '#FFFFFF', E: '#9E9E9E', D: '#455A64', R: '#E53935', r: '#B71C1C', G: '#43A047', g: '#1B5E20', Y: '#FDD835', y: '#F9A825', O: '#FB8C00', B: '#6D4C41', b: '#1E88E5', c: '#81D4FA', P: '#EC407A', p: '#F8BBD0', S: '#FFCC80', V: '#8E24AA', s: '#E3F2FD', n: '#90A4AE' };
const paRnd = s => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
const PA_B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
// плавний перехід кольорів «шахівкою» (як у старих іграх): t від 0 до 1 → один із кольорів cols
const paDith = (cols, t, x, y) => { const v = Math.max(0, Math.min(.9999, t)) * (cols.length - 1), k = Math.floor(v); return cols[Math.min(cols.length - 1, k + ((v - k) * 16 > PA_B4[(y & 3) * 4 + (x & 3)] ? 1 : 0))]; };
function paCanvas(w, h) {
  const px = Array(w * h).fill(''), ok = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const o = {
    w, h, px,
    get: (x, y) => ok(x, y) ? px[y * w + x] : '',
    set(x, y, c) { x = Math.round(x); y = Math.round(y); if (ok(x, y)) px[y * w + x] = c; return o; },
    rect(x0, y0, x1, y1, c) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) o.set(x, y, c); return o; },
    ell(cx, cy, rx, ry, c, f) {
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++)
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 && (!f || f(x, y))) o.set(x, y, c);
      return o;
    },
    disc: (cx, cy, r, c, f) => o.ell(cx, cy, r + .3, r + .3, c, f),
    // трапеція з центром cx: на рядку y0 півширина h0, на y1 — h1 (ялинки, дахи, горщики)
    tri(cx, y0, y1, h0, h1, c) { for (let y = y0; y <= y1; y++) { const hw = h0 + (h1 - h0) * (y1 === y0 ? 0 : (y - y0) / (y1 - y0)); for (let x = Math.ceil(cx - hw); x <= Math.floor(cx + hw); x++) o.set(x, y, c); } return o; },
    line(x0, y0, x1, y1, c) {
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
      for (;;) { o.set(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
      return o;
    },
    map(x0, y0, rows, pal) { rows.forEach((r, y) => { console.assert(x0 + r.length <= w, 'pixart map', r); [...r].forEach((ch, x) => { if (ch !== '.') o.set(x0 + x, y0 + y, pal[ch] || PA[ch]); }); }); return o; },
    each(f) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = f(x, y, px[y * w + x]); if (c !== undefined) px[y * w + x] = c; } return o; },
    recolor: (from, to, f) => o.each((x, y, c) => c === from && (!f || f(x, y)) ? to : undefined),
    // обвідка: порожні клітинки поруч із намальованими (щоб білий сніговик був видно на білому тлі)
    outline(c) { const add = []; o.each((x, y, v) => { if (!v && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => o.get(x + a, y + b) && o.get(x + a, y + b) !== c)) add.push([x, y]); }); add.forEach(([x, y]) => o.set(x, y, c)); return o; },
    bg: f => o.each((x, y, c) => c ? undefined : f(x, y)),
  };
  return o;
}

// ---------- 🎄 Новорічні: малі 16×16 ----------
function paTree16() {
  const a = paCanvas(16, 16);
  a.tri(7.5, 3, 6, 1.5, 3.5, PA.G).tri(7.5, 7, 9, 3.5, 5.5, PA.G).tri(7.5, 10, 12, 4.5, 6.5, PA.G).recolor(PA.G, PA.g, x => x >= 8);
  a.rect(7, 0, 8, 2, PA.Y).rect(6, 1, 9, 1, PA.Y).rect(6, 13, 9, 15, PA.B);
  [[6, 5, 'R'], [9, 7, 'Y'], [5, 8, 'b'], [10, 10, 'R'], [7, 10, 'Y'], [4, 11, 'P'], [12, 12, 'b'], [2, 12, 'Y']].forEach(([x, y, k]) => a.set(x, y, PA[k]));
  return a;
}
function paSnowman16() {
  const a = paCanvas(16, 16);
  a.disc(7.5, 11.5, 3.6, PA.W).disc(7.5, 6, 2.6, PA.W).outline(PA.n);
  a.rect(4, 3, 11, 3, PA.K).rect(5, 0, 10, 2, PA.K).rect(5, 2, 10, 2, PA.R);
  a.set(6, 5, PA.K).set(9, 5, PA.K).set(8, 6, PA.O).set(9, 6, PA.O);
  a.rect(5, 8, 10, 8, PA.R).rect(9, 9, 9, 10, PA.R);
  a.set(7, 11, PA.K).set(7, 13, PA.K).line(3, 10, 0, 8, PA.B).line(12, 10, 15, 8, PA.B);
  return a;
}
function paGift16() {
  const a = paCanvas(16, 16);
  a.rect(2, 7, 13, 15, PA.R).rect(1, 5, 14, 7, PA.r).rect(7, 5, 8, 15, PA.Y);
  a.ell(4.5, 3, 2.5, 1.6, PA.Y).ell(11, 3, 2.5, 1.6, PA.Y).set(4, 3, PA.r).set(11, 3, PA.r).rect(7, 3, 8, 4, PA.y);
  return a;
}
function paFlake16() {
  const a = paCanvas(16, 16);
  a.line(2, 2, 12, 12, PA.c).line(12, 2, 2, 12, PA.c).line(7, 0, 7, 14, PA.b).line(0, 7, 14, 7, PA.b);
  [[7, 3, 5, 1], [7, 3, 9, 1], [7, 11, 5, 13], [7, 11, 9, 13], [3, 7, 1, 5], [3, 7, 1, 9], [11, 7, 13, 5], [11, 7, 13, 9]].forEach(([a1, b1, c1, d1]) => a.line(a1, b1, c1, d1, PA.b));
  a.rect(6, 6, 8, 8, PA.c).set(7, 7, PA.W);
  return a;
}
function paBauble16() {
  const a = paCanvas(16, 16);
  a.disc(7.5, 9.5, 5.4, PA.R).recolor(PA.R, PA.Y, (x, y) => y === 9 || y === 10).recolor(PA.R, PA.r, (x, y) => x + y > 21);
  a.disc(5.2, 7, 1, '#FF8A80').rect(6, 3, 9, 4, PA.E).set(7, 1, PA.E).set(8, 1, PA.E).set(6, 2, PA.E).set(9, 2, PA.E);
  [3, 6, 9, 12].forEach(x => a.set(x, 9, PA.b));
  return a;
}
function paBell16() {
  const a = paCanvas(16, 16);
  a.disc(7.5, 5, 2.6, PA.Y).tri(7.5, 5, 11, 3, 6, PA.Y).rect(1, 12, 14, 12, PA.y).disc(7.5, 13.8, 1, PA.O);
  a.recolor(PA.Y, '#FFF59D', x => x === 4 || x === 5).rect(7, 1, 8, 2, PA.R).set(5, 0, PA.R).set(6, 1, PA.R).set(10, 0, PA.R).set(9, 1, PA.R);
  return a;
}
function paCandle16() {
  const a = paCanvas(16, 16);
  a.rect(6, 6, 9, 14, PA.R).rect(6, 6, 6, 14, '#EF9A9A').set(7, 5, PA.K).set(8, 5, PA.K);
  a.ell(7.5, 2.4, 1.6, 2.6, PA.O).ell(7.5, 3, .8, 1.4, PA.Y);
  a.ell(3.5, 14, 2.4, 1.1, PA.G).ell(11.5, 14, 2.4, 1.1, PA.G).set(6, 15, PA.r).set(9, 15, PA.r).rect(4, 15, 11, 15, PA.y);
  return a;
}
// ---------- 🐱 Інші: малі 16×16 ----------
function paHeart16() {
  return paCanvas(16, 16).map(0, 2, ['...RRR....RRR...', '..RRRRR..RRRRR..', '.RRWRRRRRRRRRRR.', '.RWRRRRRRRRRRRR.', '.RRRRRRRRRRRRRR.', '.RRRRRRRRRRRRRR.',
    '..RRRRRRRRRRRR..', '...RRRRRRRRRR...', '....RRRRRRRR....', '.....RRRRRR.....', '......RRRR......', '.......RR.......'], {}).recolor(PA.R, PA.r, (x, y) => x + y > 20);
}
function paCat16() {
  return paCanvas(16, 16).map(0, 1, ['..D..........D..', '..DD........DD..', '..DpD......DpD..', '..DppD....DppD..', '..DEEEEEEEEEED..', '.DEEEEEEEEEEEED.', '.DEEWKEEEEWKEED.',
    '.DEEKKEEEEKKEED.', '.DEEEEEppEEEEED.', '.DEEEEKEEKEEEED.', '..DEEEEKKEEEED..', '...DEEEEEEEED...', '....DDDDDDDD....'], {});
}
function paShroom16() {
  const a = paCanvas(16, 16);
  a.ell(7.5, 8, 7.2, 7, PA.R, (x, y) => y <= 8).disc(4, 5, 1.1, PA.W).disc(10.5, 4, 1.4, PA.W).set(7, 1, PA.W).set(8, 1, PA.W).disc(12.5, 7.4, .6, PA.W).set(2, 7, PA.W);
  a.rect(5, 9, 10, 14, '#FFE0B2').rect(5, 9, 10, 9, PA.S).rect(0, 15, 15, 15, PA.G).set(3, 14, PA.G).set(12, 14, PA.G);
  return a;
}
function paFish16() {
  const a = paCanvas(16, 16);
  for (let x = 11; x <= 15; x++) a.rect(x, Math.round(7.5 - (x - 10) * .9), x, Math.round(7.5 + (x - 10) * .9), PA.O);
  a.ell(6.5, 7.5, 5.5, 4, PA.O).recolor(PA.O, PA.W, x => x === 5 || x === 6 || x === 10).rect(6, 2, 8, 3, PA.O).rect(6, 12, 8, 13, PA.O);
  a.outline(PA.K).disc(3, 6.5, .7, PA.W).set(3, 6, PA.K);
  return a;
}
function paRocket16() {
  const a = paCanvas(16, 16);
  a.ell(7.5, 7, 3, 6.2, '#ECEFF1').recolor('#ECEFF1', PA.R, (x, y) => y <= 3).disc(7.5, 6.5, 1.2, PA.b).outline(PA.D);
  a.rect(3, 10, 4, 13, PA.R).set(4, 9, PA.R).rect(11, 10, 12, 13, PA.R).set(11, 9, PA.R).rect(6, 14, 9, 14, PA.O).rect(7, 15, 8, 15, PA.Y);
  return a;
}
function paMelon16() {
  const a = paCanvas(16, 16), down = (x, y) => y >= 4;
  a.disc(7.5, 4, 7.5, PA.g, down).disc(7.5, 4, 6.4, '#C5E1A5', down).disc(7.5, 4, 5.5, PA.R, down);
  [[4, 6], [7, 8], [11, 6], [5, 9], [10, 9], [8, 5]].forEach(([x, y]) => a.set(x, y, PA.K));
  return a;
}

// ---------- 🎄 Новорічні: великі 32×32 ----------
function paTree32() {
  const a = paCanvas(32, 32), rnd = paRnd(7);
  a.rect(0, 30, 31, 31, PA.s);
  a.tri(15, 4, 10, .5, 6, PA.G).tri(15, 10, 16, 3, 9, PA.G).tri(15, 16, 22, 5, 12, PA.G).tri(15, 22, 27, 7, 14, PA.G).recolor(PA.G, PA.g, x => x > 15);
  a.map(13, 0, ['..Y..', '.YYY.', 'YYYYY', '.YYY.', '.Y.Y.'], {}).rect(13, 28, 17, 30, PA.B);
  for (let k = 0, tries = 0; k < 22 && tries < 2000; tries++) {
    const x = 1 + Math.floor(rnd() * 30), y = 6 + Math.floor(rnd() * 21);
    if ([-1, 0, 1].every(i => [-1, 0, 1].every(j => [PA.G, PA.g].includes(a.get(x + i, y + j))))) { a.set(x, y, [PA.R, PA.Y, PA.b, PA.P, PA.W][k % 5]); k++; }
  }
  a.rect(3, 26, 9, 30, PA.b).rect(6, 26, 6, 30, PA.Y).rect(3, 28, 9, 28, PA.Y).rect(20, 27, 27, 30, PA.P).rect(23, 27, 24, 30, PA.W);
  return a;
}
function paSnowman32() {
  const a = paCanvas(32, 32);
  a.rect(0, 30, 31, 31, PA.s);
  a.disc(15.5, 23.5, 7, PA.W).disc(15.5, 14, 5, PA.W).disc(15.5, 6.6, 3.8, PA.W).outline(PA.n).recolor(PA.W, PA.s, (x, y) => x > 18 && y > 18);
  a.rect(10, 3, 21, 3, PA.K).rect(12, 0, 19, 2, PA.K).rect(12, 2, 19, 2, PA.R);
  a.rect(13, 5, 13, 6, PA.K).rect(18, 5, 18, 6, PA.K).line(16, 8, 21, 9, PA.O);
  [[13, 10], [14, 11], [15, 11], [16, 11], [17, 11], [18, 10]].forEach(([x, y]) => a.set(x, y, PA.K));
  a.rect(11, 11, 20, 12, PA.R).rect(18, 13, 19, 18, PA.R).rect(18, 15, 19, 15, PA.Y).rect(12, 12, 12, 12, PA.Y).rect(16, 12, 16, 12, PA.Y);
  [15, 18, 23, 26].forEach(y => a.rect(15, y, 16, y, PA.K));
  a.line(10, 14, 3, 8, PA.B).line(5, 10, 4, 12, PA.B).line(21, 14, 28, 8, PA.B).line(26, 10, 27, 12, PA.B);
  return a;
}
function paHouse32() {
  const a = paCanvas(32, 32);
  a.rect(0, 27, 31, 31, PA.s).rect(21, 5, 23, 11, PA.B).rect(20, 4, 24, 4, PA.W);
  a.disc(25, 2.5, 1.1, PA.E).disc(27.5, 1, .8, '#BDBDBD');
  a.rect(6, 15, 25, 27, '#FF8A65').recolor('#FF8A65', '#F4511E', (x, y) => y % 3 === 0);
  a.tri(15.5, 6, 15, 1.5, 12, PA.r).each((x, y, c) => c === PA.r && !a.get(x, y - 1) ? PA.W : undefined);
  a.rect(8, 18, 13, 23, PA.Y).rect(10, 18, 11, 23, PA.B).rect(8, 20, 13, 21, PA.B).rect(8, 18, 13, 18, PA.B).rect(8, 23, 13, 23, PA.B).rect(8, 18, 8, 23, PA.B).rect(13, 18, 13, 23, PA.B);
  a.rect(17, 19, 22, 27, '#5D4037').set(21, 23, PA.Y).disc(19.5, 21, 1.3, PA.G).set(19, 21, PA.R).set(20, 21, PA.R);
  a.tri(29, 16, 26, .5, 2.5, PA.G).set(29, 27, PA.B).rect(28, 27, 30, 27, PA.B);
  return a;
}
function paHat32() {
  const a = paCanvas(32, 32);
  for (let t = 0; t <= 1; t += .02) { const x = 13 + 9 * t, y = 6 + 2 * Math.sin(t * 3) - 4 * t; a.disc(x, y, 2.2 - t, PA.R); }
  a.tri(13, 6, 22, 2, 11, PA.R).recolor(PA.R, PA.r, x => x > 16);
  a.disc(24, 3.5, 3, PA.W).ell(13.5, 24, 12.5, 3.6, PA.W).outline(PA.n).recolor(PA.W, PA.s, (x, y) => y > 24 || (y < 5 && x > 24));
  return a;
}
// ---------- 🐱 Інші: великі 32×32 ----------
function paRainbow32() {
  const a = paCanvas(32, 32), cols = ['#E53935', '#FB8C00', '#FDD835', '#43A047', '#1E88E5', '#3949AB', '#8E24AA'];
  a.each((x, y) => { const d = Math.hypot(x - 15.5, y - 24); return y <= 24 && d <= 15 && d > 8 ? cols[Math.min(6, Math.floor((15 - d) / 1))] : undefined; });
  a.disc(4, 23, 3, PA.W).disc(7, 21.5, 3.2, PA.W).disc(9.5, 24, 2.5, PA.W).disc(24.5, 23, 3, PA.W).disc(27, 21.5, 3.2, PA.W).disc(29, 24, 2.5, PA.W).outline(PA.n);
  return a;
}
function paSpace32() {
  const a = paCanvas(32, 32), rnd = paRnd(3);
  a.bg(() => '#1A237E');
  for (let i = 0; i < 40; i++) a.set(Math.floor(rnd() * 32), Math.floor(rnd() * 32), rnd() > .7 ? PA.Y : PA.W);
  a.disc(25, 25, 4.5, '#FF7043').recolor('#FF7043', '#E64A19', (x, y) => y === 24 || y === 27);
  a.ell(14, 13, 4, 9.5, '#ECEFF1').recolor('#ECEFF1', PA.R, (x, y) => y <= 6).disc(14, 11, 2, PA.b).disc(13.2, 10.2, .4, PA.c);
  a.tri(14, 18, 23, 5, 7, PA.R).ell(14, 13, 4, 9.5, '#ECEFF1', (x, y) => y > 6 && y < 22).rect(13, 18, 15, 22, PA.R);
  a.rect(11, 23, 17, 24, PA.O).rect(12, 25, 16, 26, PA.Y).rect(13, 27, 15, 28, PA.O).set(14, 29, PA.Y);
  return a;
}
function paFlower32() {
  const a = paCanvas(32, 32);
  a.line(15, 12, 15, 24, PA.G).line(16, 12, 16, 24, PA.G).ell(11, 19, 3.5, 1.6, PA.G).ell(20.5, 17, 3.5, 1.6, PA.G);
  for (let k = 0; k < 8; k++) { const t = k / 8 * Math.PI * 2; a.disc(15.5 + Math.cos(t) * 5, 8.5 + Math.sin(t) * 5, 2.6, k % 2 ? PA.P : '#F06292'); }
  a.disc(15.5, 8.5, 3, PA.Y).disc(14.5, 7.5, .8, '#FFF59D');
  a.tri(15.5, 24, 30, 8, 6, '#8D6E63').rect(7, 24, 24, 25, '#6D4C41');
  return a;
}

// ---------- 🧗 Важкі: 64–100 клітинок ----------
function paVillage() {
  const a = paCanvas(64, 64), rnd = paRnd(11);
  a.bg((x, y) => paDith(['#0D1440', '#1A237E', '#283593', '#3949AB'], y / 44, x, y));
  for (let i = 0; i < 60; i++) { const x = Math.floor(rnd() * 64), y = Math.floor(rnd() * 34); a.set(x, y, rnd() > .8 ? PA.Y : PA.W); }
  a.disc(50, 10, 6, '#FFF59D').disc(48, 8, 1.2, '#FFF176').disc(52, 12, 1.6, '#FFF176').disc(53, 7, .8, '#FFF176');
  const far = x => 40 + 4 * Math.sin(x / 9), near = x => 49 + 3 * Math.sin(x / 7 + 1);
  a.each((x, y) => y >= far(x) ? '#9FA8DA' : undefined).each((x, y) => y >= near(x) ? (y > 58 ? '#E8EAF6' : '#F5F7FF') : undefined);
  [[6, 1], [14, 0], [22, 1], [40, 0], [58, 1]].forEach(([x, s]) => { const y = Math.round(far(x)); a.tri(x, y - 8 - s, y, .5, 3 + s, '#1B3A4B').set(x, y + 1, '#3E2723'); });
  const house = (x, w, hh, wall) => {
    const g = Math.round(near(x + w / 2)) + 3;
    a.rect(x, g - hh, x + w, g, wall).recolor(wall, '#795548', (xx, yy) => xx >= x && xx <= x + w && yy >= g - hh && yy <= g && (yy - g) % 3 === 0);
    a.tri(x + w / 2, g - hh - Math.ceil(w / 2) - 1, g - hh - 1, .5, w / 2 + 2, '#4E342E');
    a.each((xx, yy, c) => c === '#4E342E' && !['#4E342E', PA.W].includes(a.get(xx, yy - 1)) ? PA.W : undefined);
    a.rect(x + 2, g - hh + 2, x + 4, g - hh + 4, PA.Y).rect(x + w - 4, g - hh + 2, x + w - 2, g - hh + 4, PA.Y).rect(x + w / 2 - 1 | 0, g - 4, x + w / 2 + 1 | 0, g, '#3E2723');
  };
  house(4, 12, 9, '#8D6E63'); house(26, 10, 8, '#A1887F'); house(46, 13, 10, '#8D6E63');
  const ty = Math.round(near(40)) + 2;
  a.tri(39.5, ty - 13, ty - 1, .5, 5.5, PA.g).rect(39, ty, 40, ty + 1, '#3E2723').set(39, ty - 14, PA.Y).set(40, ty - 14, PA.Y);
  for (let i = 0; i < 14; i++) { const y = ty - 11 + Math.floor(rnd() * 10), x = 39 + Math.round((rnd() - .5) * (y - ty + 14) * .7); if (a.get(x, y) === PA.g) a.set(x, y, [PA.R, PA.Y, PA.c][i % 3]); }
  return a;
}
function paAurora() {
  const a = paCanvas(100, 60), rnd = paRnd(5);
  a.bg((x, y) => paDith(['#020617', '#0B1D3A', '#13315C'], y / 46, x, y));
  for (let i = 0; i < 90; i++) a.set(Math.floor(rnd() * 100), Math.floor(rnd() * 40), rnd() > .85 ? '#FFF59D' : PA.W);
  // завіса сяйва: яскравий низ, зелена середина, фіолетовий верх, що розчиняється в небі
  for (let x = 0; x < 100; x++) {
    const cy = Math.round(22 + 5 * Math.sin(x / 11) + 2.5 * Math.sin(x / 5.3)), len = Math.round(9 + 7 * (.5 + .5 * Math.sin(x / 3.1) * Math.sin(x / 7.7)));
    for (let k = 0; k <= len; k++) {
      const y = cy - k, t = k / len;
      const c = k < 1 ? '#B9F6CA' : t < .45 ? '#00E676' : t < .7 ? '#1DE9B6' : '#7C4DFF';
      if (t < .7 || (1 - t) * 3.3 * 16 > PA_B4[(y & 3) * 4 + (x & 3)]) a.set(x, y, c);
    }
  }
  const ridge = x => 37 - 9 * Math.abs(Math.sin(x / 13 + .5)) + 1.5 * Math.sin(x / 4.1);
  a.each((x, y) => { const r = ridge(x); return y >= r && y < 46 ? (y < r + (36 - r) * .6 ? '#E3ECF5' : '#1C2541') : undefined; });
  a.rect(0, 46, 99, 46, '#5C7A99');
  // озеро: дзеркальне відображення, темніше, з брижами
  const dark = { '#B9F6CA': '#5FA97F', '#00E676': '#00994F', '#1DE9B6': '#14A37F', '#7C4DFF': '#4A2F99', '#E3ECF5': '#7D8FA3', '#1C2541': '#121A30', '#FFFFFF': '#8796A8', '#FFF59D': '#9C9660' };
  for (let y = 47; y < 60; y++) for (let x = 0; x < 100; x++) {
    const src = a.get(x + (y % 3 === 0 ? 1 : 0), 45 - (y - 47));
    a.set(x, y, y % 4 === 1 && (x + y) % 9 < 3 ? '#5C7A99' : dark[src] || '#0B1D3A');
  }
  return a;
}
function paBigTree() {
  const a = paCanvas(64, 64), rnd = paRnd(21);
  a.bg((x, y) => y > 56 ? '#5D4037' : paDith(['#1A2238', '#26304F'], (x % 16) / 16, x, y));
  a.rect(0, 56, 63, 56, '#3E2723');
  for (let i = 0; i < 30; i++) a.set(Math.floor(rnd() * 64), Math.floor(rnd() * 50), '#3E4A6E');
  const tiers = [[6, 16, 1, 9], [14, 26, 5, 15], [23, 37, 8, 21], [33, 48, 11, 27]];
  tiers.forEach(([y0, y1, h0, h1]) => a.tri(31.5, y0, y1, h0, h1, PA.G));
  a.each((x, y, c) => c === PA.G ? paDith(['#66BB6A', '#43A047', '#2E7D32', '#1B5E20'], (x - 10) / 44 + (y % 10) / 40, x, y) : undefined);
  a.rect(29, 49, 34, 55, '#4E342E');
  a.map(28, 0, ['...YY...', '..YYYY..', 'YYYYYYYY', '.YYYYYY.', '..YYYY..', '.YY..YY.', 'Y......Y'], {});
  // гірлянди: хвилясті лінії через ярус, лампочки по черзі
  [12, 22, 32, 43].forEach((y0, k) => { for (let x = 0; x < 64; x++) { const y = Math.round(y0 + k * .3 + 2 * Math.sin(x / 4 + k)); if (/^#(66BB6A|43A047|2E7D32|1B5E20)$/.test(a.get(x, y)) && x % 2 === 0) a.set(x, y, [PA.Y, PA.R, PA.c, PA.P][(x / 2) % 4]); } });
  for (let k = 0, t = 0; k < 26 && t < 3000; t++) {
    const x = 6 + Math.floor(rnd() * 52), y = 8 + Math.floor(rnd() * 40);
    const ok = [-1, 0, 1, 2].every(i => [-1, 0, 1, 2].every(j => /^#(66BB6A|43A047|2E7D32|1B5E20)$/.test(a.get(x + i, y + j))));
    if (ok) { const c = [PA.R, PA.b, PA.V, PA.y, '#E0E0E0'][k % 5]; a.rect(x, y, x + 1, y + 1, c).set(x, y, PA.W); k++; }
  }
  const gift = (x, y, w, h, c, rib) => a.rect(x, y, x + w, y + h, c).rect(x + (w >> 1), y, x + (w >> 1), y + h, rib).rect(x, y + 2, x + w, y + 2, rib).set(x + (w >> 1) - 1, y - 1, rib).set(x + (w >> 1) + 1, y - 1, rib);
  gift(14, 49, 8, 6, PA.R, PA.Y); gift(23, 51, 5, 4, PA.b, PA.W); gift(37, 50, 7, 5, PA.V, PA.Y); gift(46, 47, 9, 8, PA.G, PA.R);
  return a;
}
function paSunset() {
  const a = paCanvas(64, 48);
  a.bg((x, y) => y < 30 ? paDith(['#4527A0', '#8E24AA', '#E91E63', '#FF7043', '#FFB74D', '#FFE082'], y / 30, x, y) : paDith(['#0D47A1', '#1A237E', '#0B1440'], (y - 30) / 18, x, y));
  a.disc(32, 30, 9, '#FFF176', (x, y) => y < 30).disc(32, 30, 7, '#FFF9C4', (x, y) => y < 30);
  for (let y = 31; y < 48; y++) { const w = 9 - (y - 31) * .35; for (let x = Math.ceil(32 - w); x <= 32 + w; x++) if ((x + y * 3) % 5 < 2) a.set(x, y, y < 38 ? '#FFF176' : '#FFB74D'); }
  a.rect(0, 30, 63, 30, '#FFCC80');
  const sail = (x, y) => a.rect(x - 5, y, x + 5, y + 1, PA.K).rect(x - 4, y + 2, x + 4, y + 2, PA.K).tri(x, y - 9, y - 1, .5, 4, PA.K).recolor(PA.K, PA.K);
  sail(13, 34);
  [[44, 10], [50, 7], [47, 14]].forEach(([x, y]) => a.set(x - 2, y - 1, PA.K).set(x - 1, y, PA.K).set(x, y - 1, PA.K).set(x + 1, y, PA.K).set(x + 2, y - 1, PA.K));
  return a;
}
function paPlanet() {
  const a = paCanvas(64, 64), rnd = paRnd(9);
  a.bg(() => '#0B0B2B');
  for (let i = 0; i < 80; i++) a.set(Math.floor(rnd() * 64), Math.floor(rnd() * 64), ['#FFFFFF', '#FFF59D', '#81D4FA', '#F8BBD0'][i % 4]);
  const cx = 30, cy = 33, R = 14, ring = (x, y) => { const d = ((x - cx) / 27) ** 2 + ((y - cy) / 6.5) ** 2; return d <= 1 && d >= .62; };
  a.each((x, y) => ring(x, y) && y < cy ? (((x - cx) / 27) ** 2 + ((y - cy) / 6.5) ** 2 > .8 ? '#D7CCC8' : '#A1887F') : undefined);
  a.each((x, y) => {
    const d = Math.hypot(x - cx, y - cy); if (d > R + .3) return;
    const band = ['#FFCC80', '#FFB74D', '#FF8A65', '#FFCC80', '#FFAB91', '#FFB74D'][Math.floor((y - cy + R) / 5) % 6];
    const sh = ((x - cx) + (y - cy)) / (R * 1.6);
    return sh > .25 ? paDith([band, '#8D4A2C'], (sh - .25) * 1.4, x, y) : band;
  });
  a.each((x, y) => ring(x, y) && y >= cy ? (((x - cx) / 27) ** 2 + ((y - cy) / 6.5) ** 2 > .8 ? '#D7CCC8' : '#A1887F') : undefined);
  a.disc(53, 11, 3.2, '#B0BEC5').set(52, 10, '#78909C').set(54, 12, '#78909C');
  for (let i = 0; i < 6; i++) a.set(6 + i * 2, 52 - i, i < 3 ? '#81D4FA' : PA.W);
  return a;
}

// cat: ny — новорічні, fun — інші; lv: 1 малі, 2 великі, 3 важкі
const PIX_ART = [
  ['tree16', 'Ялинка', 'ny', 1, paTree16], ['snow16', 'Сніговик', 'ny', 1, paSnowman16], ['gift16', 'Подарунок', 'ny', 1, paGift16], ['flake16', 'Сніжинка', 'ny', 1, paFlake16],
  ['ball16', 'Ялинкова кулька', 'ny', 1, paBauble16], ['bell16', 'Дзвіночок', 'ny', 1, paBell16], ['candle16', 'Свічка', 'ny', 1, paCandle16],
  ['tree32', 'Ялинка з подарунками', 'ny', 2, paTree32], ['snow32', 'Сніговик у шапці', 'ny', 2, paSnowman32], ['house32', 'Зимовий будиночок', 'ny', 2, paHouse32], ['hat32', 'Новорічна шапка', 'ny', 2, paHat32],
  ['village', 'Зимове село вночі', 'ny', 3, paVillage], ['bigtree', 'Велика ялинка біля вікна', 'ny', 3, paBigTree],
  ['heart16', 'Серце', 'fun', 1, paHeart16], ['cat16', 'Котик', 'fun', 1, paCat16], ['shroom16', 'Грибок', 'fun', 1, paShroom16], ['fish16', 'Рибка-клоун', 'fun', 1, paFish16],
  ['rocket16', 'Ракета', 'fun', 1, paRocket16], ['melon16', 'Кавун', 'fun', 1, paMelon16],
  ['rainbow32', 'Веселка', 'fun', 2, paRainbow32], ['space32', 'Ракета в космосі', 'fun', 2, paSpace32], ['flower32', 'Квітка в горщику', 'fun', 2, paFlower32],
  ['aurora', 'Північне сяйво', 'fun', 3, paAurora], ['sunset', 'Захід сонця на морі', 'fun', 3, paSunset], ['planet', 'Планета з кільцями', 'fun', 3, paPlanet],
].map(([id, name, cat, lv, make]) => ({ id, name, cat, lv, make }));
console.assert(PIX_ART.every(t => { const o = t.make(); return o.px.length === o.w * o.h && o.px.some(Boolean); }), 'PIX_ART');
