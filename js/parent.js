// Number Garden — the grown-ups progress view: stars, the level reached in each game, and the questions missed most.
// It opens from the "Grown-ups" button at the foot of the home screen, which has to be pressed and held (a simple
// gate a young child won't stumble through). Everything shown is read from this device's saved progress (S, kept
// in localStorage by core.js): nothing is sent anywhere.
"use strict";

const PARENT_HOLD_MS = 2000;
const PARENT_TOP_MISSED = 12;

function parentButton() {
  const b = h(`<button class="soft grownups" aria-label="Grown-ups: press and hold to see progress">
    <span class="hold-fill" aria-hidden="true"></span><span class="hold-label">Grown-ups</span></button>`);
  const label = b.querySelector(".hold-label");
  let timer = 0, hintTimer = 0;
  const idle = () => { label.textContent = "Grown-ups"; };
  function start(e) {
    if (timer) return;
    if (e?.cancelable) e.preventDefault();
    clearTimeout(hintTimer);
    b.classList.add("holding"); label.textContent = "Keep holding…";
    timer = setTimeout(() => { timer = 0; b.classList.remove("holding"); idle(); click(); openParentView(); }, PARENT_HOLD_MS);
  }
  function stop() {
    if (!timer) return;
    clearTimeout(timer); timer = 0;
    b.classList.remove("holding");
    label.textContent = "Press and hold";
    hintTimer = setTimeout(idle, 1800);
  }
  // iPad turns a long press into a system gesture (pointercancel) unless told not to (see .grownups in app.css),
  // so a hold ends only when the finger lifts.
  b.addEventListener("pointerdown", start);
  b.addEventListener("pointerup", stop);
  b.addEventListener("touchend", stop);
  b.addEventListener("contextmenu", (e) => e.preventDefault());
  b.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) { e.preventDefault(); start(); } });
  b.addEventListener("keyup", (e) => { if (e.key === "Enter" || e.key === " ") stop(); });
  return b;
}

function openParentView() {
  const games = Object.values(GAMES);
  const tried = games.filter((g) => { const p = S.prog[g.id]; return p && (p.played || p.stars || p.best || p.level); });
  const el = sheet(`<div class="gu-head"><h2>Progress</h2><button class="soft cancel">Close</button></div>
    <div class="gu-scroll">
      <p class="note">Kept on this device only. Nothing is sent anywhere.</p>
      <p class="gu-stars"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.6 1.3 6.5L12 17.2l-5.9 3.2 1.3-6.5L2.5 9.3l6.6-.8z" fill="#ffd23f" stroke="#e0a800" stroke-width="1.5" stroke-linejoin="round"/></svg>
        <b class="gu-score"></b> stars altogether</p>
      <h3>Levels reached</h3>
      <div class="gu-games"></div>
      <h3>Missed most</h3>
      <p class="note">A question is listed when the first answer was wrong (once per round, however many taps).</p>
      <ol class="gu-missed"></ol>
    </div>
    <p class="note version">Number Garden ${APP_VERSION}</p>`);
  el.classList.add("parent-view");
  el.querySelector(".gu-score").textContent = S.score;

  const list = el.querySelector(".gu-games");
  if (!tried.length) list.append(h('<p class="note">No games played yet.</p>'));
  for (const g of tried) {
    const p = S.prog[g.id], n = g.levels.length, best = Math.min(p.best || 0, n - 1);
    const row = h(`<div class="gu-game"><span class="gu-name"></span><span class="gu-level"></span>
      <span class="gu-bar" aria-hidden="true"><i></i></span><small class="gu-detail"></small></div>`);
    row.querySelector(".gu-name").textContent = g.name;
    row.querySelector(".gu-level").textContent = `Level ${best + 1} of ${n}`;
    row.querySelector(".gu-bar i").style.width = `${((best + 1) / n) * 100}%`;
    const played = p.played || 0;
    row.querySelector(".gu-detail").textContent = [
      `${best + 1 === n ? "Top level" : g.levels[best].label}`,
      `${plural(p.stars || 0, "star", "stars")}`,
      played ? `right first time ${p.firstTry || 0} of ${played}` : "",
      Math.min(p.level, n - 1) !== best ? `playing level ${Math.min(p.level, n - 1) + 1}` : "",
    ].filter(Boolean).join(" · ");
    list.append(row);
  }
  const untried = games.length - tried.length;
  if (tried.length && untried) list.append(h(`<p class="note">Not tried yet: ${untried} of ${games.length} games.</p>`));

  const ol = el.querySelector(".gu-missed");
  const missed = [...(S.missed || [])].filter((m) => GAMES[m.g]).sort((a, b) => b.n - a.n || b.t - a.t).slice(0, PARENT_TOP_MISSED);
  if (!missed.length) ol.replaceWith(h('<p class="note"><b>Nothing missed yet.</b></p>'));
  for (const m of missed) {
    const li = h('<li><span class="gu-q"></span><small></small></li>');
    const stem = (m.q || "").replace(/[\s=?]+$/, ""); // "1 + 6 = ?" with answer "1 + 6 = 7": just the answer
    li.querySelector(".gu-q").textContent = stem && m.a?.startsWith(stem) ? m.a : m.q && m.a ? `${m.q} → ${m.a}` : m.q || m.a;
    li.querySelector("small").textContent = `${GAMES[m.g].name} · missed ${m.n === 1 ? "once" : m.n === 2 ? "twice" : m.n + " times"}`;
    ol.append(li);
  }
  el.querySelector(".cancel").onclick = () => { click(false); el.remove(); };
  return el;
}
