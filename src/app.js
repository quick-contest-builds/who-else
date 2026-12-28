import { readClass, csv } from './read.js';
import { Finder, clauses } from './rank.js';
import { Case, markNow } from './case.js';
import { run, onLoad, loaded, helpers } from './reader.js';
import { pages, readOne, papers, names, isHard } from './photos.js';
import * as keep from './keep.js';
import { SAMPLE, ASKED, POINT } from './sample.js';

const $ = id => document.getElementById(id), desk = $('desk'), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const n1 = x => String(+(+x).toFixed(2)), many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
let data, q, asked, raise, c = null, wordsOnly = false, token = 0, fixAt = -1, kept = null, sampleKind = 'paper';
const paper = () => data.kind === 'paper', row = () => q.rows[asked], safe = p => p.catch(e => { console.warn(e); });

/* ---- one answer, typed or photographed ---- */
const urls = new WeakMap(), url = p => p.src || urls.get(p.blob) || (urls.set(p.blob, URL.createObjectURL(p.blob)), urls.get(p.blob));
function typed(box, text, was, now, max, lit) {
  box.className = 'sheet' + (box.dataset.big ? ' big' : ''); box.replaceChildren();
  const m = el('span', 'm'); if (now != null && now !== was) m.append(el('s', '', n1(was)), el('span', 'stamp', n1(now))); else m.append(n1(was)); m.append(el('small', '', '/ ' + n1(max)));
  const p = el('div'), k = lit && lit.length < text.length ? text.indexOf(lit) : -1; if (k < 0) p.textContent = text; else p.append(text.slice(0, k), el('mark', '', lit), text.slice(k + lit.length)); box.append(m, p);
}
// part: which run of lines to light up. all: show the whole page.
function photo(box, r, part, { plus = null, all = false, page = null } = {}) {
  const at = r.parts[part]; if (page == null && r.pics.length > 1 && (all || !at)) { box.className = 'pages'; box.style.aspectRatio = ''; box.replaceChildren(...r.pics.map((_, k) => { const d = el('div'); photo(d, r, part, { all, page: k, plus: k ? null : plus }); return d; })); return; }
  const n = page ?? at?.page ?? 0, p = r.pics[n], L = at && (at.page || 0) === n ? p.lines.slice(at.from, at.from + at.n).flat() : []; box.replaceChildren(); box.className = 'photo' + (all ? ' all' : '');
  let x = 0, y = 0, w = 1, h = 1;
  if (!all && L.length) {
    const every = p.lines.flat(), tall = L.reduce((s, b) => s + b[3], 0) / L.length, l = Math.min(...every.map(b => b[0] - b[2] / 2)), rr = Math.max(...every.map(b => b[0] + b[2] / 2)), t = Math.min(...L.map(b => b[1] - b[3] / 2)), b = Math.max(...L.map(b => b[1] + b[3] / 2));
    x = Math.max(0, l - .02); w = Math.min(1, rr + .02) - x; y = Math.max(0, t - tall * 1.3); h = Math.min(1, b + tall * 1.3) - y;
  }
  else if (!all && p.lines.length) {                       // too hard to read: show everything that was written
    const every = p.lines.flat(), tall = every.map(b => b[3]).sort((a, b) => a - b)[every.length >> 1]; x = Math.max(0, Math.min(...every.map(b => b[0] - b[2] / 2)) - .03); w = Math.min(1, Math.max(...every.map(b => b[0] + b[2] / 2)) + .06) - x; if (w < .8) { x = Math.min(x, .2); w = .8; } y = Math.max(0, Math.min(...every.map(b => b[1])) - tall * 1.6); h = Math.min(1, Math.max(...every.map(b => b[1])) + tall * 2.4) - y;
  }
  box.style.aspectRatio = `${(w * p.w).toFixed(1)} / ${(h * p.h).toFixed(1)}`; const i = el('img'); i.src = url(p); i.alt = 'A student\'s handwritten answer'; i.decoding = 'async'; i.style.cssText = `width:${100 / w}%;left:${-x / w * 100}%;top:${-y / h * 100}%`; box.append(i);
  for (const [bx, by, bw, bh, a] of L) { const d = el('i', 'lit'); d.style.cssText = `left:${(bx - bw / 2 - x) / w * 100}%;top:${(by - bh / 2 - y) / h * 100}%;width:${bw / w * 100}%;height:${bh / h * 100}%;transform:rotate(${a}rad)`; box.append(d); }
  if (plus) box.append(el('span', 'plus stamp', '+' + n1(plus)));
}
const show1 = (box, i, { lit = null, now = null, all } = {}) => { const r = q.rows[i]; paper() ? photo(box, r, lit, { plus: now == null ? null : c?.raise ?? raise, all }) : typed(box, r.answer, c ? c.base[i] : markNow(q, i), now, q.max, lit == null ? null : r.parts[lit].t); };
const bestOf = i => c?.f && q.rows[i].vec?.length !== 0 ? c.f.at(i) : null;

