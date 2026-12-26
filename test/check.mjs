// Repeats the numbers in the README. The answers are not in this repository: see test/README.md.
// Usage: npm run check -- mohler.csv
import fs from 'node:fs';
import { grid } from '../src/read.js';
import * as ort from '../vendor/ort.wasm.min.mjs';
import { makeTokenizer, embed, clauses, Finder } from '../src/rank.js';
const root = new URL('..', import.meta.url), rows0 = grid(fs.readFileSync(process.argv[2], 'utf8')), H = n => rows0[0].indexOf(n);
const byQ = {}, data = {}; for (const r of rows0.slice(1)) (byQ[r[H('id')]] ??= []).push([r[H('student_answer')], +r[H('score_me')], +r[H('score_other')]]);
for (const q in byQ) data[q] = byQ[q].map(r => r[0]);

// 1. When one mark was too low, was anyone else's? "Too low" = the second marker gave at least 1 of 5 more,
// after taking off the usual gap between the two markers on that question.
const med = a => { a = [...a].sort((x, y) => x - y); const h = a.length >> 1; return a.length % 2 ? a[h] : (a[h - 1] + a[h]) / 2; };
let asks = 0, notAlone = 0, others = 0;
for (const q in byQ) for (const [me, two] of [[1, 2], [2, 1]]) {
  const gap = byQ[q].map(r => r[two] - r[me]), m = med(gap), low = gap.map(g => g - m >= 1);
  byQ[q].forEach((r, i) => { if (!low[i]) return; const same = byQ[q].map((x, j) => j).filter(j => j !== i && byQ[q][j][me] <= r[me]); if (same.length < 3) return; const n = same.filter(j => low[j]).length; asks++; others += n; if (n) notAlone++; });
}
console.log(`${rows0.length - 1} answers, ${Object.keys(byQ).length} questions. Marks that were too low: ${asks}. Someone else with the same mark or lower was too: ${(notAlone / asks).toFixed(3)}, ${(others / asks).toFixed(1)} others on average.`);

// 2. The points, searched for
const { points } = JSON.parse(fs.readFileSync(new URL('test/points.json', root)));
ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = fs.readFileSync(new URL('vendor/ort-wasm-simd-threaded.wasm', root));
const session = await ort.InferenceSession.create(fs.readFileSync(new URL('model/reader.onnx', root)));
const ctx = { ort, session, tokenize: makeTokenizer(fs.readFileSync(new URL('model/words.txt', root), 'utf8')) };
const STOP = +(process.argv[3] || 3), rows = [];
for (const { q, point, made, unclear, word } of points) {
  const A = data[q], out = new Set(unclear); A.forEach((a, i) => { if (/^(#NAME\?|not answered)$/.test(a)) out.add(i); });
  const parts = A.map(clauses), flat = parts.flat(), t = Date.now(), E = await embed([point, ...flat], ctx);
  let k = 1; const clause = parts.map(p => E.slice(k, k += p.length)), vec = { point: E[0], clause };
  const run = v => { const R = []; for (const asked of made) {
    const f = new Finder(A, point, asked, v), left = new Set(A.keys()); left.delete(asked); out.forEach(i => left.delete(i));
    const all = left.size; let got = 0, miss = 0, row = 0;
    while (left.size && row < STOP) { const i = f.next(left); left.delete(i); const s = made.includes(i); f.tell(i, s); if (s) { got++; row = 0; } else { miss++; row++; } }
    R.push([got / (made.length - 1), got === made.length - 1 ? 1 : 0, miss, (got + miss) / all]);
  } return R[0].map((_, c) => R.reduce((s, r) => s + r[c], 0) / R.length); };
  const keep = [...A.keys()].filter(i => !out.has(i)), hit = keep.filter(i => A[i].toLowerCase().includes(word)), g = hit.filter(i => made.includes(i)).length;
  rows.push({ q, point, others: made.length - 1, full: run(vec), words: run(null), find: [g / made.length, g === made.length ? 1 : 0, hit.length - g, hit.length / keep.length] });
  console.log(q.padEnd(5), point.slice(0, 46).padEnd(47), rows.at(-1).full.map(x => x.toFixed(2)).join(' '), '| words', rows.at(-1).words[0].toFixed(2), '| find', rows.at(-1).find[0].toFixed(2), Date.now() - t + 'ms');
}
for (const m of ['full', 'words', 'find']) console.log(m.padEnd(6), ['found', 'nobody missed', 'read for nothing', 'share read'].map((n, c) => n + ' ' + (rows.reduce((s, r) => s + r[m][c], 0) / rows.length).toFixed(3)).join('  '));
