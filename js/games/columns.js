// Column Adding — NC Y3: add numbers with up to three digits, using formal written methods of columnar
// addition. The child works one column at a time from the ones, picking the digit to write under the line;
// when a column makes ten or more, the 1 is carried into the next column.
"use strict";

const COLUMNS_NAMES = ["ones", "tens", "hundreds"];

const columns = {
  id: "columns", name: "Column Adding", strand: "Adding in columns", year: 3,
  slowSecs: 90, // for adaptive levels (#8): up to three columns, each with a spoken step, is a long round
  levels: [
    { label: "Tens and ones", digits: 2, carry: [false, false] },
    { label: "Carry a ten", digits: 2, carry: [true, false] },
    { label: "Hundreds", digits: 3, carry: "one" },
    { label: "Carry twice", digits: 3, carry: [true, true, false] },
  ],
  art: `<svg viewBox="0 0 120 90" aria-hidden="true">
    <rect x="22" y="4" width="76" height="82" rx="10" fill="#fff" stroke="#1d3557" stroke-width="3"/>
    <g font-family="Baloo 2, sans-serif" font-weight="800" fill="#1d3557" font-size="20" text-anchor="middle">
      <text x="58" y="20" font-size="11" fill="#e63946">1</text>
      <text x="56" y="38">4</text><text x="76" y="38">7</text>
      <text x="36" y="58">+</text><text x="56" y="58">3</text><text x="76" y="58">5</text>
      <text x="56" y="80" fill="#e63946">8</text><text x="76" y="80" fill="#e63946">2</text>
    </g>
    <line x1="30" y1="64" x2="90" y2="64" stroke="#1d3557" stroke-width="3" stroke-linecap="round"/>
  </svg>`,

  css: `
    .columns-board {
      --cell: clamp(34px, min(19cqh, (100cqw - 40px) / 4.6), 74px);
      display: grid; grid-template-columns: repeat(var(--n), var(--cell)); justify-content: center;
      background: var(--paper); border-radius: 22px; padding: 6px 16px 10px; box-shadow: 0 6px 0 var(--lift);
      font-weight: 800; font-variant-numeric: tabular-nums; line-height: 1;
    }
    .columns-board > span { display: grid; place-items: center; height: var(--cell); font-size: calc(var(--cell) * 0.78); }
    .columns-board > .columns-head { height: calc(var(--cell) * 0.5); font-size: calc(var(--cell) * 0.32); color: var(--muted); }
    .columns-board > .columns-carry { height: calc(var(--cell) * 0.55); font-size: calc(var(--cell) * 0.42); color: var(--pink); }
    .columns-board > .columns-ans, .columns-board > .columns-line { border-top: 4px solid var(--ink); }
    .columns-board > .columns-ans:empty::after {
      content: ""; width: 70%; height: 74%; border: 3px dashed #b8c4d6; border-radius: 10px;
    }
    .columns-board > .columns-ans { color: var(--pink); }
    .columns-board > .on { background: #fff3c4; }
    .columns-board > .columns-head.on { border-radius: 10px 10px 0 0; }
    .columns-board > .columns-ans.on { border-radius: 0 0 10px 10px; }
    .columns-board > .columns-ans.on:empty::after { border-color: var(--good); }
  `,

  // Two numbers with `d` digits whose columns carry (or not) as the level says.
  make(L) {
    const d = L.digits;
    let carry = L.carry;
    if (carry === "one") carry = pick([[true, false, false], [false, true, false]]);
    for (;;) {
      const a = [], b = [];
      let c = 0, ok = true;
      for (let i = 0; i < d; i++) {
        const top = i === d - 1;
        const opts = [];
        for (let x = top ? 1 : 0; x <= 9; x++) for (let y = top ? 1 : 0; y <= 9; y++) {
          const s = x + y + c;
          if (top ? s <= 9 : (s >= 10) === carry[i] && x + y > 0) opts.push([x, y]);
        }
        if (!opts.length) { ok = false; break; }
        const [x, y] = pick(opts);
        a.push(x); b.push(y);
        c = x + y + c >= 10 ? 1 : 0;
      }
      if (ok) return { a, b }; // digits, ones first
    }
  },

  next() {
    const L = level(columns);
    const { a, b } = columns.make(L);
    const d = L.digits;
    const steps = [];
    let c = 0;
    for (let i = 0; i < d; i++) {
      const s = a[i] + b[i] + c;
      steps.push({ i, cin: c, digit: s % 10, cout: s >= 10 ? 1 : 0 });
      c = s >= 10 ? 1 : 0;
    }
    const num = (ds) => +[...ds].reverse().join("");
    const A = num(a), B = num(b), sum = A + B;
    const t = newTask({ steps, step: 0, A, B, sum });

    // grid: a sign column, then hundreds/tens/ones (most significant first)
    const cols = [...Array(d).keys()].reverse();
    const row = (cls, sign, f) => `<span class="${sign}">${cls === "columns-b" ? "+" : ""}</span>` +
      cols.map((i) => `<span class="${cls}" data-col="${i}">${f(i)}</span>`).join("");
    const board = h(`<div class="columns-board" style="--n:${d + 1}">
      ${row("columns-head", "columns-head", (i) => "HTO"[2 - i])}
      ${row("columns-carry", "columns-carry", () => "")}
      ${row("columns-a", "", (i) => a[i])}
      ${row("columns-b", "", (i) => b[i])}
      ${row("columns-ans", "columns-line", () => "")}
    </div>`);
    t.board = board;
    $("stage").replaceChildren(board);
    columns.ask(true);
  },

  // Set up the current column: highlight it, say what to add, offer three digits.
  ask(first) {
    const t = task, st = t.steps[t.step], name = COLUMNS_NAMES[st.i];
    t.board.querySelectorAll(".on").forEach((e) => e.classList.remove("on"));
    t.board.querySelectorAll(`[data-col="${st.i}"]`).forEach((e) => e.classList.add("on"));
    const A = t.board.querySelector(`.columns-a[data-col="${st.i}"]`).textContent;
    const B = t.board.querySelector(`.columns-b[data-col="${st.i}"]`).textContent;
    const parts = st.cin ? `1 + ${A} + ${B}` : `${A} + ${B}`;
    setInstruction(`Add the <b>${name}</b>: ${parts}`,
      `${first ? "Start with the ones. " : ""}Add the ${name}.${st.cin ? " Don't forget the 1 you carried." : ""}`);
    const wrongs = [];
    for (const v of [...(st.cin ? [(st.digit + 9) % 10] : []), ...shuffle([1, 9, 2, 8].map((k) => (st.digit + k) % 10))]) {
      if (v !== st.digit && !wrongs.includes(v)) wrongs.push(v);
      if (wrongs.length === 2) break;
    }
    const g = $("ground"); g.innerHTML = "";
    for (const v of shuffle([st.digit, ...wrongs])) {
      const btn = h(`<button class="choice">${v}</button>`);
      btn.onclick = () => {
        if (busy) return;
        if (v === st.digit) columns.right(btn);
        else { btn.disabled = true; shakeEl(btn); miss(`Add the ${name} again.${st.cin ? " Count the 1 you carried too." : ""}`); }
      };
      g.append(btn);
    }
    busy = false;
  },

  right(btn) {
    const t = task, st = t.steps[t.step];
    t.board.querySelector(`.columns-ans[data-col="${st.i}"]`).textContent = st.digit;
    if (st.cout) {
      const up = t.board.querySelector(`.columns-carry[data-col="${st.i + 1}"]`);
      if (up) up.textContent = "1";
    }
    t.step++;
    if (t.step === t.steps.length) {
      t.board.querySelectorAll(".on").forEach((e) => e.classList.remove("on"));
      win(btn, `${t.A} + ${t.B} = ${t.sum}`, "Yes! You added every column.");
      return;
    }
    busy = true; chime(t.step);
    const g = gen;
    afterSpeech(st.cout ? say(`Write ${st.digit}. Carry 1.`) : Promise.resolve(), st.cout ? 900 : 500, () => { if (g === gen) columns.ask(false); });
  },

  voiceLines() {
    const lines = ["Yes! You added every column.", "Count the 1 you carried too.", "Don't forget the 1 you carried.", "Start with the ones."];
    for (const name of COLUMNS_NAMES) lines.push(`Add the ${name}.`, `Add the ${name} again.`);
    for (let d = 0; d <= 9; d++) lines.push(`Write ${d}. Carry 1.`);
    return lines;
  },

  test: {
    async answer() {
      for (let k = 0; k < 3 && task.step < task.steps.length; k++) {
        await settle();
        tapChoice(task.steps[task.step].digit);
      }
    },
  },
};
addGame(columns);
