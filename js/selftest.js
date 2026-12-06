// Self-test: open the app with ?selftest (all games that have a test hook) or ?selftest=<id> (one game).
// For every level it starts a round, calls game.test.answer() (which plays the right answer through the
// real buttons), and checks a star was awarded. It also lists any spoken sentence that has no Cori
// recording, and any sentence a game says that its voiceLines() doesn't declare. It also checks the grown-ups
// progress view (js/parent.js): its press-and-hold gate, that missed rounds are recorded, and that it fits.
// Results appear in a panel on screen and in window.__selftest.
"use strict";

if (/[?&]selftest/.test(location.search)) addEventListener("load", () => setTimeout(runSelfTest, 400));

// test.answer() clicks elements directly, which works even when a child couldn't see them, so also look.
function screenProblems() {
  const stage = $("stage"), board = stage.firstElementChild, out = [];
  if (!board) return ["nothing on the stage"];
  const slack = 3, sb = stage.getBoundingClientRect();
  const name = (e) => `<${e.tagName.toLowerCase()} class="${e.getAttribute("class") || ""}">`;
  for (const e of document.querySelectorAll("#stage button:not([disabled]), #ground button:not([disabled])")) {
    const cs = getComputedStyle(e), r = e.getBoundingClientRect();
    if (cs.display === "none" || cs.visibility === "hidden" || e.closest("[hidden]") || e.getAnimations().length) continue;
    if (!r.width || !r.height) { out.push(`${name(e)} has no size`); continue; }
    const box = stage.contains(e) ? sb : { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
    if (r.left < box.left - slack || r.top < box.top - slack || r.right > box.right + slack || r.bottom > box.bottom + slack) out.push(`${name(e)} is off the screen at ${innerWidth}×${innerHeight}`);
    if (e.matches(".sym-card, .share-card, .choice") && !e.textContent.trim() && !e.querySelector("svg, .sq")) out.push(`${name(e)} is blank`);
  }
  for (const e of document.querySelectorAll("#ground > :not(button), #ground .box")) {
    const g = e.getBoundingClientRect();
    if (g.width && !e.getAnimations().length && (g.left < -slack || g.right > innerWidth + slack || g.bottom > innerHeight + slack)) out.push(`${name(e)} is off the grass at ${innerWidth}×${innerHeight}`);
  }
  const r = board.getBoundingClientRect();
  if (!board.getAnimations({ subtree: true }).length && (r.left < sb.left - slack || r.top < sb.top - slack || r.right > sb.right + slack || r.bottom > sb.bottom + slack)) out.push(`the board doesn't fit at ${innerWidth}×${innerHeight}`);
  return [...new Set(out)];
}

// The adaptive-level rules in advance() (core.js), played with made-up rounds on one game, then put back.
function adaptProblems() {
  const g = Object.values(GAMES).find((x) => x.levels.length >= 3);
  if (!g) return [];
  const out = [], was = { route, task, adapt: S.adapt, prog: JSON.stringify(prog(g.id)), missed: JSON.stringify(S.missed || []) }, p = prog(g.id);
  route = g.id; S.adapt = true;
  const slowSecs = g.slowSecs ?? ADAPT.slowSecs;
  const play = (mistakes, secs) => { task = { mistakes, start: Date.now() - secs * 1000 }; return advance(); };
  const expect = (what, lv, ok = true) => { if (p.level !== lv || !ok) out.push(`adaptive: ${what} (on level ${p.level + 1})`); };
  try {
    setLevel(p, 1);
    for (let i = 1; i < ADAPT.upAfter; i++) play(0, 5);
    expect("moved up too soon", 1);
    expect("clean rounds didn't move up", 2, play(0, 5));
    setLevel(p, 1); play(1, 5); play(0, slowSecs + 5);
    expect("a mistake or a slow round counted as clean", 1, p.rounds === 0);
    play(0, ADAPT.idleSecs + 60);
    expect("a round left idle didn't count", 1, p.rounds === 1);
    setLevel(p, 1);
    for (let i = 1; i < ADAPT.dropAfter; i++) play(ADAPT.struggleMistakes, 5);
    play(0, slowSecs + 5);
    for (let i = ADAPT.dropAfter; i < ADAPT.dropWindow - 1; i++) play(1, 5);
    expect("dropped back too soon", 1);
    play(1, 5);
    expect("struggling didn't drop back", 0);
    for (let i = 0; i < ADAPT.dropWindow * 2; i++) play(ADAPT.struggleMistakes, 5);
    expect("dropped below the first level", 0);
    S.adapt = false; setLevel(p, 1);
    for (let i = 0; i < ADAPT.upAfter * 2; i++) play(0, 5);
    expect("moved while levels were pinned", 1);
  } catch (e) { out.push(`adaptive: threw "${e.message}"`); }
  route = was.route; task = was.task; S.adapt = was.adapt; S.prog[g.id] = JSON.parse(was.prog); S.missed = JSON.parse(was.missed); save(); renderControls();
  return out;
}

async function runSelfTest() {
  const only = new URLSearchParams(location.search).get("selftest") || "";
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 60 && !clipMap; i++) await pause(50);

  // Speak nothing and move on instantly, so a full run takes seconds, not minutes.
  const heard = new Set();
  say = (text) => { if (text) heard.add(text); return Promise.resolve(); };
  afterSpeech = (speech, _ms, fn) => { const g = gen; speech.then(() => { if (g === gen) fn(); }); };

  const sentences = (line) => (line.match(/[^.!?]+[.!?]*/g) || []).map((s) => s.trim()).filter((s) => clipKey(s));
  // Lines the core says for every game (praise, level-up) count as declared.
  const declared = new Set([...PRAISE, "Perfect!", "Level up!"].map(clipKey));
  for (const g of Object.values(GAMES)) {
    try { (g.voiceLines?.() || []).forEach((l) => sentences(l).forEach((s) => declared.add(clipKey(s)))); } catch {}
    (g.levels || []).forEach((L) => declared.add(clipKey(L.label)));
  }

  const results = [];
  if (!only) { const f = adaptProblems(); results.push({ id: "adaptive levels", status: f.length ? "FAIL" : "ok", fails: f, undeclared: [] }); }
  for (const g of Object.values(GAMES)) {
    if (only && only !== g.id) continue;
    if (typeof g.test?.answer !== "function") { if (only) results.push({ id: g.id, status: "no test hook" }); continue; }
    location.hash = g.id;
    await pause(150);
    const fails = [], before = new Set(heard);
    for (let lv = 0; lv < g.levels.length; lv++) {
      for (let r = 0; r < 3; r++) {
        setLevel(prog(g.id), lv); renderControls();
        gen++; g.next(true); busy = false;
        await pause(80);
        const t = task, s0 = S.score;
        for (const p of screenProblems()) fails.push(`level ${lv + 1}: ${p}`);
        try { await g.test.answer(); }
        catch (e) { fails.push(`level ${lv + 1}: test.answer() threw "${e.message}"`); continue; }
        for (let i = 0; i < 240 && S.score === s0; i++) await pause(50); // up to 12s: a long robot route takes a while
        if (S.score === s0) fails.push(`level ${lv + 1}: the right answer didn't award a star`);
        for (let i = 0; i < 80 && task === t; i++) await pause(50);
        if (task === t) fails.push(`level ${lv + 1}: didn't move on to a new round`);
      }
    }
    const said = [...heard].filter((l) => !before.has(l));
    // Older games list only some lines in voiceLines() (the rest are in tools/make_voice.py), so a recorded line counts too.
    const known = (s) => declared.has(clipKey(s)) || !!clipMap?.[clipKey(s)];
    const undeclared = g.voiceLines ? [...new Set(said.flatMap(sentences).filter((s) => !known(s)))] : [];
    fails.push(...markupErrors); markupErrors.clear();
    results.push({ id: g.id, status: fails.length ? "FAIL" : "ok", fails: [...new Set(fails)], undeclared });
  }
  location.hash = "";
  if (!only || only === "parent") results.push(await testParentView(pause));

  const noVoice = [...new Set([...heard].flatMap(sentences).filter((s) => clipMap && !clipMap[clipKey(s)]))];
  window.__selftest = { results, noVoice };
  console.log("selftest", JSON.stringify(window.__selftest, null, 2));

  const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
  const panel = document.createElement("div");
  panel.className = "selftest";
  panel.innerHTML = `<h2>Self-test</h2>` +
    (results.length ? results.map((r) => `<p><b class="${r.status === "ok" ? "ok" : "bad"}">${esc(r.status)}</b> ${esc(r.id)}` +
      (r.fails?.length ? `<br>${r.fails.map(esc).join("<br>")}` : "") +
      (r.undeclared?.length ? `<br><i>Not in voiceLines():</i> ${r.undeclared.map(esc).join(" · ")}` : "") + "</p>").join("")
      : "<p>No game has a test hook yet (game.test.answer).</p>") +
    `<p><b class="${noVoice.length ? "bad" : "ok"}">${noVoice.length ? noVoice.length + " sentences have no recording" : "Every sentence has a recording"}</b>` +
    (noVoice.length ? `<br>${noVoice.slice(0, 40).map(esc).join(" · ")}<br>Run <code>uv run tools/make_voice.py</code>.` : "") + "</p>" +
    `<button onclick="this.parentElement.remove()">Close</button>`;
  document.body.append(panel);
}

