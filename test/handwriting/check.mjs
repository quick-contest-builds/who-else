// Runs the search on the pages that read.mjs has read: node check.mjs FOLDER
import fs from 'node:fs'; import * as ort from '../../vendor/ort.wasm.min.mjs'; import { makeTokenizer, embed, clauses, Finder, runs } from '../../src/rank.js';
const root = new URL('../..', import.meta.url), D = process.argv[2], read = JSON.parse(fs.readFileSync(D + '/read.json')), { points } = JSON.parse(fs.readFileSync(new URL('test/points.json', root)));
ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = fs.readFileSync(new URL('vendor/ort-wasm-simd-threaded.wasm', root));
const ctx = { ort, session: await ort.InferenceSession.create(fs.readFileSync(new URL('model/reader.onnx', root))), tokenize: makeTokenizer(fs.readFileSync(new URL('model/words.txt', root), 'utf8')) }, by = {}, rows = { typed: [], handwritten: [] };
for (const [q, i, , t] of JSON.parse(fs.readFileSync(D + '/index.json'))) (by[q] ??= [])[i] = { t, L: read[`${q}_${i}.jpg`].lines.map(l => l.text) };
for (const { q, point, made, unclear } of points) {
  const A = by[q], out = new Set(unclear); A.forEach((a, i) => { if (/^(#NAME\?|not answered)$/.test(a.t)) out.add(i); });
  for (const kind in rows) {
    const hand = kind === 'handwritten', parts = A.map(a => hand ? runs(a.L).map(r => r.t) : clauses(a.t)), E = await embed([point, ...parts.flat()], ctx); let k = 1, sum = 0; const v = { point: E[0], clause: parts.map(p => E.slice(k, k += p.length)) };
    for (const asked of made) { const f = new Finder(A.map(a => hand ? a.L.join(' ') : a.t), point, asked, v, { parts, loose: hand }), left = new Set(A.keys()); left.delete(asked); out.forEach(i => left.delete(i)); let got = 0, row = 0; while (left.size && row < 3) { const i = f.next(left), s = made.includes(i); left.delete(i); f.tell(i, s); if (s) { got++; row = 0; } else row++; } sum += got / (made.length - 1); }
    rows[kind].push(sum / made.length);
  }
  console.log(q, point, 'typed', rows.typed.at(-1).toFixed(2), 'handwritten', rows.handwritten.at(-1).toFixed(2));
}
for (const k in rows) console.log(k, 'found', (rows[k].reduce((a, b) => a + b) / rows[k].length).toFixed(3));
