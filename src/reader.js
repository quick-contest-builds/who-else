// Hands work to a few workers. Without workers (or OffscreenCanvas) the same work runs on the page, just less smoothly.
import { jobs, SIZE } from './mind.js';
const got = {}; let listener = () => {}, pool, n = 0;
export const need = { texts: ['vendor/ort-wasm-simd-threaded.wasm', 'model/reader.onnx'], page: Object.keys(SIZE) };
const heard = (f, x) => { got[f] = Math.max(got[f] || 0, x); listener(); };
export const loaded = kind => need[kind].reduce((s, f) => s + Math.min(got[f] || 0, SIZE[f]), 0) / need[kind].reduce((s, f) => s + SIZE[f], 0);
export const onLoad = f => { listener = f; };
class Hand {
  constructor() {
    this.w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); this.wait = new Map(); this.busy = 0;
    this.w.onmessage = ({ data: d }) => { if (d.file) return heard(d.file, d.n); const p = this.wait.get(d.id); this.wait.delete(d.id); this.busy--; d.bad ? p[1](new Error(d.bad)) : p[0](d.ok); };
    this.w.onerror = e => { e.preventDefault?.(); this.dead = true; for (const p of this.wait.values()) p[1](Object.assign(new Error('worker'), { worker: true })); this.wait.clear(); };
  }
  do(job, arg, move) { this.busy++; return new Promise((a, b) => { const id = ++n; this.wait.set(id, [a, b]); this.w.postMessage({ id, job, arg }, move); }); }
}
// One helper until it has downloaded everything, then more: they find the files in the browser's cache instead of fetching them again.
let warm = false; export const helpers = () => warm ? Math.max(1, Math.min(3, (globalThis.navigator?.hardwareConcurrency || 2) >> 1)) : 1;
function hands(k) {
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined' || pool === null) return null;
  pool ??= []; while (pool.length < k) pool.push(new Hand()); if (pool.some(h => h.dead)) { pool = null; return null; } return pool;
}
const pageCanvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
export async function run(job, arg, k = 1) {
  const p = hands(k);
  if (p) { const h = p.reduce((a, b) => b.busy < a.busy ? b : a); try { const r = await h.do(job, arg, arg.image?.close ? [arg.image] : []); if (job === 'page') warm = true; return r; } catch (e) { if (!e.worker) throw e; pool = null; if (arg.image) throw e; } }
  await new Promise(r => setTimeout(r, 0)); return jobs[job](arg, heard, pageCanvas);      // on the page itself: one at a time
}