// The grown-ups view: a tap or short press must not open it, a long press must; a round won after a wrong answer
// must be listed with its question; and the panel must fit the screen. Progress is put back afterwards.
async function testParentView(pause) {
  const fails = [], saved = JSON.stringify(S);
  const press = async (el, ms) => {
    el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true }));
    await pause(ms);
    el.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
  };
  const homeButton = async () => { location.hash = ""; await pause(150); return document.querySelector("#stage .home .grownups"); };
  try {
    let btn = await homeButton();
    if (!btn) throw new Error("no Grown-ups button on the home screen");
    tap(btn); await press(btn, 300); await pause(PARENT_HOLD_MS + 200);
    if (document.querySelector(".parent-view")) fails.push("a tap or short press opened the grown-ups view");
    closeSheets();

    // Lose a round's first answer, then win it, in the balloons (own win path) and a game that uses win().
    S.missed = [];
    const missedIn = [];
    for (const g of [GAMES.balloons, GAMES.croc].filter((x) => x?.test?.answer)) {
      location.hash = g.id; await pause(150);
      prog(g.id).level = 0; prog(g.id).rounds = 0; renderControls();
      gen++; g.next(true); busy = false; await pause(80);
      const t = task, p = prog(g.id), played = p.played || 0, stars = p.stars || 0;
      miss("Not quite.");
      await g.test.answer();
      for (let i = 0; i < 160 && task === t; i++) await pause(50);
      const m = S.missed.find((x) => x.g === g.id);
      if (!m) { fails.push(`${g.id}: a round with a wrong answer wasn't recorded as missed`); continue; }
      if (!m.q || !m.a) fails.push(`${g.id}: missed round recorded without its question or answer (${JSON.stringify(m)})`);
      if ((p.played || 0) !== played + 1) fails.push(`${g.id}: rounds played didn't go up`);
      if ((p.stars || 0) <= stars) fails.push(`${g.id}: the game's stars didn't go up`);
      missedIn.push([g, m]);
    }

    btn = await homeButton();
    await press(btn, PARENT_HOLD_MS + 200);
    const v = document.querySelector(".parent-view");
    if (!v) throw new Error("holding Grown-ups didn't open the progress view");
    const text = v.textContent;
    if (!text.includes(`${S.score} stars altogether`)) fails.push("the view doesn't show the star total");
    for (const [g, m] of missedIn) {
      if (!text.includes(g.name)) fails.push(`the view doesn't list ${g.name} under levels reached`);
      if (!text.includes(m.a)) fails.push(`the view doesn't list the missed ${g.id} question (${m.q} → ${m.a})`);
    }
    const panel = v.querySelector(".panel").getBoundingClientRect(), close = v.querySelector(".cancel");
    if (panel.top < -1 || panel.left < -1 || panel.bottom > innerHeight + 1 || panel.right > innerWidth + 1) fails.push(`the progress view doesn't fit at ${innerWidth}×${innerHeight}`);
    const cr = close.getBoundingClientRect();
    if (cr.height < 40 || cr.bottom > innerHeight + 1) fails.push(`Close isn't reachable at ${innerWidth}×${innerHeight}`);
    const sc = v.querySelector(".gu-scroll");
    if (sc.scrollWidth > sc.clientWidth + 1) fails.push(`the progress view scrolls sideways at ${innerWidth}×${innerHeight}`);
    tap(close); await pause(50);
    if (document.querySelector(".parent-view")) fails.push("Close didn't close the progress view");
  } catch (e) {
    fails.push(e.message);
  } finally {
    closeSheets();
    S = JSON.parse(saved); save(); renderControls();
    location.hash = ""; await pause(100);
  }
  return { id: "parent view", status: fails.length ? "FAIL" : "ok", fails, undeclared: [] };
}
