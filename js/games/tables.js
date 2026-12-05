// Times Tables — NC Y3: recall and use multiplication facts for the 3, 4 and 8 multiplication tables;
// write and calculate mathematical statements for multiplication, including missing number problems.
//
// The first three levels show the groups (3s, 4s, 8s) as pods of dots under the sum; the last level hides
// them and asks for the missing number in a mix of all three tables.
"use strict";

const TABLES_WORD = { 3: "threes", 4: "fours", 8: "eights" };
const TABLES_HINT = {
  3: "Count in threes.",
  4: "Count in fours. Or double the 2 times table.",
  8: "Double the 4 times table.",
};
const TABLES_COLS = ["#ff4d6d", "#3aa6e8", "#9b5de5"];

const tables = {
  id: "tables", name: "Times Tables", strand: "3, 4 & 8 times tables", year: 3,
  levels: [
    { label: "3 times table", tabs: [3], pods: true },
    { label: "4 times table", tabs: [4], pods: true },
    { label: "8 times table", tabs: [8], pods: true },
    { label: "Missing numbers", tabs: [3, 4, 8], pods: false },
  ],
  art: `<svg viewBox="0 0 120 90" aria-hidden="true">
    ${[0, 1, 2, 3].map((i) => `<rect x="${8 + i * 27}" y="10" width="23" height="30" rx="7" fill="#fff" stroke="#1d3557" stroke-width="2.5"/>
      ${[0, 1, 2].map((k) => `<circle cx="${19.5 + i * 27}" cy="${17 + k * 8}" r="3.2" fill="${TABLES_COLS[i % 3]}"/>`).join("")}`).join("")}
    <text x="60" y="76" text-anchor="middle" font-size="24" font-weight="800" fill="#1d3557" font-family="Baloo 2, sans-serif">4 × 3 = 12</text>
  </svg>`,

  css: `
    .tables { display: grid; justify-items: center; gap: 12px; width: 100%; }
    .tables-pods { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; max-width: min(100%, 560px); }
    .tables-pod {
      display: grid; gap: 3px; padding: 5px; background: var(--paper); border-radius: 12px;
      box-shadow: 0 3px 0 var(--lift); grid-template-columns: repeat(var(--c), 1fr);
    }
    .tables-pod i { width: var(--dot, 12px); height: var(--dot, 12px); border-radius: 50%; background: var(--col); }
    .tables .eq { font-size: clamp(2rem, 9vw, 3.4rem); }
    @container stage (max-height: 300px) { .tables { gap: 6px; } .tables .eq { font-size: 2rem; } .tables-pod { --dot: 9px; padding: 3px; } }
    @container stage (min-aspect-ratio: 3/2) { .tables-pods { max-width: 100%; } }
  `,

  next() {
    const L = level(tables);
    const b = pick(L.tabs), a = rand(2, 12), n = a * b;
    const missing = !L.pods;
    const form = missing ? pick(["front", "back"]) : "times";
    const answer = missing ? a : n;
    const t = newTask({ a, b, n, answer });

    const eq = form === "times" ? `${a} × ${b} = <span class="q">?</span>`
      : form === "front" ? `<span class="q">?</span> × ${b} = ${n}` : `${b} × <span class="q">?</span> = ${n}`;
    const col = pick(TABLES_COLS);
    const cols = b === 3 ? 3 : b === 4 ? 2 : 4;
    const pods = L.pods ? `<div class="tables-pods">${Array.from({ length: a }, () =>
      `<span class="tables-pod" style="--c:${cols};--col:${col}">${"<i></i>".repeat(b)}</span>`).join("")}</div>` : "";
    const wrap = h(`<div class="tables">${pods}<div class="eq">${eq}</div></div>`);
    $("stage").replaceChildren(wrap);
    t.onWin = () => { wrap.querySelector(".eq .q").textContent = answer; };

    const winBanner = `${a} × ${b} = ${n}`, winSay = `Yes! ${a} times ${b} is ${n}.`;
    if (form === "times") {
      setInstruction(`What is <b>${a} × ${b}</b>?`, `What is ${a} times ${b}?`);
      const wrongs = distractors(n, 1, 144, [-b, b, -1, 1, -2, 2], shuffle([n - b, n + b]).slice(0, 1));
      choices(n, wrongs, TABLES_HINT[b], winBanner, winSay);
    } else {
      setInstruction(form === "front" ? `What <b>× ${b}</b> makes ${n}?` : `<b>${b} ×</b> what makes ${n}?`,
        form === "front" ? `What times ${b} makes ${n}?` : `${b} times what makes ${n}?`);
      choices(a, distractors(a, 1, 12, [-1, 1, -2, 2]), `Count in ${TABLES_WORD[b]} until you reach the number.`, winBanner, winSay);
    }
  },

  voiceLines() {
    const lines = [...Object.values(TABLES_HINT)];
    for (const b of [3, 4, 8]) {
      lines.push(`Count in ${TABLES_WORD[b]} until you reach the number.`);
      for (let a = 2; a <= 12; a++) {
        const n = a * b;
        lines.push(`What is ${a} times ${b}?`, `Yes! ${a} times ${b} is ${n}.`, `What times ${b} makes ${n}?`, `${b} times what makes ${n}?`);
      }
    }
    return lines;
  },

  test: {
    answer() { tapChoice(task.answer); },
  },
};
addGame(tables);
