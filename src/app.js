import { readClass, csv } from './read.js';
import { Finder } from './rank.js';
import { Case } from './case.js';
import { load, understand } from './reader.js';
import { SAMPLE, ASKED, TO, POINT } from './sample.js';

const $ = id => document.getElementById(id), desk = $('desk');
const n1 = x => String(+(+x).toFixed(2)), many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
let data, q, asked, to, c = null, sample = true, wordsOnly = false, token = 0;

function sheet(el, text, was, now, max, lit) {
  el.replaceChildren();
  const m = document.createElement('span'); m.className = 'm';
  if (now != null && now !== was) { const s = document.createElement('s'); s.textContent = n1(was); const b = document.createElement('span'); b.textContent = n1(now); b.className = 'stamp'; m.append(s, b); } else m.append(n1(was));
  const o = document.createElement('small'); o.textContent = '/ ' + n1(max); m.append(o);
  const p = document.createElement('div'), k = lit && lit.length < text.length ? text.indexOf(lit) : -1;
  if (k < 0) p.textContent = text; else { const h = document.createElement('mark'); h.textContent = lit; p.append(text.slice(0, k), h, text.slice(k + lit.length)); }
  el.append(m, p);
}
const step = s => { desk.dataset.step = s; $('set').hidden = s !== 'set'; $('read').hidden = s !== 'read'; $('done').hidden = s !== 'done'; $('pointNote').hidden = s === 'set'; $('classbar').hidden = s === 'set'; };
const row = () => q.rows[asked];

function setAsked(i, mark) {
  asked = i; const r = row(), gap = q.max - r.mark, unit = q.max >= 1 && gap >= 1 ? 1 : gap;
  to = mark ?? +(r.mark + unit).toFixed(3); draw();
}
function draw() {
  const r = row(); $('askedTag').textContent = r.name + ' asked'; sheet($('askedSheet'), r.answer, r.mark, to, q.max);
  $('was').textContent = n1(r.mark); $('to').textContent = n1(to); $('of').textContent = 'out of ' + n1(q.max);
  const s = size(); $('less').disabled = to - s <= r.mark + 1e-9; $('more').disabled = to >= q.max;
}
const size = () => q.max >= 1 && q.rows.every(r => Number.isInteger(r.mark)) ? (q.max <= 5 ? .5 : 1) : .5;
$('less').onclick = () => { to = +Math.max(row().mark + size(), to - size()).toFixed(3); draw(); };
$('more').onclick = () => { to = +Math.min(q.max, to + size()).toFixed(3); draw(); };

function setQuestion(i) {
  q = data.questions[i]; $('qTitle').textContent = q.title; $('qTitle').hidden = !q.title;
  const can = q.rows.map((r, k) => [r, k]).filter(([r]) => r.mark < q.max && r.answer.length > 2);
  $('who').replaceChildren(...can.map(([r, k]) => new Option(`${r.name} (${n1(r.mark)})`, k)));
  if (can.length) setAsked(can[0][1]);
  $('find').disabled = !can.length; if (!can.length) $('setNote').textContent = 'Everyone already has full marks on this question.';
}
function setClass(d, isSample) {
  token++; c = null; sample = isSample; data = d; $('qLabel').hidden = d.questions.length < 2; $('own').textContent = isSample ? 'Use my class' : 'Use another class';
  $('question').replaceChildren(...d.questions.map((x, i) => new Option(x.title || `Question ${i + 1}`, i)));
  $('setNote').textContent = isSample ? 'An invented class of 36, so you can try it now.' : `${many(d.questions[0].rows.length, 'answer')} read.` + (d.skipped ? ` ${many(d.skipped, 'row')} had no mark and ${d.skipped === 1 ? 'was' : 'were'} left out.` : '');
  setQuestion(0); $('point').value = '';
  if (isSample) { const k = q.rows.findIndex(r => r.name === ASKED); $('who').value = k; setAsked(k, TO); $('point').value = POINT; }
  $('wait').hidden = true; step('set');
}
$('question').onchange = e => { setQuestion(+e.target.value); $('point').value = ''; };
$('who').onchange = e => { setAsked(+e.target.value); $('point').value = ''; };

