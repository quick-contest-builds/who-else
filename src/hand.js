// Reads a photo of handwriting: finds the lines, then reads each one.
// Only used to decide which paper comes up next. The teacher always sees the photo itself.
const HIGH = 48, clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export function tensor(px, w, h) {           // RGBA pixels -> 3 planes, blue first, from -1 to 1
  const n = w * h, d = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) d[k * n + i] = px[i * 4 + 2 - k] / 127.5 - 1;
  return d;
}

// Patches of "this is writing" -> tilted boxes { x, y, w, h, a, score } around their centres
export function findLines(prob, w, h, { low = .3, sure = .5, grow = 1.6 } = {}) {
  const n = w * h, on = new Uint8Array(n), seen = new Uint8Array(n), out = [], stack = [];
  for (let i = 0; i < n; i++) if (prob[i] > low) { on[i] = 1; if (i % w) on[i - 1] = 1; if (i >= w) { on[i - w] = 1; if (i % w) on[i - w - 1] = 1; } }
  for (let s = 0; s < n; s++) {
    if (!on[s] || seen[s]) continue;
    const X = [], Y = []; let sum = 0; stack.push(s); seen[s] = 1;
    while (stack.length) {
      const i = stack.pop(), x = i % w, y = (i - x) / w; X.push(x); Y.push(y); sum += prob[i];
      for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const a = x + u, b = y + v, j = b * w + a; if (a >= 0 && b >= 0 && a < w && b < h && on[j] && !seen[j]) { seen[j] = 1; stack.push(j); } }
    }
    const m = X.length; if (m < 40 || sum / m < sure) continue;
    let mx = 0, my = 0, xx = 0, yy = 0, xy = 0; for (let k = 0; k < m; k++) { mx += X[k]; my += Y[k]; } mx /= m; my /= m;
    for (let k = 0; k < m; k++) { const a = X[k] - mx, b = Y[k] - my; xx += a * a; yy += b * b; xy += a * b; }
    let a = Math.atan2(2 * xy, xx - yy) / 2; if (Math.min(xx, yy) > Math.max(xx, yy) * .4) a = 0;         // round blots have no direction
    const c = Math.cos(a), z = Math.sin(a); let l = 1e9, r = -1e9, t = 1e9, b = -1e9;
    for (let k = 0; k < m; k++) { const p = (X[k] - mx) * c + (Y[k] - my) * z, q = (Y[k] - my) * c - (X[k] - mx) * z; if (p < l) l = p; if (p > r) r = p; if (q < t) t = q; if (q > b) b = q; }
    const W = r - l + 1, H = b - t + 1; if (Math.min(W, H) < 4) continue;
    const e = W * H * grow / (2 * (W + H)), p = (l + r) / 2, q = (t + b) / 2;
    out.push({ x: mx + p * c - q * z, y: my + p * z + q * c, w: W + 2 * e, h: H + 2 * e, a, score: sum / m });
  }
  return out;
}

export function letters(p, T, C, list) {     // the usual "drop repeats, drop blanks" reading
  let s = '', last = 0, sum = 0, n = 0;
  for (let t = 0; t < T; t++) { let b = 0, v = -1; for (let k = 0; k < C; k++) if (p[t * C + k] > v) { v = p[t * C + k]; b = k; } if (b && b !== last) { s += list[b - 1]; sum += v; n++; } last = b; }
  return { text: s.replace(/\s+/g, ' ').trim(), sure: n ? sum / n : 0 };
}

// Boxes in the order a person reads them: down the page, left to right inside a row
export function order(b) {
  const rows = [];
  for (const x of [...b].sort((p, q) => p.y - q.y)) { const r = rows.at(-1); if (r && x.y - r.y < Math.min(r.h, x.h) * .5) { r.b.push(x); r.y = r.b.reduce((s, q) => s + q.y, 0) / r.b.length; } else rows.push({ y: x.y, h: x.h, b: [x] }); }
  return rows.map(r => r.b.sort((p, q) => p.x - q.x));
}

