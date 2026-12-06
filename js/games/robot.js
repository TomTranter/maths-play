// Robot Route — program a robot to reach the star. NC Y1: describe position, direction and movement,
// including whole, half, quarter and three-quarter turns. NC Y2: order and arrange combinations;
// use mathematical vocabulary for position, direction and movement (straight line, rotation, left, right).
"use strict";

const ROBOT_N = 5, CELL = 100;
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // up, right, down, left
const ARROW = {
  F: '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 6 L32 20 H24 V34 H16 V20 H8 Z" fill="#1d3557"/></svg>',
  L: '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M30 34 V20 a8 8 0 0 0 -8 -8 H16 V5 L4 15 L16 25 V18 H22 a2 2 0 0 1 2 2 V34 Z" fill="#1d3557"/></svg>',
  R: '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M10 34 V20 a8 8 0 0 1 8 -8 H24 V5 L36 15 L24 25 V18 H18 a2 2 0 0 0 -2 2 V34 Z" fill="#1d3557"/></svg>',
};
const ROBOT_SVG = `<g class="robot-body" stroke="#1d3557" stroke-width="4" stroke-linejoin="round">
  <rect x="-40" y="-26" width="18" height="60" rx="8" fill="#56627a"/><rect x="22" y="-26" width="18" height="60" rx="8" fill="#56627a"/>
  <path d="M-38 -12 h14 M-38 4 h14 M-38 20 h14 M24 -12 h14 M24 4 h14 M24 20 h14" stroke-width="2.5"/>
  <path d="M0 -49 L17 -24 H-17 Z" fill="#ffd23f"/>
  <rect x="-28" y="-28" width="56" height="58" rx="17" fill="#3aa6e8"/>
  <rect x="-22" y="-22" width="44" height="24" rx="11" fill="#d4f0ff" stroke-width="3"/>
  <circle cx="-10" cy="-11" r="5" fill="#1d3557" stroke="none"/><circle cx="10" cy="-11" r="5" fill="#1d3557" stroke="none"/>
  <circle cx="-8.5" cy="-13" r="1.8" fill="#fff" stroke="none"/><circle cx="11.5" cy="-13" r="1.8" fill="#fff" stroke="none"/>
  <circle cx="0" cy="17" r="7" fill="#ff4d6d" stroke-width="3"/>
</g>`;
const STAR_PATH = (cx, cy, r) => Array.from({ length: 10 }, (_, i) => {
  const a = (Math.PI / 5) * i - Math.PI / 2, rr = i % 2 ? r * 0.45 : r;
  return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`;
}).join(" ");

const inGrid = ([x, y]) => x >= 0 && y >= 0 && x < ROBOT_N && y < ROBOT_N;
const addv = ([x, y], [dx, dy], k = 1) => [x + dx * k, y + dy * k];
const same = (a, b) => a[0] === b[0] && a[1] === b[1];

const robot = {
  id: "robot", name: "Robot Route", strand: "Position & direction",
  slowSecs: 100, // tapping in a whole route, then watching the robot drive it, takes much longer than one answer
  levels: [
    { label: "Straight ahead", kind: "straight" },
    { label: "Left and right turns", kind: "turn" },
    { label: "Round the rocks", kind: "rocks" },
    { label: "Lots of rocks", kind: "maze" },
  ],
  art: `<svg viewBox="0 0 120 90" aria-hidden="true">
    ${Array.from({ length: 12 }, (_, i) => `<rect x="${10 + (i % 4) * 25}" y="${8 + Math.floor(i / 4) * 25}" width="24" height="24" rx="3" fill="${(i + Math.floor(i / 4)) % 2 ? "#e6f6ea" : "#ffffff"}" stroke="#bcd8c4"/>`).join("")}
    <polygon points="${STAR_PATH(97, 70, 10)}" fill="#ffd23f" stroke="#e0a800" stroke-width="2"/>
    <g transform="translate(22 20) scale(.28)">${ROBOT_SVG}</g>
    <path d="M22 34 V70 H84" stroke="#ff4d6d" stroke-width="3" stroke-dasharray="5 4" fill="none"/>
  </svg>`,
  next() {
    const L = level(robot);
    let start, dir, goal, rocks = [], ok = false;
    for (let tries = 0; tries < 400; tries++) {
      start = [rand(0, ROBOT_N - 1), rand(0, ROBOT_N - 1)];
      dir = rand(0, 3);
      rocks = [];
      if (L.kind === "straight") {
        const room = robot.room(start, dir, []);
        if (!room) continue;
        goal = addv(start, DIRS[dir], rand(1, room));
      } else if (L.kind === "turn") {
        const a = rand(0, robot.room(start, dir, []));
        const mid = addv(start, DIRS[dir], a);
        const turn = pick([1, 3]); // right or left
        const d2 = (dir + turn) % 4, room = robot.room(mid, d2, []);
        if (!room) continue;
        goal = addv(mid, DIRS[d2], rand(1, room));
      } else if (L.kind === "maze") {
        // Last level: 7 rocks, and the shortest route needs at least 2 turns and 9 to 14 steps.
        goal = [rand(0, ROBOT_N - 1), rand(0, ROBOT_N - 1)];
        if (Math.abs(goal[0] - start[0]) + Math.abs(goal[1] - start[1]) < 4) continue;
        const free = [];
        for (let x = 0; x < ROBOT_N; x++) for (let y = 0; y < ROBOT_N; y++) if (!same([x, y], start) && !same([x, y], goal)) free.push([x, y]);
        rocks = shuffle(free).slice(0, 7);
        const path = robot.solve(start, dir, goal, rocks, true);
        if (!path || path.length < 9 || path.length > 14 || path.filter((c) => c !== "F").length < 2) continue;
      } else {
        goal = [rand(0, ROBOT_N - 1), rand(0, ROBOT_N - 1)];
        if (Math.abs(goal[0] - start[0]) + Math.abs(goal[1] - start[1]) < 3) continue;
        const free = [];
        for (let x = 0; x < ROBOT_N; x++) for (let y = 0; y < ROBOT_N; y++) if (!same([x, y], start) && !same([x, y], goal)) free.push([x, y]);
        rocks = shuffle(free).slice(0, 4);
        if (!robot.reachable(start, goal, rocks)) continue;
        // make sure the rocks actually matter: the straight line ahead must not lead to the star
        if (robot.room(start, dir, rocks) >= 1 && same(addv(start, DIRS[dir], Math.abs(goal[0] - start[0]) + Math.abs(goal[1] - start[1])), goal)) continue;
      }
      if (!same(start, goal)) { ok = true; break; }
    }
    if (!ok && L.kind === "maze") { // never happens in practice; an open grid is always winnable in 14 steps
      start = [0, 0]; dir = 1; goal = [4, 4]; rocks = [];
    }
    const t = newTask({ L, start, dir, goal, rocks, pos: start, d: dir, angle: dir * 90, prog: [] });

    const cells = [];
    for (let y = 0; y < ROBOT_N; y++) for (let x = 0; x < ROBOT_N; x++) cells.push(`<rect x="${x * CELL + 3}" y="${y * CELL + 3}" width="${CELL - 6}" height="${CELL - 6}" rx="10" class="${(x + y) % 2 ? "cell-a" : "cell-b"}"/>`);
    const rockSvg = rocks.map(([x, y]) => `<g transform="translate(${x * CELL} ${y * CELL})"><path class="rock" d="M14 78 L10 56 L28 28 L58 20 L86 40 L91 76 Q52 90 14 78 Z"/><path d="M30 34 L56 27 L70 37 L44 46 Z" fill="#d5dbe3"/><path d="M44 46 L40 70 M70 37 L78 62" stroke="#5d6470" stroke-width="3" stroke-linecap="round"/><path d="M16 84 l4 -14 l5 14 l5 -9 l4 9z" fill="#4a9a32"/></g>`).join("");
    const wrap = h(`<div class="robot-wrap">
      <svg class="robot-grid" viewBox="0 0 ${ROBOT_N * CELL} ${ROBOT_N * CELL}" role="img" aria-label="Robot grid">
        ${cells.join("")}${rockSvg}
        <polygon points="${STAR_PATH(goal[0] * CELL + 50, goal[1] * CELL + 50, 36)}" fill="#ffd23f" stroke="#e0a800" stroke-width="4"/>
        <g class="robot-pos">${ROBOT_SVG}</g>
      </svg>
      <div class="prog-strip" aria-label="Your steps"></div>
    </div>`);
    t.robotEl = wrap.querySelector(".robot-pos");
    t.strip = wrap.querySelector(".prog-strip");
    t.gridEl = wrap.querySelector("svg");
    $("stage").replaceChildren(wrap);
    robot.place(true);
    robot.renderStrip();

    const quarter = L.kind === "rocks" || L.kind === "maze";
    const g = $("ground"); g.innerHTML = "";
    const btn = (cmd, label) => {
      const b = h(`<button class="cmd-btn" data-cmd="${cmd}">${ARROW[cmd]}<span>${label}</span></button>`);
      b.onclick = () => robot.add(cmd);
      return b;
    };
    g.append(btn("F", "Forward"));
    if (L.kind !== "straight") { g.append(btn("L", quarter ? "¼ turn left" : "Turn left")); g.append(btn("R", quarter ? "¼ turn right" : "Turn right")); }
    const undo = h('<button class="soft cmd-undo" aria-label="Undo">⌫</button>');
    undo.onclick = () => { if (!busy && t.prog.length) { t.prog.pop(); click(false); robot.renderStrip(); } };
    const go = h(`<button class="check">${TICK}Go</button>`);
    go.onclick = () => robot.run(go);
    g.append(undo, go);

    if (L.kind === "straight") setInstruction("Help the robot get to the <b>star</b>", "Help the robot get to the star. Tap forward, then press Go.");
    else if (L.kind === "turn") setInstruction("Get to the <b>star</b>: go forward and turn", "Help the robot get to the star. Use forward and turns, then press Go.");
    else setInstruction("Go round the <b>rocks</b> to the star", "Get to the star. Go round the rocks with quarter turns.");
  },
  // The shortest program (F, L, R) from start to goal, or null if there is none.
  solve(start, dir, goal, rocks, turns) {
    const key = (p, d) => `${p},${d}`, seen = new Set([key(start, dir)]), queue = [[start, dir, []]];
    while (queue.length) {
      const [p, d, steps] = queue.shift();
      if (same(p, goal)) return steps;
      const moves = [["F", addv(p, DIRS[d]), d]];
      if (turns) moves.push(["L", p, (d + 3) % 4], ["R", p, (d + 1) % 4]);
      for (const [c, np, nd] of moves) {
        if (!inGrid(np) || rocks.some((r) => same(r, np)) || seen.has(key(np, nd))) continue;
        seen.add(key(np, nd)); queue.push([np, nd, [...steps, c]]);
      }
    }
    return null;
  },
  // Only the sentences the last level says (all already in tools/make_voice.py; its label is collected separately).
  voiceLines() {
    return ["Get to the star. Go round the rocks with quarter turns.", "Oops! The robot hit a rock. Try again.",
      "Oops! The robot hit a wall. Try again.", "Not there yet. Try again.", "Add some steps first.", "Yes! The robot found the star."];
  },
  room(p, d, rocks) { // free cells straight ahead
    let n = 0, q = addv(p, DIRS[d]);
    while (inGrid(q) && !rocks.some((r) => same(r, q))) { n++; q = addv(q, DIRS[d]); }
    return n;
  },
  reachable(a, b, rocks) {
    const seen = new Set([a.join()]), queue = [a];
    while (queue.length) {
      const p = queue.shift();
      if (same(p, b)) return true;
      for (const d of DIRS) {
        const q = addv(p, d);
        if (inGrid(q) && !rocks.some((r) => same(r, q)) && !seen.has(q.join())) { seen.add(q.join()); queue.push(q); }
      }
    }
    return false;
  },
  place(instant) {
    const t = task, el = t.robotEl;
    if (instant) el.style.transition = "none";
    el.style.transform = `translate(${t.pos[0] * CELL + 50}px, ${t.pos[1] * CELL + 54}px) rotate(${t.angle}deg)`;
    if (instant) { void el.getBoundingClientRect(); el.style.transition = ""; }
  },
  renderStrip() {
    const t = task;
    t.strip.innerHTML = t.prog.length
      ? t.prog.map((c, i) => `<span class="step" data-i="${i}">${ARROW[c]}</span>`).join("")
      : '<span class="strip-hint">Your steps go here</span>';
  },
  add(cmd) {
    const t = task;
    if (busy || t.prog.length >= 14) return;
    t.prog.push(cmd); click(); robot.renderStrip();
  },
  reset() {
    const t = task;
    t.pos = t.start; t.d = t.dir; t.angle = t.dir * 90;
    t.strip.querySelectorAll(".step").forEach((s) => s.classList.remove("now"));
    robot.place(true);
  },
  async run(goBtn) {
    const t = task;
    if (busy) return;
    if (!t.prog.length) { say("Add some steps first."); return; }
    busy = true;
    robot.reset();
    const g = gen;
    const pause = () => wait(reduced ? 60 : 420);
    for (let i = 0; i < t.prog.length; i++) {
      const steps = t.strip.querySelectorAll(".step");
      steps.forEach((s, k) => s.classList.toggle("now", k === i));
      const c = t.prog[i];
      if (c === "L" || c === "R") {
        t.d = (t.d + (c === "R" ? 1 : 3)) % 4; t.angle += c === "R" ? 90 : -90;
        tone(c === "R" ? 660 : 560, 0, 0.1, { type: "triangle", vol: 0.12 });
        robot.place(); await pause(); if (g !== gen) return;
        continue;
      }
      const next = addv(t.pos, DIRS[t.d]);
      const rock = t.rocks.some((r) => same(r, next));
      if (!inGrid(next) || rock) {
        boing(); shakeEl(t.gridEl);
        task.mistakes++;
        say(rock ? "Oops! The robot hit a rock. Try again." : "Oops! The robot hit a wall. Try again.");
        await wait(1300); if (g !== gen) return;
        robot.reset(); busy = false; return;
      }
      t.pos = next; click(); robot.place(); await pause(); if (g !== gen) return;
    }
    if (same(t.pos, t.goal)) { win(goBtn, "Yes! Found the star", "Yes! The robot found the star."); return; }
    miss("Not there yet. Try again.");
    await wait(1300); if (g !== gen) return;
    robot.reset(); busy = false;
  },
};
// Plays the right answer through the real controls (used by ?selftest).
robot.test = {
  answer() {
    const t = task;
    const path = robot.solve(t.start, t.dir, t.goal, t.rocks, t.L.kind !== "straight");
    if (!path) throw new Error("the star can't be reached");
    if (path.length > 14) throw new Error(`the shortest route needs ${path.length} steps but only 14 fit`);
    for (const c of path) tap(document.querySelector(`[data-cmd="${c}"]`));
    tapCheck();
  },
};
GAMES.robot = robot;