/* ---- setting up ---- */
const step = s => { desk.dataset.step = s; for (const k of ['set', 'read', 'look', 'done']) $(k).hidden = s !== k; $('pointNote').hidden = s === 'set'; $('classbar').hidden = s === 'set'; };
const unit = () => q.max <= 1 ? q.max / 2 : .5;
function setAsked(i) { asked = i; const gap = i < 0 ? Infinity : q.max - markNow(q, i); raise = Math.min(q.max <= 1 ? q.max : 1, gap); draw(); }
function draw() {
  const who = asked >= 0; $('askedTag').textContent = who ? row().name + ' asked' : 'You spotted it'; $('askedSheet').hidden = !who; if (who) show1($('askedSheet'), asked, { lit: paper() ? row().start ?? null : null, now: paper() ? null : +(markNow(q, asked) + raise).toFixed(3), all: paper() && row().start == null });
  $('to').textContent = '+' + n1(raise); const top = who ? q.max - markNow(q, asked) : q.max; $('less').disabled = raise - unit() < 1e-9; $('more').disabled = raise + unit() > top + 1e-9;
  $('maxBox').hidden = paper(); if (!paper()) $('max').value = n1(q.max);
  $('fixes').hidden = !q.fixes.length; $('fixList').replaceChildren(...q.fixes.map((f, k) => { const li = el('li'), b = el('button', 'quiet', 'Remove'); b.type = 'button'; b.onclick = () => { q.fixes.splice(k, 1); save(); setQuestion(data.questions.indexOf(q), true); }; li.append(el('span', '', `${f.point}. +${n1(f.raise)} for ${many(f.up.length, 'student')}.`), b); return li; }));
}
$('less').onclick = () => { raise = +(raise - unit()).toFixed(3); draw(); };
$('more').onclick = () => { raise = +(raise + unit()).toFixed(3); draw(); };
$('max').onchange = e => { const v = +e.target.value, low = Math.max(...q.rows.map(r => r.mark)); if (v >= low && v > 0) { q.max = v; q.known = true; save(); } setQuestion(data.questions.indexOf(q), true); };

function setQuestion(i, same) {
  q = data.questions[i]; $('qTitle').textContent = q.title; $('qTitle').hidden = !q.title; const was = same ? asked : null;
  const can = q.rows.map((r, k) => k).filter(k => paper() || (markNow(q, k) < q.max && q.rows[k].answer.length > 2));
  $('who').replaceChildren(...can.map(k => new Option(paper() ? q.rows[k].name : `${q.rows[k].name} (${n1(markNow(q, k))})`, k)), new Option('Nobody, I spotted it myself', -1));
  $('who').value = can.includes(was) ? was : can[0] ?? -1; setAsked(+$('who').value); $('find').disabled = !can.length && !paper();
}
function setClass(d, note) {
  token++; c = null; fixAt = -1; data = d; $('qLabel').hidden = d.questions.length < 2; delete document.body.dataset.moved; $('question').replaceChildren(...d.questions.map((x, i) => new Option(x.title || `Question ${i + 1}`, i)));
  $('setNote').textContent = note; $('swap').hidden = !d.sample; $('swap').textContent = d.kind === 'paper' ? 'See it with typed answers' : 'See it with handwritten papers'; $('forget').hidden = !kept; $('point').value = ''; setQuestion(0);
  if (d.sample) { const k = q.rows.findIndex(r => r.name === ASKED); $('who').value = k; setAsked(k); $('point').value = POINT; }
  $('wait').hidden = true; step('set');
}
$('question').onchange = e => { token++; $('wait').hidden = true; setQuestion(+e.target.value); $('point').value = ''; };
$('who').onchange = e => { setAsked(+e.target.value); $('point').value = ''; };

