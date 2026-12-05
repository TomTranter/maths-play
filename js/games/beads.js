// Bead Rack (rekenrek) — 20 and 100 bead racks. NC Y1: count to 100, represent numbers; groups of 5 and 10.
"use strict";

const beads = {
  id: "beads", name: "Bead Rack", strand: "Counting to 100",
  levels: [
    { label: "Up to 10", rows: 2, lo: 1, max: 10 },
    { label: "Up to 20", rows: 2, lo: 11, max: 20 },
    { label: "Up to 100", rows: 10, lo: 11, max: 100 },
    { label: "Add and take away", rows: 10, lo: 11, max: 100, sum: true },
  ],
  art: `<svg viewBox="0 0 120 90" aria-hidden="true">
    <rect x="6" y="14" width="108" height="62" rx="4" fill="#fdf6e9"/><rect x="6" y="14" width="8" height="62" fill="#b07a43"/><rect x="106" y="14" width="8" height="62" fill="#b07a43"/>
    ${[33, 57].map((y, r) => `<path d="M14 ${y}h92" stroke="#7a5128" stroke-width="2"/>` + Array.from({ length: 10 }, (_, k) => { const on = k < (r === 0 ? 10 : 3); const x = on ? 21 + k * 8.4 : 106 - (10 - k) * 8.4 + 1.2; return `<circle cx="${x}" cy="${y}" r="4.2" fill="${k < 5 ? "#e63946" : "#f3efe4"}" stroke="${k < 5 ? "#9d1c27" : "#b9b2a2"}"/>`; }).join("")).join("")}
  </svg>`,
  next() {
    const L = level(beads);
    const kind = L.sum ? "sum" : Math.random() < 0.55 ? "make" : "read";
    // Sum: the rack starts with a beads; add or take away m (some tens, or some ones), then slide to the answer.
    const m = pick([10, 20, 30, rand(2, 9)]), add = Math.random() < 0.5;
    const a = kind !== "sum" ? 0 : add ? rand(11, 100 - m) : rand(Math.max(11, m + 1), 99);
    const n = kind === "sum" ? (add ? a + m : a - m) : rand(L.lo, L.max);
    const counts = Array(L.rows).fill(0);
    const fill = (v) => { let left = v; for (let r = 0; r < L.rows; r++) { counts[r] = Math.min(10, left); left -= counts[r]; } };
    if (kind === "read") fill(n);
    if (kind === "sum") fill(a);
    const t = newTask({ kind, n, counts, L, a, m, add });

    const rack = h(`<div class="rack ${L.rows === 2 ? "size20" : "size100"}"></div>`);
    for (let r = 0; r < L.rows; r++) {
      const w = h(`<div class="wire ${r === 4 && L.rows === 10 ? "gap" : ""}"></div>`);
      for (let k = 0; k < 10; k++) {
        const b = h(`<button class="bead ${k < 5 ? "red" : "white"}" data-r="${r}" data-k="${k}" aria-label="Bead"></button>`);
        b.style.setProperty("--i", k);
        w.append(b);
      }
      rack.append(w);
    }
    t.rack = rack;
    rack.addEventListener("click", (e) => beads.tap(e));
    $("stage").replaceChildren(rack);
    beads.render();

    if (kind === "sum") {
      setInstruction(`Make <b>${a} ${add ? "+" : "−"} ${m}</b>`, beads.sumLine(a, m, add));
      checkRow((btn) => beads.check(btn), () => { fill(a); beads.render(); });
    } else if (kind === "make") {
      setInstruction(`Slide <b>${n}</b> ${n === 1 ? "bead" : "beads"} across`, `Slide ${plural(n, "bead", "beads")} across to the left.`);
      checkRow((btn) => beads.check(btn), () => { t.counts.fill(0); beads.render(); });
    } else {
      setInstruction("How many beads on the left?", "How many beads on the left?");
      const deltas = L.max > 20 ? [-10, 10, -1, 1] : [-2, -1, 1, 2];
      choices(n, distractors(n, 1, L.max, deltas), "Each full row is ten.", `Yes! ${n}`, beads.sayWin(n));
    }
  },
  sumLine: (a, m, add) => `There are ${a} beads. ${add ? `Add ${m} more.` : `Take ${m} away.`}`,
  // Only the new Add and take away level's lines; the others are in tools/make_voice.py.
  voiceLines() {
    const lines = [];
    for (let a = 11; a <= 99; a++) lines.push(`There are ${a} beads.`);
    for (const m of [2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 30]) lines.push(`Add ${m} more.`, `Take ${m} away.`);
    return lines;
  },
  sayWin(n) { return n > 10 && n < 20 ? `Yes! Ten and ${n - 10} make ${n}` : `Yes! ${n}`; },
  render() {
    const t = task;
    t.rack.querySelectorAll(".bead").forEach((b) => b.classList.toggle("on", +b.dataset.k < t.counts[+b.dataset.r]));
  },
  tap(e) {
    const t = task, b = e.target.closest(".bead");
    if (!b || busy || t.kind === "read") return;
    const r = +b.dataset.r, k = +b.dataset.k;
    const toLeft = k >= t.counts[r];
    t.counts[r] = toLeft ? k + 1 : k;
    click(toLeft); beads.render();
  },
  check(btn) {
    const t = task, have = t.counts.reduce((a, b) => a + b, 0);
    if (have === t.n) win(btn, `Yes! ${t.n}`, beads.sayWin(t.n));
    else { shakeEl(t.rack); miss(moreOrLess(have, t.n)); }
  },
};
// Plays the right answer through the real controls (used by ?selftest).
beads.test = {
  answer() {
    const t = task;
    if (t.kind === "read") return tapChoice(t.n);
    const wires = t.rack.querySelectorAll(".wire");
    if (t.n > wires.length * 10) throw new Error(`asks for ${t.n} beads but the rack has ${wires.length * 10}`);
    if (t.kind === "sum") { // the rack starts part full: set each wire to what it should hold
      [...wires].forEach((w, r) => {
        const want = Math.max(0, Math.min(10, t.n - 10 * r));
        if (want > t.counts[r]) tap(w.children[want - 1]);
        else if (want < t.counts[r]) tap(w.children[want]);
      });
      return tapCheck();
    }
    const full = Math.floor(t.n / 10), rem = t.n % 10;
    for (let r = 0; r < full; r++) tap(wires[r].children[9]);
    if (rem) tap(wires[full].children[rem - 1]);
    tapCheck();
  },
};
GAMES.beads = beads;
