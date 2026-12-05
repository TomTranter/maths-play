// Fraction Shapes — NC Y3: recognise, find and write fractions of a discrete set of objects: unit fractions
// and non-unit fractions with small denominators; recognise that tenths arise from dividing an object into
// 10 equal parts; recognise and show, using diagrams, equivalent fractions with small denominators.
//
// A shape is cut into equal parts. The child names the fraction that is coloured, or taps parts to colour
// a fraction (the last level asks for a fraction in different-sized parts: one half of 8 parts is 4 of them).
"use strict";

const SHAPEFRAC_ONE = { 2: "half", 3: "third", 4: "quarter", 5: "fifth", 6: "sixth", 8: "eighth", 10: "tenth" };
const SHAPEFRAC_MANY = { 2: "halves", 3: "thirds", 4: "quarters", 5: "fifths", 6: "sixths", 8: "eighths", 10: "tenths" };
const SHAPEFRAC_NUM = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const shapefracWords = (m, n) => `${SHAPEFRAC_NUM[m]} ${m === 1 ? SHAPEFRAC_ONE[n] : SHAPEFRAC_MANY[n]}`;
const shapefracFrac = (m, n) => `<span class="shapefrac-f"><i>${m}</i><i>${n}</i></span>`;
// The last level: [fraction asked m/d, parts in the shape].
const SHAPEFRAC_EQUIV = [
  [1, 2, 4], [1, 2, 6], [1, 2, 8], [1, 2, 10], [1, 4, 8], [3, 4, 8],
  [1, 3, 6], [2, 3, 6], [1, 5, 10], [2, 5, 10], [3, 5, 10],
];