// tools: { ort, lines, words, letters, canvas(w, h) }.  image: anything drawImage takes, already the right way up for its camera
export async function readPage(image, iw, ih, tools, { long = 1152 } = {}) {
  const { ort, canvas } = tools;
  const find = async turn => {
    const [W, H] = turn ? [ih, iw] : [iw, ih], k = Math.min(1.5, long / Math.max(W, H)), w = Math.max(32, Math.round(W * k / 32) * 32), h = Math.max(32, Math.round(H * k / 32) * 32);
    const cv = canvas(w, h), g = cv.getContext('2d', { willReadFrequently: true });
    const lay = (g, w, h) => { if (!turn) g.drawImage(image, 0, 0, w, h); else { g.save(); g.translate(turn > 0 ? w : 0, turn > 0 ? 0 : h); g.rotate(turn * Math.PI / 2); g.drawImage(image, 0, 0, h, w); g.restore(); } };
    lay(g, w, h);
    const r = await tools.lines.run({ x: new ort.Tensor('float32', tensor(g.getImageData(0, 0, w, h).data, w, h), [1, 3, h, w]) });
    return { turn, w, h, W, H, lay, boxes: findLines(Object.values(r)[0].data, w, h) };
  };
  const read = async (p, some) => {
    // work from a sharper copy than the one used for finding lines
    const k = clamp(2400 / Math.max(p.W, p.H), p.w / p.W, 1), w = Math.round(p.W * k), h = Math.round(p.H * k), full = canvas(w, h); p.lay(full.getContext('2d'), w, h);
    const out = [];
    for (const b of some) {
      const fx = w / p.w, fy = h / p.h, bw = b.w * fx, bh = b.h * fy, ww = clamp(Math.round(bw / bh * HIGH), 48, 1600), cv = canvas(ww, HIGH), g = cv.getContext('2d', { willReadFrequently: true });
      g.fillStyle = '#fff'; g.fillRect(0, 0, ww, HIGH); g.imageSmoothingQuality = 'high'; g.scale(ww / bw, HIGH / bh); g.translate(bw / 2, bh / 2); g.rotate(-b.a); g.drawImage(full, -b.x * fx, -b.y * fy);
      const r = Object.values(await tools.words.run({ x: new ort.Tensor('float32', tensor(g.getImageData(0, 0, ww, HIGH).data, ww, HIGH), [1, 3, HIGH, ww]) }))[0];
      const t = letters(r.data, r.dims[1], r.dims[2], tools.letters);
      if (t.text && t.sure > .4) out.push({ ...t, row: b.row, x: b.x / p.w, y: b.y / p.h, w: b.w / p.w, h: b.h / p.h, a: b.a });
      if (tools.breathe) await tools.breathe();
    }
    return out;
  };
  const sure = l => l.reduce((s, x) => s + x.sure * x.text.length, 0) / (l.reduce((s, x) => s + x.text.length, 0) || 1);
  let p = await find(0); const tall = p.boxes.filter(b => b.h > b.w * 1.3 || Math.abs(b.a) > .9).length;
  if (p.boxes.length > 2 && tall > p.boxes.length * .5) {                           // the photo is on its side: try both ways up
    const two = [await find(1), await find(-1)], s = []; for (const x of two) s.push(sure(await read(x, [...x.boxes].sort((a, b) => b.w - a.w).slice(0, 4)))); p = two[s[0] >= s[1] ? 0 : 1];
  }
  order(p.boxes).forEach((r, i) => r.forEach(b => { b.row = i; }));
  const got = await read(p, order(p.boxes).flat()), rows = new Map(); for (const l of got) rows.set(l.row, [...(rows.get(l.row) || []), l]);
  return { turn: p.turn, sure: sure(got), lines: [...rows.values()].map(r => ({ text: r.map(l => l.text).join(' '), boxes: r.map(({ x, y, w, h, a }) => [x, y, w, h, a].map(v => +v.toFixed(4))) })) };
}