$('set').onsubmit = async e => {
  e.preventDefault(); const point = $('point').value.trim(); if (point.split(/\s+/).length < 2) { $('point').setCustomValidity('Write a few words, so there is something to look for.'); $('point').reportValidity(); return; }
  const me = ++token, A = q.rows.map(r => r.answer); let v = null; $('find').disabled = true; $('wait').hidden = false; wordsOnly = false;
  const tell = (t, x) => { if (me === token) { $('waitText').textContent = t; $('bar').value = x; } };
  try {
    tell('Getting the reader ready (38 MB, first time only)', 0);
    const ctx = await load(x => tell('Getting the reader ready (38 MB, first time only)', x));
    tell(`Reading ${many(A.length, 'answer')}`, 0); await new Promise(r => setTimeout(r, 30));
    v = await understand(A, point, ctx, x => tell(`Reading ${many(A.length, 'answer')}`, x));
  } catch (err) { console.warn(err); wordsOnly = true; }
  if (me !== token) return;
  $('find').disabled = false; $('wait').hidden = true;
  c = new Case(q, asked, to, new Finder(A, point, asked, v)); c.stopAt = 3; $('pointText').textContent = point; $('yesText').textContent = `mark goes up by ${n1(c.raise)}`;
  document.body.dataset.moved = ''; step('read'); show(true); $('nowSheet').scrollIntoView({ block: 'nearest' });
};
$('point').oninput = () => $('point').setCustomValidity('');

function show(fresh) {
  dots(); if (c.now < 0) return finish();
  const r = q.rows[c.now], k = c.log.length;
  $('nowTag').textContent = `Answer ${k + 1}` + (k ? '' : ', the closest one') + (wordsOnly ? ' (matching words only)' : '');
  sheet($('nowSheet'), r.answer, r.mark, null, q.max, c.f.bestText(c.now)); if (fresh) { const s = $('nowSheet'); s.classList.remove('land'); void s.offsetWidth; s.classList.add('land'); }
  $('undo').style.visibility = k ? 'visible' : 'hidden';
  const stop = c.streak >= c.stopAt; $('stop').hidden = !stop; $('finishEarly').hidden = stop || !k;
  if (stop) $('stopText').textContent = `${c.streak} in a row didn't make the point, and the ${c.left.size === 1 ? 'last answer is' : `other ${c.left.size} are`} less alike. You can stop here, or keep reading to be sure.`;
}
let busy = false;
function say(what) {
  if (!c || desk.dataset.step !== 'read' || busy) return;
  const i = c.now, r = q.rows[i];
  if (what === 'same') { busy = true; sheet($('nowSheet'), r.answer, r.mark, c.newMark(i), q.max, c.f.bestText(i)); setTimeout(() => { busy = false; if (c) { c.tell(what); show(true); } }, 420); }
  else { c.tell(what); show(true); }
}
document.querySelectorAll('[data-say]').forEach(b => b.onclick = () => say(b.dataset.say));
$('undo').onclick = () => { if (!busy) { c.undo(); show(); } };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || $('paste').open || /^(TEXTAREA|INPUT|SELECT)$/.test(e.target.tagName)) return;
  const w = { 1: 'same', 2: 'had', 3: 'no' }[e.key]; if (w) say(w); else if (e.key.toLowerCase() === 'u' && c?.log.length && desk.dataset.step === 'read') $('undo').click();
});

