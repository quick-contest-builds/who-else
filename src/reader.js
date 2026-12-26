// Loads the language model once, on this page. If it can't load, the finder falls back to matching words.
import { makeTokenizer, embed, clauses } from './rank.js';
const at = p => new URL('../' + p, import.meta.url).href;
let ready;
async function bytes(url, size, tell) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  if (!r.body) return new Uint8Array(await r.arrayBuffer());
  const parts = []; let n = 0;
  for (const rd = r.body.getReader(); ;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; tell(Math.min(1, n / size)); }
  const out = new Uint8Array(n); let k = 0; for (const p of parts) { out.set(p, k); k += p.length; } return out;
}
export function load(tell = () => {}) {
  return ready ??= (async () => {
    const ort = await import(at('vendor/ort.wasm.min.mjs')), got = [0, 0], S = [22903748, 14848852], step = i => x => { got[i] = x * S[i]; tell((got[0] + got[1]) / (S[0] + S[1])); };
    const [model, wasm, words] = await Promise.all([bytes(at('model/reader.onnx'), S[0], step(0)), bytes(at('vendor/ort-wasm-simd-threaded.wasm'), S[1], step(1)), fetch(at('model/words.txt')).then(r => { if (!r.ok) throw new Error('words ' + r.status); return r.text(); })]);
    ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = wasm; ort.env.wasm.wasmPaths = at('vendor/');
    return { ort, session: await ort.InferenceSession.create(model), tokenize: makeTokenizer(words) };
  })().catch(e => { ready = undefined; throw e; });
}
export async function understand(answers, point, ctx, tell) {
  const parts = answers.map(clauses), E = await embed([point, ...parts.flat()], ctx, tell); let k = 1;
  return { point: E[0], clause: parts.map(p => E.slice(k, k += p.length)) };
}
