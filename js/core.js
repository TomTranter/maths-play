// Number Garden — shared engine: storage, sound, speech, effects, task plumbing, chrome.
// Classic script (not a module) so the app also runs from file://. Top-level let/const here
// are shared with the game scripts that load after it.
"use strict";

const APP_VERSION = "3.6"; // shown in the grown-ups panel, to check a tablet has the latest update
const STORE_KEY = "balloon-pop-maths"; // original key, so existing scores carry over
// Adaptive levels: every threshold in one place, to tune after watching her play (see advance()).
// A round is "clean" when it was right first time and not slow; it lights one of the level dots.
// A round is a "struggle" when it took several wrong tries or was slow. Anything else just doesn't count.
const ADAPT = {
  upAfter: 4,           // clean rounds at a level to move up (the dots on the level button)
  slowSecs: 45,         // a round slower than this is a struggle, not clean, however it went (a game can set its own slowSecs)
  idleSecs: 180,        // slower than this she probably wandered off: the time is ignored
  struggleMistakes: 2,  // this many wrong tries in one round is a struggle (with 3 answers, 2 means guessing)
  dropWindow: 4,        // look at the last this many rounds at the current level…
  dropAfter: 3,         // …and drop back a level if this many of them were struggles
};
const COLORS = [
  { base: "#ff4d6d", dark: "#a8123a" },
  { base: "#ff9f1c", dark: "#a85a00" },
  { base: "#f5c400", dark: "#8a6a00" },
  { base: "#2ec27e", dark: "#0f6b40" },
  { base: "#3aa6e8", dark: "#13558a" },
  { base: "#9b5de5", dark: "#52248f" },
  { base: "#f15bb5", dark: "#8f1762" },
];
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const GAMES = {}; // id -> game; insertion order is the home-screen order

// Register a game (see docs/ADDING_A_GAME.md). A game can bring its own styles in `game.css`.
function addGame(game) {
  GAMES[game.id] = game;
  if (game.css) {
    const style = document.createElement("style");
    style.dataset.game = game.id;
    style.textContent = game.css;
    document.head.append(style);
  }
}

const $ = (id) => document.getElementById(id);
const markupErrors = new Set(); // reported by ?selftest
const h = (html) => {
  const t = document.createElement("template"); t.innerHTML = html.trim();
  // more than one top-level element usually means broken markup, such as a button inside a button
  if (t.content.childElementCount > 1) markupErrors.add(`h() lost part of: ${html.trim().slice(0, 70)}`);
  return t.content.firstElementChild;
};
const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = rand(0, i); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
const pick = (arr) => arr[rand(0, arr.length - 1)];
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

let S = { score: 0, sound: true, mode: "up", adapt: true, prog: {}, missed: [] };
// Per game: level (current, 0-based), rounds (clean rounds at it: the dots), recent (the last few rounds there as
// [mistakes, seconds]), best (highest level reached by playing), stars, played (rounds won) and firstTry (won with
// no wrong answer). The last four are shown in the grown-ups view (js/parent.js).
const prog = (id) => (S.prog[id] ||= { level: 0, rounds: 0, recent: [] });
function setLevel(p, lv) { p.level = lv; p.rounds = 0; p.recent = []; }
function loadState() { try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch { return {}; } }
function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch {} }