function dots() {
  const st = new Map(c.log), done = desk.dataset.step === 'done';
  $('dots').replaceChildren(...q.rows.map((r, i) => { const d = document.createElement('i'); d.className = i === c.asked ? 'asked' : st.get(i) || (c.left.has(i) ? (i === c.now && !done ? 'now' : '') : 'skip'); return d; }));
  const t = `${many(c.raised.length, 'mark')} up, ${c.log.length - c.raised.length} read with no change, ${c.left.size} not read` + (c.full ? `, ${c.full} already had full marks` : '') + (c.blank ? `, ${c.blank} blank` : '');
  $('dots').setAttribute('aria-label', t); $('key').textContent = `The whole class: ${t}.`;
}
function finish() {
  step('done'); dots(); const up = c.raised, r = row();
  $('doneHead').textContent = up.length ? `${r.name} asked. ${up.length === 1 ? 'One more student' : `${up.length} more students`} deserved it too.` : `Nobody else you read made ${r.name}'s point.`;
  $('doneSub').textContent = `You read ${c.log.length} of ${many(c.start, 'answer')}.` + (c.left.size ? ` ${c.left.size} ${c.left.size === 1 ? "wasn't" : "weren't"} read.` : ' That is everyone.') + (up.length ? ' Names appear only now, so they couldn\'t sway you.' : '');
  const item = (i, note) => { const x = q.rows[i], li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span'), t = document.createElement('q'); b.textContent = x.name + note; s.textContent = `${n1(x.mark)} \u2192 ${n1(i === c.asked ? c.to : c.newMark(i))}`; t.textContent = i === c.asked ? x.answer : c.f.bestText(i); const p = document.createElement('p'); p.append(b, s); li.append(p, t); return li; };
  $('list').replaceChildren(item(c.asked, ', who asked'), ...up.map(i => item(i, ''))); $('back').hidden = !c.left.size; $('copy').hidden = !up.length; $('said').textContent = ''; $('doneHead').focus({ preventScroll: true });
  if (innerWidth < 821) desk.scrollIntoView();
}
$('finish').onclick = $('finishEarly').onclick = finish;
$('back').onclick = () => { c.stopAt = c.streak + 3; step('read'); show(true); };
$('again').onclick = () => { token++; c = null; delete document.body.dataset.moved; if (sample) return setClass(readClass(SAMPLE), true); step('set'); $('point').value = ''; draw(); };
const table = () => { const st = new Map(c.log); return [['Name', 'Answer', 'Old mark', 'New mark', 'Out of', 'What happened'], ...q.rows.map((r, i) => [r.name, r.answer, n1(r.mark), n1(i === c.asked ? c.to : st.get(i) === 'same' ? c.newMark(i) : r.mark), n1(q.max), i === c.asked ? 'Asked' : { same: 'Made the same point, mark went up', had: 'Made the point, already counted', no: 'Read, a different point' }[st.get(i)] || (c.left.has(i) ? 'Not read' : r.mark >= q.max ? 'Already had full marks' : 'No answer')])]; };
$('save').onclick = () => { const a = document.createElement('a'), u = URL.createObjectURL(new Blob(['\uFEFF' + csv(table())], { type: 'text/csv' })); a.href = u; a.download = 'new-marks.csv'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 9e3); $('said').textContent = 'Saved as new-marks.csv.'; };
$('copy').onclick = async () => {
  const t = c.raised.map(i => `To ${q.rows[i].name}:\nI looked again at everyone's answers${q.title ? ` to "${q.title}"` : ''}. You also made a point that I now accept, so your mark goes from ${n1(q.rows[i].mark)} to ${n1(c.newMark(i))} out of ${n1(q.max)}. The point: ${$('pointText').textContent}.`).join('\n\n');
  try { await navigator.clipboard.writeText(t); $('said').textContent = `Copied ${many(c.raised.length, 'note')}, one for each student.`; } catch { $('said').textContent = "This browser didn't allow copying."; }
};

$('own').onclick = () => { $('bad').textContent = ''; $('paste').showModal(); $('text').focus(); };
const use = t => { const d = readClass(t); if (d.error) { $('bad').textContent = d.error; return; } $('paste').close(); $('text').value = ''; setClass(d, false); desk.scrollIntoView({ block: 'start' }); };
$('use').onclick = () => $('text').value.trim() ? use($('text').value) : ($('bad').textContent = 'Paste your table above first.');
$('file').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) use(await f.text()); };
addEventListener('beforeunload', e => { if (c?.log.length && !sample) e.preventDefault(); });
setClass(readClass(SAMPLE), true);
