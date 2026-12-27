// Classes kept in this browser, so that a correction next week can still reach everyone.
const open = () => new Promise((ok, no) => { const r = indexedDB.open('who-else', 1); r.onupgradeneeded = () => r.result.createObjectStore('classes', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const go = async (how, f) => { const db = await open(); try { return await new Promise((ok, no) => { const t = db.transaction('classes', how), r = f(t.objectStore('classes')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); } finally { db.close(); } };
export const put = x => go('readwrite', s => s.put(x));
export const get = id => go('readonly', s => s.get(id));
export const drop = id => go('readwrite', s => s.delete(id));
export const list = async () => ((await go('readonly', s => s.getAll())) || []).map(({ id, label, papers }) => ({ id, label, papers })).sort((a, b) => b.id - a.id);
