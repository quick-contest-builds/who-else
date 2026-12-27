import { jobs } from './mind.js';
const canvas = (w, h) => new OffscreenCanvas(w, h);
self.onmessage = async ({ data: { id, job, arg } }) => {
  try { postMessage({ id, ok: await jobs[job](arg, (file, n) => postMessage({ file, n }), canvas) }); } catch (e) { postMessage({ id, bad: String(e?.message || e) }); }
};