/* ---- the sample: a made-up class, as papers or typed ---- */
let shelf;
async function sample(kind) {
  sampleKind = kind; kept = null; const t = readClass(SAMPLE); t.sample = true;
  if (kind === 'paper') try {
    shelf ??= await Promise.all([fetch('sample/class.json').then(r => r.json()), fetch('sample/meaning.bin').then(r => r.arrayBuffer())]); const { runs } = await import('./rank.js'), all = new Int8Array(shelf[1]); let k = 0;
    const vec = () => { const v = Float32Array.from(all.subarray(k, k += 384)), m = Math.hypot(...v) || 1; return v.map(x => x / m); };
    const d = papers(shelf[0].map(p => { const parts = runs(p.lines.map(l => l.text)); return { ...p, parts, vec: parts.map(vec) }; }), 1, shelf[0], t.questions[0].title); d.sample = true; d.point = vec(); d.questions[0].rows[0].start = 1;
    return setClass(d, 'A made-up class of 36, so you can try it now.');
  } catch (e) { console.warn(e); }
  setClass(t, 'A made-up class of 36, so you can try it now.');
}
$('swap').onclick = () => sample(sampleKind === 'paper' ? 'typed' : 'paper');

/* ---- finding ---- */
$('set').onsubmit = async e => {
  e.preventDefault(); const point = $('point').value.trim(); if (point.split(/\s+/).length < 2) { $('point').setCustomValidity('Write a few words, so there is something to look for.'); $('point').reportValidity(); return; }
  const me = ++token, Q = q; let v = null; $('find').disabled = true; $('wait').hidden = false; wordsOnly = false; $('waitText').textContent = 'Looking'; $('bar').value = 0;
  onLoad(() => { if (me === token) { $('bar').value = loaded('texts'); $('waitText').textContent = loaded('texts') < 1 ? 'Getting the reader ready (38 MB, first time only)' : `Reading ${many(Q.rows.length, 'answer')}`; } });
  for (const r of Q.rows) r.parts ??= clauses(r.answer).map(t => ({ t }));
  try {
    const todo = Q.rows.filter(r => !r.vec), flat = todo.flatMap(r => r.parts.map(p => p.t)), ready = data.sample && point === POINT && data.point, E = ready && !flat.length ? [ready] : await run('texts', [point, ...flat]);
    let k = 1; for (const r of todo) r.vec = E.slice(k, k += r.parts.length); v = { point: E[0], clause: Q.rows.map(r => r.vec) };
  } catch (err) { console.warn(err); wordsOnly = true; }
  if (me !== token) return; $('find').disabled = false; $('wait').hidden = true;
  const start = asked >= 0 && (wordsOnly || row().vec.length) ? asked : null;
  c = new Case(Q, asked, raise, new Finder(Q.rows.map(r => r.answer), point, start, v, { parts: Q.rows.map(r => r.parts.map(p => p.t)), loose: paper() })); c.stopAt = 3; fixAt = -1;
  $('pointText').textContent = point; $('yesText').textContent = `mark goes up by ${n1(raise)}`; if (start != null) show1($('askedSheet'), asked, { lit: bestOf(asked), now: paper() ? raise : c.newMark(asked) });
  document.body.dataset.moved = ''; if (c.now < 0) return glance(); step('read'); show(true); $('nowSheet').scrollIntoView({ block: 'nearest' });
};
$('point').oninput = () => $('point').setCustomValidity('');

