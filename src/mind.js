// The two small models, loaded once. Runs inside a worker when it can, on the page when it can't.
import { makeTokenizer, embed, runs } from './rank.js';
import { readPage } from './hand.js';
const at = p => new URL('../' + p, import.meta.url).href;
export const SIZE = { 'vendor/ort-wasm-simd-threaded.wasm': 14848852, 'model/reader.onnx': 22903748, 'model/lines.onnx': 5049118, 'model/letters.onnx': 6119855 };
async function bytes(p, tell) {
  const r = await fetch(at(p)); if (!r.ok) throw new Error(p + ' ' + r.status);
  if (!r.body) { const b = new Uint8Array(await r.arrayBuffer()); tell(p, b.length); return b; }
  const parts = []; let n = 0;
  for (const rd = r.body.getReader(); ;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; tell(p, n); }
  const out = new Uint8Array(n); let k = 0; for (const x of parts) { out.set(x, k); k += x.length; } return out;
}
const text = async p => { const r = await fetch(at(p)); if (!r.ok) throw new Error(p + ' ' + r.status); return r.text(); };
const once = f => { let p; return (...a) => p ??= f(...a).catch(e => { p = undefined; throw e; }); };
const engine = once(async tell => {
  const [ort, wasm] = await Promise.all([import(at('vendor/ort.wasm.min.mjs')), bytes('vendor/ort-wasm-simd-threaded.wasm', tell)]);
  ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = wasm; ort.env.wasm.wasmPaths = at('vendor/'); return ort;
});
const meaning = once(async tell => { const [ort, m, w] = await Promise.all([engine(tell), bytes('model/reader.onnx', tell), text('model/words.txt')]); return { ort, session: await ort.InferenceSession.create(m), tokenize: makeTokenizer(w) }; });
const hand = once(async tell => { const [ort, a, b, l] = await Promise.all([engine(tell), bytes('model/lines.onnx', tell), bytes('model/letters.onnx', tell), text('model/letters.txt')]); return { ort, lines: await ort.InferenceSession.create(a), words: await ort.InferenceSession.create(b), letters: l.split('\n') }; });

export const jobs = {
  // texts -> one vector each
  async texts(list, tell) { return embed(list, await meaning(tell)); },
  // a photo (anything drawImage takes) -> its lines, where they are, and a vector for every run of lines
  async page({ image, w, h }, tell, canvas) {
    const tools = await hand(tell), r = await readPage(image, w, h, { ...tools, canvas }); image.close?.();
    const parts = runs(r.lines.map(l => l.text)); return { ...r, parts, vec: r.lines.length ? await embed(parts.map(p => p.t), await meaning(tell)) : [] };
  },
};
