// Turns files from a phone or a scanner into pages, and pages into papers.
import { run, helpers } from './reader.js';
const LONG = 1800, natural = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const blobOf = c => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('picture')), 'image/jpeg', .82));
const shrink = (src, w, h, turn = 0) => {
  const k = Math.min(1, LONG / Math.max(w, h)), W = Math.round(w * k), H = Math.round(h * k), c = turn ? canvas(H, W) : canvas(W, H), g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  if (turn) { g.translate(turn > 0 ? H : 0, turn > 0 ? 0 : W); g.rotate(turn * Math.PI / 2); } g.drawImage(src, 0, 0, W, H); return c;
};
let pdf; const pdfjs = () => pdf ??= import(new URL('../vendor/pdf.min.mjs', import.meta.url).href).then(m => { m.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdf.worker.min.mjs', import.meta.url).href; return m; });

const small = c => { const k = Math.min(1, 300 / c.width), s = canvas(Math.round(c.width * k), Math.round(c.height * k)); s.getContext('2d').drawImage(c, 0, 0, s.width, s.height); return blobOf(s); };
const page = async c => ({ blob: await blobOf(c), small: await small(c), w: c.width, h: c.height });

// files -> pages, one at a time, in the order of their names (a phone names photos in the order they were taken)
export async function* pages(files, bad) {
  for (const f of [...files].sort((a, b) => natural.compare(a.name, b.name))) {
    try {
      if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
        const doc = await (await pdfjs()).getDocument({ data: new Uint8Array(await f.arrayBuffer()), isEvalSupported: false, wasmUrl: new URL('../vendor/pdfwasm/', import.meta.url).href }).promise;
        for (let n = 1; n <= doc.numPages; n++) { const p = await doc.getPage(n), v = p.getViewport({ scale: 1 }), s = p.getViewport({ scale: LONG / Math.max(v.width, v.height) }), c = canvas(Math.round(s.width), Math.round(s.height)); await p.render({ canvasContext: c.getContext('2d'), viewport: s, canvas: c }).promise; yield await page(c); p.cleanup(); }
      } else { const i = await createImageBitmap(f, { imageOrientation: 'from-image' }), c = shrink(i, i.width, i.height); i.close?.(); yield await page(c); }
    } catch (e) { console.warn(f.name, e); bad(f.name); }
  }
}
// Reads one page and turns it upright if it was photographed on its side
export async function readOne(p) {
  const go = async () => run('page', { image: await createImageBitmap(p.blob), w: p.w, h: p.h }, helpers());
  const r = await go().catch(e => { if (!e.worker) throw e; return go(); });            // a helper stopped: read this page here instead
  if (r.turn) {
    const i = await createImageBitmap(p.blob), c = shrink(i, p.w, p.h, r.turn); p.blob = await blobOf(c); p.small = await small(c); p.smallUrl = null; p.w = c.width; p.h = c.height;
  }
  return Object.assign(p, { lines: r.lines, parts: r.parts, vec: r.vec, sure: r.sure });
}
const HARD = .88, letters = p => p.lines.reduce((s, l) => s + l.text.length, 0);
export const isHard = pages => pages.every(p => letters(p) < 12) || pages.some(p => letters(p) >= 12 && p.sure < HARD);
// "Asha", "Asha, 31", "Asha, 31/40" or "Asha<tab>31" -> { name, total }
export function names(text) { return text.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const m = l.match(/^(.*?)[\t,;]\s*(\d+(?:\.\d+)?)(?:\s*\/\s*\d+(?:\.\d+)?)?$/); return m ? { name: m[1].trim(), total: +m[2] } : { name: l, total: null }; }); }
export function papers(list, each, who = [], title = '') {
  const rows = [];
  for (let k = 0; k < list.length; k += each) {
    const P = list.slice(k, k + each), n = rows.length, parts = [], vec = [];
    P.forEach((p, page) => p.parts.forEach((x, i) => { if (!p.vec[i]) return; parts.push({ ...x, page }); vec.push(p.vec[i]); }));
    rows.push({ name: who[n]?.name || `Paper ${n + 1}`, total: who[n]?.total ?? null, answer: P.flatMap(p => p.lines.map(l => l.text)).join(' '), mark: 0, hard: isHard(P), parts, vec, pics: P.map(({ blob, src, w, h, lines }) => ({ blob, src, w, h, lines: lines.map(l => l.boxes) })) });
  }
  return { kind: 'paper', questions: [{ title, max: Infinity, rows, fixes: [] }] };
}