function show(fresh) {
  dots(); if (c.now < 0) return c.hard.length ? glance() : finish(); const k = c.log.length, rest = c.unseen;
  $('nowTag').textContent = `Answer ${k + 1}` + (k ? '' : ', the closest one') + (wordsOnly ? ' (matching words only)' : ''); whole = false; $('whole').hidden = !paper(); $('whole').textContent = 'Whole page';
  show1($('nowSheet'), c.now, { lit: bestOf(c.now) }); if (fresh) { const s = $('nowSheet'); s.classList.remove('land'); void s.offsetWidth; s.classList.add('land'); }
  $('undo').style.visibility = k ? 'visible' : 'hidden'; const stop = c.streak >= c.stopAt; $('stop').hidden = !stop; $('early').hidden = stop || !k;
  if (stop) { $('stopText').textContent = `${c.streak} in a row didn't make the point. ${rest === 1 ? 'One is' : rest + ' are'} left, and you can check ${rest === 1 ? 'it' : 'them all'} at a glance.`; $('toLook').textContent = `Glance at the other ${rest}`; }
}
let whole = false, busy = false; $('whole').onclick = () => { whole = !whole; $('whole').textContent = whole ? 'Just the lines' : 'Whole page'; show1($('nowSheet'), c.now, { lit: bestOf(c.now), all: whole }); };
function say(what) {
  if (!c || desk.dataset.step !== 'read' || busy) return; const i = c.now;
  if (what === 'same') { busy = true; show1($('nowSheet'), i, { lit: bestOf(i), now: c.newMark(i), all: whole }); setTimeout(() => { busy = false; if (c) { c.tell(what); show(true); } }, 420); } else { c.tell(what); show(true); }
}
document.querySelectorAll('[data-say]').forEach(b => b.onclick = () => say(b.dataset.say));
$('undo').onclick = () => { if (!busy) { c.undo(); show(); } };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || $('take').open || /^(TEXTAREA|INPUT|SELECT)$/.test(e.target.tagName)) return;
  const w = { 1: 'same', 2: 'had', 3: 'no' }[e.key]; if (w) say(w); else if (e.key.toLowerCase() === 'u' && c?.log.length && desk.dataset.step === 'read') $('undo').click();
});

/* ---- everyone left, at a glance ---- */
function glance() {
  c.glance(); step('look'); dots(); const list = c.rest();
  $('lookText').textContent = `Tick any that make the point.` + (c.hard.length ? ` The first ${c.hard.length === 1 ? 'one was' : c.hard.length + ' were'} too hard for the reader, so look closely.` : '');
  $('strips').replaceChildren(...list.map(i => { const b = el('button', 'strip'), box = el('div'), hard = q.rows[i].hard; b.type = 'button'; b.setAttribute('aria-pressed', c.look.has(i)); if (hard) b.classList.add('hard');
    if (paper()) photo(box, q.rows[i], hard ? null : bestOf(i)); else { box.className = 'line'; box.textContent = q.rows[i].answer; } b.append(box, el('span', 'tick')); b.onclick = () => { c.pick(i); b.setAttribute('aria-pressed', c.look.has(i)); dots(); }; return b; }));
  if (innerWidth < 821) desk.scrollIntoView(); else scrollTo({ top: 0 });
}
$('toLook').onclick = $('back').onclick = glance; $('lookDone').onclick = $('early').onclick = $('skip').onclick = () => finish();

function dots() {
  const st = new Map(c.log), over = desk.dataset.step !== 'read', up = new Set(c.raised);
  $('dots').replaceChildren(...q.rows.map((r, i) => el('i', i === c.asked ? 'asked' : up.has(i) ? 'same' : st.get(i) || (c.left.has(i) || r.hard ? (i === c.now && !over ? 'now' : c.look ? 'no' : '') : 'skip'))));
  const t = [`${many(up.size, 'mark')} up`, `${c.start - c.unseen - up.size} seen with no change`, c.unseen && `${c.unseen} not seen`, c.full && `${c.full} already had full marks`, c.blank && `${c.blank} blank`].filter(Boolean).join(', ');
  $('dots').setAttribute('aria-label', t); $('key').textContent = `The whole class: ${t}.`;
}

