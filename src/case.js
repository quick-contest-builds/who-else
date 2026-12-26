// One correction and the reading that follows it. Marks live here, never in the finder.
export class Case {
  constructor(q, asked, to, finder) {
    this.q = q; this.asked = asked; this.to = to; this.raise = +(to - q.rows[asked].mark).toFixed(3); this.f = finder;
    this.left = new Set(); this.blank = 0; this.full = 0; this.log = [];
    q.rows.forEach((r, i) => { if (i === asked) return; if (r.answer.length < 3) this.blank++; else if (r.mark >= q.max) this.full++; else this.left.add(i); });
    this.start = this.left.size; this.move();
  }
  move() { this.now = this.left.size ? this.f.next(this.left) : -1; }
  newMark(i) { return +Math.min(this.q.max, this.q.rows[i].mark + this.raise).toFixed(3); }
  // what: 'same' (made the point, mark goes up), 'had' (made it and was already given it), 'no'
  tell(what) {
    const i = this.now; if (i < 0) return;
    this.left.delete(i); this.f.tell(i, what !== 'no'); this.log.push([i, what]); this.move();
  }
  undo() {
    const l = this.log.pop(); if (!l) return;
    (l[1] === 'no' ? this.f.no : this.f.yes).pop(); this.left.add(l[0]); this.now = l[0];
  }
  get streak() { let n = 0; for (let k = this.log.length - 1; k >= 0 && this.log[k][1] === 'no'; k--) n++; return n; }
  get raised() { return this.log.filter(l => l[1] === 'same').map(l => l[0]); }
  get had() { return this.log.filter(l => l[1] === 'had').length; }
}