/* ================= sound ================= */
let ac = null;
function audio() {
  if (!S.sound) return null;
  try {
    if (!ac) {
      // iPad: let the game's sound play even when the silent switch is on (Safari 16.4+).
      try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch {}
      ac = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (ac.state === "suspended") ac.resume();
  } catch { ac = null; }
  return ac;
}
function tone(freq, start, dur, { type = "sine", vol = 0.18, to = null } = {}) {
  const a = audio(); if (!a) return;
  const t = a.currentTime + start;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}
function popSound() {
  const a = audio(); if (!a) return;
  const len = Math.floor(a.sampleRate * 0.09);
  const buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  src.buffer = buf; f.type = "bandpass"; f.frequency.value = 1800; g.gain.value = 0.9;
  src.connect(f).connect(g).connect(a.destination); src.start();
  tone(520, 0, 0.08, { type: "triangle", vol: 0.15, to: 140 });
}
const NOTES = [523.25, 659.25, 783.99, 1046.5];
const chime = (step) => tone(NOTES[step % 4], 0.05, 0.3, { type: "triangle", vol: 0.16 });
const click = (up = true) => tone(up ? 880 : 600, 0, 0.06, { type: "triangle", vol: 0.12, to: up ? 1200 : 400 });
const coinSound = () => { tone(1568, 0, 0.12, { type: "square", vol: 0.06 }); tone(2093, 0.07, 0.25, { type: "square", vol: 0.05 }); };
function boing() { tone(260, 0, 0.18, { vol: 0.2, to: 150 }); tone(200, 0.16, 0.22, { vol: 0.16, to: 120 }); }
function fanfare() { NOTES.forEach((n, i) => tone(n, i * 0.11, i === 3 ? 0.5 : 0.18, { type: "triangle", vol: 0.16 })); }

/* ================= speech ================= */
/* Every line is spoken by Cori, a voice pre-recorded into the app (tools/make_voice.py) — iPad Safari only
   gives web pages its basic voices. A line is split into sentences on . ! ? and each sentence is looked up
   whole, so it keeps its natural rhythm. A sentence without a whole clip is pieced together from fragments
   (numbers "34", pence "34p", "5s", and runs of words matched longest-first). Only if that fails does the
   line fall back to the device's own voice (best British voice; Apple's joke voices are never used). */
const NOVELTY_VOICES = /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|kathy|princess|grandma|grandpa|eddy|flo|reed|rocko|sandy|shelley)\b/i;
function fallbackVoice() {
  let all = [];
  try { all = speechSynthesis.getVoices(); } catch {}
  const score = (v) => (/en[-_]GB/i.test(v.lang) ? 10 : /^en/i.test(v.lang) ? 5 : 0) + (/premium|enhanced/i.test(v.voiceURI || "") ? 3 : 0);
  return all.filter((v) => /^en/i.test(v.lang || "") && !NOVELTY_VOICES.test(v.name) && !/eloquence|speech\.synthesis\.voice/i.test(v.voiceURI || ""))
    .sort((a, b) => score(b) - score(a))[0] || null;
}

const CLIP_BASE = "audio/cori/";
let clipMap = null;
fetch(CLIP_BASE + "manifest.json").then((r) => r.json()).then((m) => { clipMap = m; }).catch(() => {});