/* ---- the result ---- */
const total = i => { const r = q.rows[i]; return r.total == null ? null : [r.total, +(r.total + markNow(q, i)).toFixed(3)]; };
const change = i => paper() ? (total(i) ? total(i).map(n1).join(' \u2192 ') : '+' + n1(markNow(q, i))) : `${n1(q.rows[i].mark)} \u2192 ${n1(markNow(q, i))}`;
function finish() {
  const f = c.fix($('pointText').textContent); if (fixAt < 0) fixAt = q.fixes.push(f) - 1; else q.fixes[fixAt] = f; save(); step('done'); dots(); const up = c.raised, who = asked >= 0 ? row().name : null;
  $('doneHead').textContent = who ? (up.length ? `${who} asked. ${up.length === 1 ? 'One more student' : `${up.length} more students`} deserved it too.` : `Nobody else ${c.unseen ? 'you saw ' : ''}made ${who}'s point.`) : `${up.length === 1 ? 'One student' : `${up.length} students`} made the point.`;
  $('doneSub').textContent = (c.unseen ? `${many(c.unseen, 'answer')} ${c.unseen === 1 ? "wasn't" : "weren't"} seen.` : 'Everyone in the class has been checked.') + (c.unseen && c.hard.length ? ` ${c.hard.length === 1 ? 'One of them was' : `${c.hard.length} of them were`} too hard for the reader, so only you can check.` : '');
  $('back').hidden = !c.start; $('back').textContent = c.look ? 'Change the ticks' : 'Glance at the rest';
  const item = (i, note) => { const li = el('li'), p = el('p'); p.append(el('b', '', q.rows[i].name + note), el('span', '', change(i))); li.append(p); if (paper()) { const b = el('div'); photo(b, q.rows[i], q.rows[i].hard ? null : bestOf(i)); li.append(b); } else li.append(el('q', '', q.rows[i].parts[bestOf(i) ?? 0].t)); return li; };
  $('list').replaceChildren(...(who ? [item(asked, ', who asked')] : []), ...up.map(i => item(i, ''))); $('copy').hidden = !up.length; $('marks').textContent = paper() ? 'Copy the list of changes' : 'Copy the new marks'; $('said').textContent = ''; $('byHand').hidden = true; $('doneHead').focus({ preventScroll: true });
  if (innerWidth < 821) desk.scrollIntoView();
}
$('again').onclick = () => { token++; c = null; fixAt = -1; delete document.body.dataset.moved; step('set'); $('point').value = ''; setQuestion(data.questions.indexOf(q)); };
const reasons = i => q.fixes.filter(f => f.up.includes(i)).map(f => `${f.point} (+${n1(f.raise)})`).join('; ');
const table = () => paper() ? [['Name', 'Change', ...(q.rows.some(r => r.total != null) ? ['Old total', 'New total'] : []), 'Why'], ...q.rows.map((r, i) => [r.name, n1(markNow(q, i)), ...(q.rows.some(r => r.total != null) ? total(i)?.map(n1) || ['', ''] : []), reasons(i)])]
  : [['Name', 'Answer', 'Old mark', 'New mark', 'Out of', 'Why'], ...q.rows.map((r, i) => [r.name, r.answer, n1(r.mark), n1(markNow(q, i)), n1(q.max), reasons(i)])];
// typed: one column, in the order of the teacher's own sheet, with a gap wherever a row had no mark. papers: only what changed.
const toPaste = () => { if (paper()) return q.rows.map((r, i) => [r.name, change(i), i]).filter(x => markNow(q, x[2])).map(x => `${x[0]}\t${x[1]}`).join('\n'); const a = Array(q.count).fill(''); q.rows.forEach((r, i) => { a[r.line] = n1(markNow(q, i)); }); return a.join('\n'); };
const copy = async (t, ok) => { const b = $('byHand'); try { await navigator.clipboard.writeText(t); b.hidden = true; $('said').textContent = ok; } catch { b.value = t; b.hidden = false; b.focus(); b.select(); $('said').textContent = "This browser didn't allow copying. The text is in the box: press Ctrl+C, or hold and choose Copy."; } };
$('marks').onclick = () => copy(toPaste(), paper() ? 'Copied each student whose mark changed.' : `Copied ${many(q.count, 'mark')}, in the order of your sheet. Click the first cell of a new column there and paste.`);
$('save').onclick = () => { const a = el('a'), u = URL.createObjectURL(new Blob(['\uFEFF' + csv(table())], { type: 'text/csv' })); a.href = u; a.download = 'new-marks.csv'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 9e3); $('said').textContent = 'Your browser should now save new-marks.csv. If nothing happens, use Copy.'; };
$('copy').onclick = () => copy(c.raised.map(i => `To ${q.rows[i].name}:\nI looked again at everyone's answers${q.title ? ` to "${q.title}"` : ''}. Yours makes a point that I now accept, so your mark goes up by ${n1(paper() ? c.raise : c.newMark(i) - c.base[i])}. The point: ${$('pointText').textContent}.`).join('\n\n'), `Copied ${many(c.raised.length, 'note')}, one for each student.`);

