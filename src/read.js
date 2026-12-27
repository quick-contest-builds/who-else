// Reads a class: a pasted table, a CSV, or a Google Forms quiz export ("Question", "Question [Score]").
export function grid(text) {
  text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const first = text.slice(0, (text + '\n').indexOf('\n'));
  const sep = first.includes('\t') ? '\t' : (first.split(';').length > first.split(',').length ? ';' : ',');
  const rows = [[]]; let cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"' && !cell.trim()) { q = true; cell = ''; }
    else if (c === sep) { rows.at(-1).push(cell.trim()); cell = ''; }
    else if (c === '\n') { rows.at(-1).push(cell.trim()); cell = ''; rows.push([]); }
    else cell += c;
  }
  rows.at(-1).push(cell.trim());
  return rows.filter(r => r.some(Boolean));
}
// "2", "2.5", "1.00 / 3", "2/3" -> { mark, max }
export function mark(s) {
  const m = String(s ?? '').trim().match(/^(\d+(?:[.,]\d+)?)(?:\s*(?:\/|out of)\s*(\d+(?:[.,]\d+)?))?$/i);
  return m ? { mark: +m[1].replace(',', '.'), max: m[2] ? +m[2].replace(',', '.') : null } : null;
}
const NAME = /^(full |student |first )?names?$|student|username|e-?mail|roll|reg(ister|istration)?\b.*(no|number)|^id$/i;
const MARK = /mark|score|points?|grade/i, MAX = /^(max|out of|total marks|full marks)/i;

// -> { questions: [{ title, max, known, rows: [{ name, answer, mark, line }], count }], skipped } or { error }
export function readClass(text) {
  const g = grid(text); if (g.length < 2) return { error: 'There is only one row here. Copy the whole table, with its headings.' };
  const head = g[0], body = g.slice(1), col = c => body.map(r => r[c] ?? '');
  const forms = head.map((h, c) => { const m = h.match(/^(.*?)\s*\[score\]$/i); return m && [m[1].trim(), c]; }).filter(Boolean);
  let name = head.findIndex(h => /^(full |student )?name$/i.test(h)); if (name < 0) name = head.findIndex(h => /name/i.test(h) && !/user/i.test(h) && h.length < 40); if (name < 0) name = head.findIndex(h => NAME.test(h) && h.length < 40);
  const pairs = [];
  if (forms.length) for (const [t, s] of forms) { const a = head.findIndex(h => h.trim() === t); if (a >= 0 && a !== name) pairs.push([t, a, s]); }
  else {
    const s = head.findIndex((h, c) => c !== name && MARK.test(h) && !MAX.test(h) && col(c).filter(x => mark(x)).length >= body.length * .6);
    let a = head.findIndex((h, c) => c !== name && c !== s && /answer|response/i.test(h));
    if (a < 0) { let L = 0; head.forEach((h, c) => { if (c === name || c === s) return; const l = col(c).reduce((x, y) => x + y.length, 0); if (l > L) { L = l; a = c; } }); }
    if (s >= 0 && a >= 0) pairs.push([/^(answers?|responses?|student answer)$/i.test(head[a]) ? '' : head[a], a, s]);
  }
  if (!pairs.length) return { error: 'I need one column of answers and one of marks. Name the headings Name, Answer and Mark.' };
  const mx = head.findIndex(h => MAX.test(h)); let skipped = 0;
  const questions = pairs.map(([title, a, s]) => {
    const rows = [], tops = [];
    body.forEach((r, i) => { const m = mark(r[s]), x = (r[a] ?? '').trim(); if (!m) { skipped++; return; } if (m.max) tops.push(m.max); rows.push({ name: (name >= 0 && r[name]) || `Student ${i + 1}`, answer: x, mark: m.mark, line: i }); });
    const given = mx >= 0 ? mark(body[0][mx])?.mark : null;
    return { title, max: given || (tops.length ? Math.max(...tops) : Math.max(...rows.map(r => r.mark), 1)), known: !!(given || tops.length), rows, count: body.length, fixes: [] };
  }).filter(q => q.rows.filter(r => r.answer.split(/\s+/).length >= 3).length >= 3);
  return questions.length ? { kind: 'typed', questions, skipped } : { error: 'These answers are too short to compare. This works on answers of a few words or more.' };
}
export const csv = rows => rows.map(r => r.map(v => { v = String(v); if (/^[=+\-@\t]/.test(v) && !/^-?\d+(\.\d+)?$/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',')).join('\r\n');