// Clip key for a sentence or fragment; must match key() in tools/make_voice.py.
const clipKey = (s) => (s.toLowerCase().replace(/’/g, "'").replace(/&/g, " and ").match(/\d+[ps]?|[a-z']+/g) || []).join(" ");

function toClips(text) {
  if (!clipMap) return null;
  const seq = [];
  for (const sentence of text.match(/[^.!?]+[.!?]*/g) || []) {
    const k = clipKey(sentence);
    if (!k) continue;
    if (clipMap[k]) seq.push({ file: clipMap[k] });
    else {
      const parts = fragmentClips(sentence);
      if (!parts) return null;
      seq.push(...parts);
    }
    seq.push({ pause: 0.3 });
  }
  while (seq.length && seq.at(-1).pause) seq.pop(); // no dead air at the end of a line
  return seq.length ? seq : null;
}

// Safety net: build one sentence from phrase and number clips.
function fragmentClips(sentence) {
  const t = sentence.toLowerCase().replace(/’/g, "'").replace(/&/g, " and ").replace(/([a-z']),\s+(?=[a-z])/g, "$1 ");
  const toks = t.match(/\d+[ps]?|[a-z']+|,/g) || [];
  const seq = [];
  let i = 0;
  while (i < toks.length) {
    const tk = toks[i];
    if (tk === ",") { seq.push({ pause: 0.12 }); i++; continue; }
    if (/^\d/.test(tk)) {
      const f = clipMap[tk];
      if (!f) return null;
      seq.push({ file: f }); i++; continue;
    }
    let j = i;
    while (j < toks.length && /^[a-z']+$/.test(toks[j])) j++;
    let e = j;
    for (; e > i; e--) {
      const f = clipMap[toks.slice(i, e).join(" ")];
      if (f) { seq.push({ file: f }); break; }
    }
    if (e === i) return null;
    i = e;
  }
  return seq;
}

const clipBuffers = new Map(); // file -> Promise<AudioBuffer>; capped so a long session doesn't hoard memory
function loadClip(a, file) {
  if (!clipBuffers.has(file)) {
    if (clipBuffers.size > 160) clipBuffers.delete(clipBuffers.keys().next().value);
    const p = fetch(CLIP_BASE + file)
      .then((r) => r.arrayBuffer())
      .then((b) => new Promise((ok, fail) => a.decodeAudioData(b, ok, fail)));
    p.catch(() => clipBuffers.delete(file));
    clipBuffers.set(file, p);
  }
  return clipBuffers.get(file);
}

let clipRun = null; // the line currently playing: { sources, finish }
function stopClips() {
  if (!clipRun) return;
  const run = clipRun; clipRun = null;
  run.sources.forEach((s) => { try { s.stop(); } catch {} });
  run.finish();
}
// Plays a clip sequence; resolves true when finished or cut off, false if it couldn't play at all.
async function playClips(seq) {
  const a = audio();
  if (!a) return false;
  stopClips();
  let finish;
  const done = new Promise((r) => (finish = r));
  const run = { sources: [], finish: () => finish(true) };
  clipRun = run;
  let bufs;
  try { bufs = await Promise.all(seq.map((s) => (s.file ? loadClip(a, s.file) : null))); }
  catch { if (clipRun === run) clipRun = null; return false; }
  if (clipRun !== run) return true; // a newer line started while loading
  let t = a.currentTime + 0.04;
  seq.forEach((s, k) => {
    if (s.pause) { t += s.pause; return; }
    const src = a.createBufferSource();
    src.buffer = bufs[k];
    src.connect(a.destination);
    src.start(t);
    run.sources.push(src);
    t += bufs[k].duration + 0.035;
  });
  setTimeout(() => { if (clipRun === run) { clipRun = null; finish(true); } }, (t - a.currentTime) * 1000 + 30);
  return done;
}

// Speaks a line and resolves when it has finished (or was cut off by a newer line).
// Fallback timers cover browsers that never fire onend or block speech entirely.
let currentUtterance = null; // held so Chrome doesn't garbage-collect it and drop onend
function say(text, delay = 0) {
  return new Promise((resolve) => {
    if (!text || !S.sound) return resolve();
    setTimeout(async () => {
      const seq = toClips(text);
      if (seq) {
        try { speechSynthesis.cancel(); } catch {}
        if (await playClips(seq)) return resolve();
      }
      stopClips();
      if (!("speechSynthesis" in window)) return resolve();
      let done = false;
      const finish = () => { if (!done) { done = true; resolve(); } };
      try {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = "en-GB";
        try { const v = fallbackVoice(); if (v) { u.voice = v; u.lang = v.lang; } } catch {} // never lose speech over a voice
        u.rate = 0.92; u.pitch = 1; // raised pitch sounds robotic on iPad voices
        u.onend = finish; u.onerror = finish;
        currentUtterance = u;
        speechSynthesis.speak(u);
        setTimeout(() => { if (!speechSynthesis.speaking && !speechSynthesis.pending) finish(); }, 1200);
        setTimeout(finish, 3000 + text.length * 150);
      } catch { finish(); }
    }, delay);
  });
}

/* ================= effects ================= */
const cv = $("fx"), cx = cv.getContext("2d");
let parts = [], raf = 0;
function sizeCanvas() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener("resize", sizeCanvas); sizeCanvas();
function tick() {
  cx.clearRect(0, 0, innerWidth, innerHeight);
  parts = parts.filter((p) => p.life > 0);
  for (const p of parts) {
    p.vy += p.g; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= 1;
    cx.globalAlpha = Math.min(1, p.life / 20);
    cx.fillStyle = p.color;
    cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot);
    if (p.rect) cx.fillRect(-p.s, -p.s / 2, p.s * 2, p.s); else { cx.beginPath(); cx.arc(0, 0, p.s, 0, 7); cx.fill(); }
    cx.restore();
  }
  cx.globalAlpha = 1;
  raf = parts.length ? requestAnimationFrame(tick) : 0;
}
const runFx = () => { if (!raf) raf = requestAnimationFrame(tick); };
function burst(x, y, color) {
  const n = reduced ? 6 : 18;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, sp = 4 + Math.random() * 5;
    parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 0.25, s: 4 + Math.random() * 6, rect: i % 2 === 0, rot: a, vr: 0.2, life: 40, color });
  }
  runFx();
}
function confetti() {
  const n = reduced ? 30 : 140, cols = COLORS.map((c) => c.base).concat("#ffd23f", "#ffffff");
  for (let i = 0; i < n; i++) {
    parts.push({ x: Math.random() * innerWidth, y: -20 - Math.random() * innerHeight * 0.4, vx: (Math.random() - 0.5) * 3, vy: 2 + Math.random() * 3, g: 0.06, s: 5 + Math.random() * 5, rect: true, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, life: 150 + Math.random() * 60, color: cols[i % cols.length] });
  }
  runFx();
}
function floatText(cls, text, x, y) {
  const el = document.createElement("div");
  el.className = cls; el.textContent = text; document.body.appendChild(el);
  const w = el.offsetWidth, hh = el.offsetHeight;
  el.animate(
    [{ transform: `translate(${x - w / 2}px, ${y - hh / 2}px) scale(.6)`, opacity: 1 },
     { transform: `translate(${x - w / 2}px, ${y - hh / 2 - 80}px) scale(1.2)`, opacity: 0 }],
    { duration: 900, easing: "ease-out" }
  ).onfinish = () => el.remove();
}
function banner(text, ms = 1500) {
  document.querySelectorAll(".banner").forEach((b) => b.remove());
  const el = document.createElement("div");
  el.className = "banner"; el.textContent = text; document.body.appendChild(el);
  setTimeout(() => el.remove(), ms);
}
function shakeEl(el) {
  if (reduced || !el) return;
  el.animate([{ transform: "translateX(0)" }, { transform: "translateX(-10px)" }, { transform: "translateX(10px)" }, { transform: "translateX(-6px)" }, { transform: "translateX(0)" }], { duration: 350 });
}
function bumpScore(by) {
  S.score += by;
  if (route) prog(route).stars = (prog(route).stars || 0) + by;
  save(); $("score").textContent = S.score;
  const b = $("scoreBox"); b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump");
}

/* ================= task plumbing ================= */
let route = "";
let gen = 0;          // bumps on every new task or screen; stale timers check it
let busy = false;
let task = null;
let spokenInstruction = "";
const later = (fn, ms) => { const g = gen; setTimeout(() => { if (g === gen) fn(); }, ms); };
function newTask(fields) { gen++; busy = false; task = { mistakes: 0, start: Date.now(), ...fields }; return task; }
const level = (game) => game.levels[prog(game.id).level];

function setInstruction(html, spoken, speak = true) {
  $("say").hidden = false;
  $("sayText").innerHTML = html;
  spokenInstruction = spoken;
  if (speak) say(spoken, 250);
}

// Called after every right answer. `answer` is a short label for the round (such as "12" or "3 × 4 = 12"), kept
// with the question if the round had a wrong answer, for the grown-ups view. Moves up a level after ADAPT.upAfter
// clean rounds, back down one when most recent rounds were a struggle, and otherwise stays put. Returns true for
// a level up (which is announced); a drop back is quiet, so it never feels like a telling-off. Levels don't move
// when a grown-up pins them.
function advance(answer = "") {
  const g = GAMES[route], p = prog(route);
  noteRound(p, answer);
  p.best = Math.max(p.best || 0, p.level);
  if (!S.adapt) { save(); return false; }
  const secs = (Date.now() - (task?.start ?? Date.now())) / 1000;
  const mistakes = task?.mistakes ?? 0;
  const slowSecs = g.slowSecs ?? ADAPT.slowSecs;
  const timed = secs <= ADAPT.idleSecs, slow = timed && secs > slowSecs;
  if (!Array.isArray(p.recent)) p.recent = [];
  p.recent = [...p.recent, [mistakes, timed ? Math.round(secs) : null]].slice(-ADAPT.dropWindow);
  if (mistakes === 0 && !slow) p.rounds++;
  const struggles = p.recent.filter(([m, t]) => m >= ADAPT.struggleMistakes || (t ?? 0) > slowSecs).length;
  let up = false;
  if (p.rounds >= ADAPT.upAfter) {
    if (p.level < g.levels.length - 1) { setLevel(p, p.level + 1); up = true; }
    else p.rounds = 0; // top level: keep going, the dots start again
  } else if (p.level > 0 && p.recent.length >= ADAPT.dropWindow && struggles >= ADAPT.dropAfter) {
    setLevel(p, p.level - 1);
  }
  p.best = Math.max(p.best || 0, p.level);
  save(); renderControls();
  return up;
}

// Questions missed: one entry per game + question + answer, counted once per round however many wrong taps.
// Stays on this device (localStorage, like the stars); capped so it can't grow without end.
const MISSED_MAX = 200;
function noteRound(p, answer) {
  p.played = (p.played || 0) + 1;
  if (!task?.mistakes) { p.firstTry = (p.firstTry || 0) + 1; return; }
  const q = $("sayText").textContent.replace(/\s+/g, " ").trim();
  const list = (S.missed ||= []);
  let m = list.find((x) => x.g === route && x.q === q && x.a === answer);
  if (!m) list.push((m = { g: route, q, a: answer, n: 0 }));
  m.n++; m.t = Date.now();
  if (list.length > MISSED_MAX) {
    list.sort((x, y) => y.n - x.n || y.t - x.t);
    list.length = MISSED_MAX;
  }
}
// "Yes! 3 + 4 = 7" -> "3 + 4 = 7": the answer part of a win line.
const answerOf = (line) => String(line).replace(/^(Yes|Brilliant|Spot on|Close|Great job|Well done|That's right|Fantastic)!\s*/i, "").replace(/[.!]+$/, "").trim();

// Moves on only once the line has been fully spoken and a minimum celebration time has passed.
function afterSpeech(speech, minMs, fn) {
  const g = gen;
  Promise.all([speech.then(() => wait(400)), wait(minMs)]).then(() => { if (g === gen) fn(); });
}

// Varied praise for a right answer (each is a recorded clip in tools/make_voice.py PHRASES).
const PRAISE = ["Yes!", "Well done!", "Brilliant!", "Great job!", "That's right!", "Fantastic!", "Spot on!"];
let lastPraise = "";
function praise() {
  let p;
  do { p = pick(PRAISE); } while (p === lastPraise);
  return (lastPraise = p);
}

function win(el, text, spoken) {
  busy = true;
  const pts = task.mistakes === 0 ? 2 : 1;
  const r = el.getBoundingClientRect();
  floatText("plus", "+" + pts, r.left + r.width / 2, r.top);
  bumpScore(pts); fanfare(); confetti();
  task.onWin?.();
  // the banner is usually the short answer; when it has no numbers ("Found the star") the spoken line may
  const ans = [answerOf(text), answerOf(spoken)].find((x) => /\d/.test(x)) || answerOf(text) || answerOf(spoken);
  // Games write "Yes! …"; swap the opener for a random praise in both the banner and the voice.
  const p = praise();
  text = text.replace(/^Yes!/, p);
  spoken = spoken.replace(/^(Yes|Brilliant)!/, p);
  const up = advance(ans);
  const lvl = GAMES[route].levels[prog(route).level].label;
  banner(up ? "Level up!" : text, 1600);
  afterSpeech(say(up ? `${spoken}. Level up! ${lvl}.` : spoken, 150), up ? 2600 : 2000, () => GAMES[route].next());
}
function miss(text) { task.mistakes++; boing(); say(text); }

/* Helpers for game test hooks (game.test.answer, used by ?selftest). */
// Wait until the game is ready for taps (entrance animations, hops and so on have finished).
async function settle(maxMs = 4000) { for (let i = 0; i < maxMs / 40 && busy; i++) await wait(40); await wait(30); }
// Tap an element like a finger would (works for SVG shapes too, which have no .click()).
function tap(el, x, y) {
  if (!el) throw new Error("tap: nothing to tap");
  el.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: x, clientY: y }));
}
// Tap the answer button on the grass whose text matches.
function tapChoice(text) {
  const b = [...document.querySelectorAll("#ground .choice")].find((x) => x.textContent.trim() === String(text) || x.getAttribute("aria-label") === String(text));
  if (!b) throw new Error(`no answer button "${text}" on screen`);
  tap(b);
}
const tapCheck = () => tap(document.querySelector("#ground .check"));

function distractors(n, lo, hi, deltas, first = []) {
  const out = [];
  for (const v of [...first, ...shuffle(deltas.map((d) => n + d))]) {
    if (v >= lo && v <= hi && v !== n && !out.includes(v)) out.push(v);
    if (out.length === 2) break;
  }
  return out;
}
// Three big answer buttons on the grass. `fmt` turns a value into its label.
function choices(answer, wrongs, wrongSay, winText, winSay, { fmt = String, wide = false } = {}) {
  const g = $("ground"); g.innerHTML = "";
  shuffle([answer, ...wrongs]).forEach((n) => {
    const b = h(`<button class="choice${wide ? " wide" : ""}"></button>`);
    b.textContent = fmt(n);
    b.onclick = () => {
      if (busy) return;
      if (n === answer) win(b, winText, winSay);
      else { b.disabled = true; shakeEl(b); miss(wrongSay); }
    };
    g.append(b);
  });
}
const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function checkRow(onCheck, onClear) {
  const g = $("ground"); g.innerHTML = "";
  if (onClear) {
    const c = h('<button class="soft">Clear</button>');
    c.onclick = () => { if (!busy) { click(false); onClear(); } };
    g.append(c);
  }
  const b = h(`<button class="check">${TICK}Check</button>`);
  b.onclick = () => { if (!busy) onCheck(b); };
  g.append(b);
}
const moreOrLess = (have, want) => (have < want ? "Not quite. You need more." : "Too many! Take some away.");

/* ================= chrome + routing ================= */
const SPEAKER_ON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="#1d3557"/><path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" fill="none" stroke="#1d3557" stroke-width="2" stroke-linecap="round"/></svg>';
const SPEAKER_OFF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="#1d3557"/><path d="M16 9l6 6M22 9l-6 6" stroke="#d6336c" stroke-width="2.4" stroke-linecap="round"/></svg>';

function renderControls() {
  $("score").textContent = S.score;
  $("soundBtn").innerHTML = S.sound ? SPEAKER_ON : SPEAKER_OFF;
  const c = $("controls"); c.replaceChildren();
  const g = GAMES[route];
  if (!g) return;
  const p = prog(g.id);
  if (p.level >= g.levels.length) p.level = 0;
  const dots = S.adapt ? Array.from({ length: ADAPT.upAfter }, (_, i) => `<i class="${i < p.rounds ? "on" : ""}"></i>`).join("") : "";
  const chip = h(`<button class="chip" aria-label="Choose a level"><span class="chip-lvl">Level ${p.level + 1}</span><span>${g.levels[p.level].label}</span>${dots ? `<span class="dots">${dots}</span>` : ""}</button>`);
  chip.onclick = () => { click(); openLevelPicker(g); }; // defined in main.js
  c.append(chip);
  g.extraControls?.(c);
}

function showHome() {
  $("homeBtn").hidden = true;
  $("say").hidden = true;
  $("ground").replaceChildren();
  const home = h(`<div class="home"><h1>Number Garden</h1></div>`);
  // Games without a `year` are Years 1 and 2; games with `year: 3` get their own group below them.
  const groups = [Object.values(GAMES).filter((g) => !g.year), Object.values(GAMES).filter((g) => g.year === 3)];
  groups.forEach((games, i) => {
    if (!games.length) return;
    if (i) home.append(h(`<h2 class="home-year">Year 3</h2>`));
    const tiles = h(`<div class="tiles"></div>`);
    for (const g of games) {
      const t = h(`<button class="tile">${g.art}<span></span><small></small></button>`);
      t.querySelector("span").textContent = g.name;
      t.querySelector("small").textContent = g.strand;
      t.onclick = () => { audio(); click(); location.hash = g.id; };
      tiles.append(t);
    }
    home.append(tiles);
  });
  home.append(parentButton()); // js/parent.js
  $("stage").replaceChildren(home);
}

function show() {
  gen++; busy = false; task = null;
  try { speechSynthesis.cancel(); } catch {}
  const id = location.hash.slice(1);
  route = GAMES[id] ? id : "";
  document.body.dataset.route = route;
  renderControls();
  if (!route) { showHome(); return; }
  $("homeBtn").hidden = false;
  GAMES[route].next(true);
}