/* ---- bringing a class in ---- */
let pile = [], waiting = [], active = 0, spent = [], failed = [];
const tab = k => { $('take').dataset.tab = k; for (const b of $('tabs').children) b.setAttribute('aria-selected', b.dataset.tab === k); $('byPhoto').hidden = k !== 'photo'; $('byText').hidden = k !== 'text'; };
$('tabs').onclick = e => e.target.dataset.tab && tab(e.target.dataset.tab);
$('own').onclick = () => { $('bad').textContent = ''; $('take').showModal(); shelves(); };
async function add(files) {
  $('bad').textContent = ''; failed = []; const list = [...files]; if (!list.length) return; $('state').textContent = 'Opening your files';
  for await (const p of pages(list, n => failed.push(n))) { pile.push(p); waiting.push(p); thumbs(); pump(); }
  if (failed.length) $('bad').textContent = `I couldn't open ${failed.slice(0, 3).join(', ')}${failed.length > 3 ? ` and ${failed.length - 3} more` : ''}. Photos (JPEG or PNG) and PDFs work.`; state();
}
function pump() {
  while (active < helpers() && waiting.length) {
    const p = waiting.shift(), t = performance.now(); active++;
    readOne(p).then(() => { spent.push(performance.now() - t); }, e => { console.warn(e); p.lost = true; Object.assign(p, { lines: [], parts: [], vec: [], sure: 0 }); if (loaded('page') < 1) $('bad').textContent = "The reader couldn't load. Check your connection, then reload this page and add the photos again."; }).finally(() => { active--; thumbs(); pump(); });
  } state();
}
const each = () => +$('each').value, papersNow = () => Math.ceil(pile.length / each());
function state() {
  const done = pile.filter(p => p.vec).length, all = pile.length, left = all - done, lost = pile.filter(p => p.lost).length; $('usePile').disabled = !all || left > 0 || all % each() > 0 || papersNow() < 2;
  const pace = spent.length ? spent.slice(-6).reduce((a, b) => a + b) / Math.min(6, spent.length) / Math.max(1, Math.min(helpers(), left)) : 0, s = Math.round(pace * left / 1000);
  $('pileBar').hidden = !left; $('pileBar').value = all ? done / all : 0; onLoad(() => { if (!spent.length && pile.length) $('state').textContent = loaded('page') < 1 ? `Getting the reader ready, ${Math.round(loaded('page') * 100)}% of 49 MB, first time only` : `Reading page 1 of ${pile.length}`; });
  $('state').textContent = !all ? '' : left ? `Read ${done} of ${many(all, 'page')}.` + (s ? ` About ${s < 90 ? many(Math.max(5, Math.ceil(s / 5) * 5), 'second') : many(Math.ceil(s / 60), 'minute')} to go.` : '') : all % each() ? `${many(all, 'page')} don't divide into papers of ${each()}. Is one missing?` : `${many(papersNow(), 'paper')} ready.` + (lost ? ` ${many(lost, 'page')} couldn't be read, so you'll be shown ${lost === 1 ? 'it' : 'them'}.` : '');
  const n = names($('names').value).length; $('nameNote').textContent = n && all && n !== papersNow() ? `That is ${many(n, 'name')} for ${many(papersNow(), 'paper')}.` : '';
}
let big = null; const shift = (p, by) => { const i = pile.indexOf(p), j = i + by; if (j < 0 || j >= pile.length) return; [pile[i], pile[j]] = [pile[j], pile[i]]; thumbs(); state(); };
$('flip').onclick = () => { pile.reverse(); thumbs(); state(); };
function thumbs() {
  const N = names($('names').value), k = each(); $('flip').hidden = pile.length < 2; $('lend').hidden = pile.length > 0;
  $('thumbs').replaceChildren(...pile.map((p, i) => { const f = el('figure', (p.vec ? '' : 'wait') + (p === big ? ' open' : '')), o = el('button', 'see'), m = el('img'), x = el('button', 'cut', '\u00d7'); m.src = p === big || !p.small ? url(p) : p.smallUrl ??= URL.createObjectURL(p.small); m.alt = ''; o.type = 'button'; o.setAttribute('aria-label', `${p === big ? 'Close' : 'Look at'} page ${i + 1}`); o.onclick = () => { big = p === big ? null : p; thumbs(); }; o.append(m); x.type = 'button'; x.setAttribute('aria-label', `Remove page ${i + 1}`); x.onclick = () => { pile = pile.filter(y => y !== p); waiting = waiting.filter(y => y !== p); thumbs(); state(); }; f.append(o, el('figcaption', '', (N[Math.floor(i / k)]?.name || `Paper ${Math.floor(i / k) + 1}`) + (k > 1 ? `, page ${i % k + 1}` : '')), x); if (p === big) { const r = el('p', 'moves'); for (const [t, by, no] of [['Move earlier', -1, !i], ['Move later', 1, i === pile.length - 1]]) { const b = el('button', 'quiet', t); b.type = 'button'; b.disabled = no; b.onclick = () => shift(p, by); r.append(b); } f.append(r); } return f; }));
}
$('photos').onchange = e => { const f = [...e.target.files]; e.target.value = ''; add(f); };
$('lend').onclick = async () => {
  $('lend').hidden = true;
  try { add(await Promise.all([1, 5, 8, 12, 17, 21, 28, 30].map(async n => { const f = String(n).padStart(2, '0') + '.jpg', r = await fetch(`sample/${f}`); if (!r.ok) throw new Error(f); return new File([await r.blob()], f, { type: 'image/jpeg' }); }))); $('title').value ||= 'A steel nail sinks, but a steel ship floats. Why?'; }
  catch (e) { console.warn(e); $('lend').hidden = false; $('bad').textContent = "The sample photos didn't load. Check your connection and try again."; }
};
$('drop').ondragover = e => { e.preventDefault(); $('drop').classList.add('over'); }; $('drop').ondragleave = () => $('drop').classList.remove('over'); $('drop').ondrop = e => { e.preventDefault(); $('drop').classList.remove('over'); add(e.dataTransfer.files); };
$('each').onchange = $('names').oninput = () => { thumbs(); state(); };
const today = () => new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
async function begin(d, note) {
  $('take').close(); kept = null;
  if ($('keepIt').checked) { const id = Date.now(), label = $('label').value.trim() || `Class, ${today()}`; try { await keep.put({ id, label, papers: d.questions[0].rows.length, data: d }); kept = { id, label }; } catch (e) { console.warn(e); note += " This browser didn't let me keep the class, so finish before you close the page."; } }
  setClass(d, note + (kept ? ` Kept on this device as "${kept.label}".` : '')); $('label').value = ''; desk.scrollIntoView({ block: 'start' });
}
$('usePile').onclick = () => { const d = papers(pile, each(), names($('names').value), $('title').value.trim()), hard = d.questions[0].rows.filter(r => r.hard).length; pile = []; spent = []; $('names').value = $('title').value = ''; thumbs(); state(); begin(d, `${many(d.questions[0].rows.length, 'paper')} read.` + (hard ? ` ${many(hard, 'paper')} ${hard === 1 ? 'was' : 'were'} hard to read, and will be shown to you.` : '')); };
const use = t => { const d = readClass(t); if (d.error) { $('bad').textContent = d.error; return; } $('text').value = ''; const x = d.questions[0]; begin(d, `${many(x.rows.length, 'answer')} read.` + (d.skipped ? ` ${many(d.skipped, 'row')} had no mark and ${d.skipped === 1 ? 'was' : 'were'} left out.` : '') + (x.known ? '' : ' Check that Full marks is right.')); };
$('use').onclick = () => $('text').value.trim() ? use($('text').value) : ($('bad').textContent = 'Paste your table above first.');
$('file').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) use(await f.text()); };

