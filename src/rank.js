// Finds who else made the point. Pure functions: no page, no network, no marks.
const STOP = new Set('the a an of to in is are it that this and or for with on as by be you your can from at its which not they their will has have was so if when then than there these those into only one used use'.split(' '));

export function stem(w) {
  for (const s of ['ations', 'ation', 'ing', 'ies', 'ied', 'ers', 'er', 'ed', 'es', 's', 'ly', 'e'])
    if (w.endsWith(s) && w.length - s.length >= 3) return w.slice(0, -s.length);
  return w;
}
export const wordsOf = t => new Set((t.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter(w => !STOP.has(w)).map(stem));

// An answer can make the point in one clause of a long sentence, so each clause is read as well as the whole.
export function clauses(t) {
  t = String(t).trim();
  const p = t.split(/(?<=[.!?;])\s+|\n|,\s+(?=[a-z]{3})|\s+(?:and|but|or|while|so)\s+/).map(x => x.trim()).filter(x => x.split(/\s+/).length >= 3);
  return [t, ...p.filter(x => x !== t)];
}

// Handwriting has no reliable full stops, so a page is cut into every run of one, two or three lines.
export function runs(lines) {
  const out = [], who = i => /^\s*(name|roll( no)?|class|date)\s*[:.]/i.test(lines[i]); lines.forEach((_, i) => { for (let n = 1; n < 4 && i + n <= lines.length && !who(i + n - 1); n++) { const t = lines.slice(i, i + n).join(' ').trim(); if (t.split(/\s+/).length >= 2) out.push({ t, from: i, n }); } });
  return out.length ? out : [{ t: lines.join(' '), from: 0, n: lines.length }];
}
// One slip in a word of 5 letters, two in 8: enough for a misread letter, too little to turn one word into another
export function near(a, b) {
  if (a === b) return true; const L = Math.min(a.length, b.length), most = L >= 8 ? 2 : L >= 5 ? 1 : 0; if (!most || Math.abs(a.length - b.length) > most) return false;
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const q = [i]; let lo = i; for (let j = 1; j <= b.length; j++) { q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); if (q[j] < lo) lo = q[j]; } if (lo > most) return false; p = q; }
  return p[b.length] <= most;
}

// WordPiece, as the language model expects it.
export function makeTokenizer(vocabText) {
  const list = vocabText.split('\n'), id = new Map(list.map((w, i) => [w, i]));
  const UNK = id.get('[UNK]'), CLS = id.get('[CLS]'), SEP = id.get('[SEP]');
  return (text, max = 128) => {
    const out = [CLS];
    const clean = text.normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase().replace(/[\u4e00-\u9fff]/g, ' $& ');
    for (const w of clean.match(/[\p{P}\p{S}]|[^\s\p{P}\p{S}]+/gu) || []) {
      let s = 0; const got = [];
      while (s < w.length) {
        let e = w.length, hit;
        for (; e > s; e--) if ((hit = id.get((s ? '##' : '') + w.slice(s, e))) !== undefined) break;
        if (e === s) { got.length = 0; got.push(UNK); break; }
        got.push(hit); s = e;
      }
      out.push(...got);
      if (out.length >= max - 1) { out.length = max - 1; break; }
    }
    out.push(SEP); return out;
  };
}

// session: an ONNX Runtime session. Returns one unit vector per text.
export async function embed(texts, { ort, session, tokenize }, onStep = () => {}) {
  const out = [], B = 16, order = texts.map((t, i) => [tokenize(t), i]).sort((a, b) => a[0].length - b[0].length);
  for (let k = 0; k < order.length; k += B) {
    const part = order.slice(k, k + B), L = Math.max(...part.map(p => p[0].length)), n = part.length;
    const ids = new BigInt64Array(n * L), mask = new BigInt64Array(n * L);
    part.forEach(([t], r) => t.forEach((v, c) => { ids[r * L + c] = BigInt(v); mask[r * L + c] = 1n; }));
    const feed = { input_ids: new ort.Tensor('int64', ids, [n, L]), attention_mask: new ort.Tensor('int64', mask, [n, L]) };
    if (session.inputNames.includes('token_type_ids')) feed.token_type_ids = new ort.Tensor('int64', new BigInt64Array(n * L), [n, L]);
    const h = (await session.run(feed))[session.outputNames[0]], D = h.dims[2];
    part.forEach(([t, i], r) => {
      const v = new Float32Array(D);
      for (let c = 0; c < t.length; c++) for (let d = 0; d < D; d++) v[d] += h.data[(r * L + c) * D + d];
      const m = Math.hypot(...v) || 1; out[i] = v.map(x => x / m);
    });
    onStep(Math.min(1, (k + n) / order.length));
  }
  return out;
}

const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };

// answers: strings. vectors: null (words only) or { point, clause: [[...], ...] }.
export class Finder {
  // parts: the pieces of each answer, if they aren't clauses. loose: words may hold a misread letter.
  constructor(answers, point, asked, vectors = null, { parts, loose = false } = {}) {
    this.parts = parts ?? answers.map(clauses); this.bag = answers.map(wordsOf); this.point = wordsOf(point);
    if (loose) { const fix = b => new Set([...b].flatMap(w => { const p = [...this.point].filter(x => near(w, x)); return p.length ? p : [w]; })); this.bag = this.bag.map(fix); this.fix = fix; }
    this.v = vectors; this.yes = []; this.no = [];
    const n = answers.length, df = new Map();
    for (const w of new Set([...this.point, ...this.bag.flatMap(b => [...b])])) df.set(w, Math.log((n + 1) / (this.bag.filter(b => b.has(w)).length + .5)));
    this.idf = df; this.total = [...this.point].reduce((s, w) => s + df.get(w), 0) || 1;
    if (asked != null) this.yes.push(this.bestPart(asked));
  }
  // which piece comes closest to the point
  at(i) {
    let b = 0, s = -9;
    this.parts[i].forEach((p, k) => {
      if (this.v && !this.v.clause[i][k]) return; const x = this.v ? dot(this.v.clause[i][k], this.v.point) : this.share(this.fix ? this.fix(wordsOf(p)) : wordsOf(p)) - p.length * 1e-5;
      if (x > s) { s = x; b = k; }
    });
    return b;
  }
  bestPart(i) { return this.v ? this.v.clause[i][this.at(i)] : this.at(i); }
  bestText(i) { return this.parts[i][this.at(i)]; }
  share(bag) { let s = 0; for (const w of this.point) if (bag.has(w)) s += this.idf.get(w); return s / this.total; }
  score(i) {
    const w = this.share(this.bag[i]); if (!this.v) return w;
    const near = z => Math.max(...this.v.clause[i].map(c => dot(c, z)));
    const y = this.yes.map(near), no = this.no.length ? Math.max(...this.no.map(near)) : 0;
    return near(this.v.point) + (y.length ? .5 * Math.max(...y) + .5 * y.reduce((a, b) => a + b, 0) / y.length : 0) - .4 * no + .5 * w;
  }
  next(left) { let b = -1, s = -Infinity; for (const i of left) { const x = this.score(i); if (x > s) { s = x; b = i; } } return b; }
  tell(i, same) { (same ? this.yes : this.no).push(this.bestPart(i)); }
}
