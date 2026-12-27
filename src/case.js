// The marks, and one correction at a time. Nothing here can see the model, and the model can't see this.
const r3 = x => +x.toFixed(3);
// A mark after every correction so far. Papers have no typed mark, so there it is only what was added.
export const markNow = (q, i, fixes = q.fixes) => fixes.reduce((m, f) => f.up.includes(i) ? r3(Math.min(q.max, m + f.raise)) : m, q.rows[i].mark);

export class Case {
  // asked: the row of the student who asked, or -1 when the teacher spotted it
  constructor(q, asked, raise, finder) {
    this.q = q; this.asked = asked; this.raise = raise; this.f = finder; this.base = q.rows.map((_, i) => markNow(q, i));
    this.left = new Set(); this.hard = []; this.blank = 0; this.full = 0; this.log = []; this.look = null;
    q.rows.forEach((r, i) => { if (i === asked) return; if (r.hard) this.hard.push(i); else if (r.answer.length < 3) this.blank++; else if (this.base[i] >= q.max) this.full++; else this.left.add(i); });
    this.start = this.left.size + this.hard.length; this.move();
  }
  move() { this.now = this.left.size ? this.f.next(this.left) : -1; }
  newMark(i) { return r3(Math.min(this.q.max, this.base[i] + this.raise)); }
  // what: 'same' (made the point, mark goes up), 'had' (made it and was already given it), 'no'
  tell(what) {
    const i = this.now; if (i < 0) return;
    this.left.delete(i); this.f.tell(i, what !== 'no'); this.log.push([i, what]); this.move();
  }
  undo() {
    const l = this.log.pop(); if (!l) return;
    (l[1] === 'no' ? this.f.no : this.f.yes).pop(); this.left.add(l[0]); this.now = l[0];
  }
  // Everyone not read yet, hardest to read first, then closest first
  rest() { return [...this.hard, ...[...this.left].map(i => [this.f.score(i), i]).sort((a, b) => b[0] - a[0]).map(x => x[1])]; }
  glance() { this.look ??= new Set(); }
  pick(i) { this.look.has(i) ? this.look.delete(i) : this.look.add(i); }
  get streak() { let n = 0; for (let k = this.log.length - 1; k >= 0 && this.log[k][1] === 'no'; k--) n++; return n; }
  get raised() { return [...this.log.filter(l => l[1] === 'same').map(l => l[0]), ...(this.look ? this.rest().filter(i => this.look.has(i)) : [])]; }
  get had() { return this.log.filter(l => l[1] === 'had').length; }
  get unseen() { return this.look ? 0 : this.left.size + this.hard.length; }
  fix(point) { return { point, raise: this.raise, asked: this.asked, up: [...(this.asked < 0 ? [] : [this.asked]), ...this.raised] }; }
}