/* ---- classes kept on this device ---- */
const save = () => { if (kept) safe(keep.put({ ...kept, papers: data.questions[0].rows.length, data })); };
async function shelves() {
  let l = []; try { l = await keep.list(); } catch (e) { console.warn(e); } $('shelf').hidden = !l.length;
  $('shelfList').replaceChildren(...l.map(x => { const li = el('li'), o = el('button', 'quiet', x.label), d = el('button', 'quiet', 'Delete'); o.onclick = async () => { const k = await safe(keep.get(x.id)); if (!k) return; kept = { id: x.id, label: x.label }; $('take').close(); setClass(k.data, `"${x.label}", kept on this device.`); }; d.onclick = async () => { if (d.dataset.sure) { await safe(keep.drop(x.id)); if (kept?.id === x.id) { kept = null; $('forget').hidden = true; } shelves(); } else { d.dataset.sure = 1; d.textContent = 'Delete for good?'; } }; li.append(o, el('small', '', many(x.papers, 'student')), d); return li; }));
}
$('forget').onclick = async () => { const b = $('forget'); if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Delete for good?'; return; } delete b.dataset.sure; b.textContent = 'Delete this class from this device'; await safe(keep.drop(kept.id)); kept = null; sample('paper'); };
for (const t of ['dragover', 'drop']) addEventListener(t, e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); });
addEventListener('beforeunload', e => { if (pile.length || (c?.log.length && !data.sample && !kept)) e.preventDefault(); });
tab('photo'); state(); sample('paper');