const shapefrac = {
  id: "shapefrac", name: "Fraction Shapes", strand: "Fractions of shapes", year: 3,
  levels: [
    { label: "Name the fraction", kind: "name", dens: [2, 3, 4, 5, 6, 8] },
    { label: "Colour a fraction", kind: "shade", dens: [3, 4, 5, 6, 8] },
    { label: "Tenths", kind: "mix", dens: [10] },
    { label: "Equal fractions", kind: "equiv" },
  ],
  art: `<svg viewBox="0 0 120 90" aria-hidden="true">
    ${[0, 1, 2, 3].map((k) => { const a0 = (k * Math.PI) / 2, a1 = ((k + 1) * Math.PI) / 2;
      return `<path d="M42 45 L${42 + 34 * Math.sin(a0)} ${45 - 34 * Math.cos(a0)} A34 34 0 0 1 ${42 + 34 * Math.sin(a1)} ${45 - 34 * Math.cos(a1)} Z" fill="${k < 3 ? "#ff9f1c" : "#fff"}" stroke="#1d3557" stroke-width="3" stroke-linejoin="round"/>`; }).join("")}
    <g font-family="Baloo 2, sans-serif" font-weight="800" fill="#1d3557" font-size="22" text-anchor="middle">
      <text x="97" y="40">3</text><text x="97" y="70">4</text></g>
    <line x1="86" y1="47" x2="108" y2="47" stroke="#1d3557" stroke-width="3" stroke-linecap="round"/>
  </svg>`,

  css: `
    .shapefrac { width: min(100cqw, 100cqh * var(--ar), 420px * var(--ar), 560px); }
    .shapefrac svg { width: 100%; height: auto; display: block; overflow: visible; filter: drop-shadow(0 5px 0 var(--lift)); }
    .shapefrac-part { fill: #fff; stroke: #1d3557; stroke-width: 3; stroke-linejoin: round; transition: fill 0.15s; }
    .shapefrac-part.on { fill: var(--sun); }
    .shapefrac.tap .shapefrac-part { cursor: pointer; }
    .shapefrac-f { display: inline-grid; justify-items: center; line-height: 0.95; font-variant-numeric: tabular-nums; }
    .shapefrac-f i { font-style: normal; padding: 0 0.12em; }
    .shapefrac-f i + i { border-top: 0.08em solid currentColor; }
    .choice .shapefrac-f { font-size: 0.8em; }
    .instruction .shapefrac-f { font-size: 0.8em; vertical-align: middle; }
  `,

  // A shape cut into n equal parts: a pie (circle) or a grid of rectangles. Returns { svg, ar } (width/height).
  shape(n, kind) {
    const part = (d, i) => `<path class="shapefrac-part" data-i="${i}" d="${d}"/>`;
    if (kind === "pie") {
      const r = 96, c = 100;
      const pt = (k) => { const a = (k * 2 * Math.PI) / n; return `${(c + r * Math.sin(a)).toFixed(2)} ${(c - r * Math.cos(a)).toFixed(2)}`; };
      const parts = Array.from({ length: n }, (_, i) => part(`M${c} ${c} L${pt(i)} A${r} ${r} 0 0 1 ${pt(i + 1)} Z`, i)).join("");
      return { svg: `<svg viewBox="0 0 200 200" role="img" aria-label="A circle cut into ${n} equal parts">${parts}</svg>`, ar: 1 };
    }
    // grid: rows x cols with rows * cols = n, cells kept close to square
    const rows = { 2: 1, 3: 1, 4: 2, 5: 1, 6: 2, 8: 2, 10: 2 }[n], cols = n / rows;
    const s = 60, w = cols * s, ht = rows * s;
    const parts = Array.from({ length: n }, (_, i) => part(`M${(i % cols) * s + 2} ${Math.floor(i / cols) * s + 2} h${s} v${s} h${-s} Z`, i)).join("");
    return { svg: `<svg viewBox="0 0 ${w + 4} ${ht + 4}" role="img" aria-label="A rectangle cut into ${n} equal parts">${parts}</svg>`, ar: (w + 4) / (ht + 4) };
  },

  next() {
    const L = level(shapefrac);
    let kind = L.kind === "mix" ? pick(["name", "shade"]) : L.kind, n, m, want, d = 0, ask;
    if (kind === "equiv") {
      let mm, dd;
      [mm, dd, n] = pick(SHAPEFRAC_EQUIV);
      m = mm; d = dd; want = (mm * n) / dd; ask = [mm, dd];
    } else {
      n = pick(L.dens);
      m = kind === "name" && L.kind === "name" ? 1 : rand(1, n - 1);
      if (kind === "shade" && n > 2 && m === 1 && Math.random() < 0.6) m = rand(2, n - 1); // mostly non-unit
      want = m; ask = [m, n];
    }
    const form = n === 10 || (n === 5 && Math.random() < 0.5) ? "grid" : n === 3 || n === 8 ? pick(["pie", "pie", "grid"]) : pick(["pie", "grid"]);
    const { svg, ar } = shapefrac.shape(n, form);
    const wrap = h(`<div class="shapefrac" style="--ar:${ar.toFixed(3)}">${svg}</div>`);
    $("stage").replaceChildren(wrap);
    const t = newTask({ kind, n, m, d, want, ask, wrap });
    const parts = [...wrap.querySelectorAll(".shapefrac-part")];
    t.parts = parts;
    const words = shapefracWords(...ask);

    if (kind === "name") {
      // colour m neighbouring parts: anywhere round a pie, from the first part of a grid
      const start = form === "pie" ? rand(0, n - 1) : 0;
      for (let k = 0; k < m; k++) parts[(start + k) % n].classList.add("on");
      setInstruction("What fraction is <b>coloured</b>?", "What fraction is coloured?");
      shapefrac.nameChoices(m, n, words);
      return;
    }

    wrap.classList.add("tap");
    wrap.addEventListener("click", (e) => {
      const p = e.target.closest(".shapefrac-part");
      if (!p || busy) return;
      p.classList.toggle("on"); click(p.classList.contains("on"));
    });
    setInstruction(`Colour <b>${words}</b> ${shapefracFrac(...ask)}`, `Colour ${words}.`);
    checkRow((btn) => {
      const have = parts.filter((p) => p.classList.contains("on")).length;
      if (have === want) {
        const win2 = kind === "equiv" ? `Yes! ${shapefracWords(want, n)} is the same as ${words}.` : `Yes! That's ${words}.`;
        win(btn, kind === "equiv" ? `${want}/${n} = ${ask[0]}/${ask[1]}` : `${m}/${n}`, win2);
      } else {
        shakeEl(wrap);
        miss(kind === "equiv" ? `Split the parts into ${d} equal groups.` : moreOrLess(have, want));
      }
    }, () => parts.forEach((p) => p.classList.remove("on")));
  },

  nameChoices(m, n, words) {
    const key = (a, b) => `${a}/${b}`;
    const right = key(m, n), wrongs = [];
    const cands = m === 1
      ? [key(1, n - m), ...shuffle([2, 3, 4, 5, 6, 8].filter((x) => x !== n).map((x) => key(1, x)))]
      : [key(n - m, n), ...shuffle([key(m + 1, n), key(m - 1, n), key(m, n - m)])];
    for (const c of cands) {
      const [a, b] = c.split("/").map(Number);
      if (c !== right && a >= 1 && b >= 2 && a < b && !wrongs.includes(c)) wrongs.push(c);
      if (wrongs.length === 2) break;
    }
    const g = $("ground"); g.innerHTML = "";
    for (const c of shuffle([right, ...wrongs])) {
      const [a, b] = c.split("/");
      const btn = h(`<button class="choice" aria-label="${c}">${shapefracFrac(a, b)}</button>`);
      btn.onclick = () => {
        if (busy) return;
        if (c === right) win(btn, right, `Yes! That's ${words}.`);
        else {
          btn.disabled = true; shakeEl(btn);
          miss(+b !== n ? "Count all the equal parts. That's the bottom number." : "Count the coloured parts. That's the top number.");
        }
      };
      g.append(btn);
    }
  },

  voiceLines() {
    const lines = [
      "What fraction is coloured?", "Count all the equal parts. That's the bottom number.",
      "Count the coloured parts. That's the top number.", "Not quite. You need more.", "Too many! Take some away.",
    ];
    for (const n of [2, 3, 4, 5, 6, 8, 10]) for (let m = 1; m < n; m++) lines.push(`Colour ${shapefracWords(m, n)}.`, `Yes! That's ${shapefracWords(m, n)}.`);
    for (const [m, d, n] of SHAPEFRAC_EQUIV) lines.push(`Yes! ${shapefracWords((m * n) / d, n)} is the same as ${shapefracWords(m, d)}.`, `Split the parts into ${d} equal groups.`);
    return lines;
  },

  test: {
    answer() {
      const t = task;
      if (t.kind === "name") return tapChoice(`${t.m}/${t.n}`);
      t.parts.slice(0, t.want).forEach((p) => tap(p));
      if (t.parts.filter((p) => p.classList.contains("on")).length !== t.want) throw new Error("couldn't colour the parts");
      tapCheck();
    },
  },
};
addGame(shapefrac);
