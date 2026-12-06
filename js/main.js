// Number Garden — boot: wire the chrome, restore progress, route, register the offline cache.
"use strict";

$("say").addEventListener("click", () => say(spokenInstruction));
$("homeBtn").addEventListener("click", () => { click(false); location.hash = ""; });
$("soundBtn").addEventListener("click", () => {
  S.sound = !S.sound; save(); renderControls();
  if (!S.sound) { stopClips(); try { speechSynthesis.cancel(); } catch {} } else chime(2);
});

function closeSheets() { document.querySelectorAll(".sheet").forEach((s) => s.remove()); }
function sheet(inner) {
  closeSheets();
  const el = h(`<div class="sheet" role="dialog" aria-modal="true"><div class="panel">${inner}</div></div>`);
  const openedAt = performance.now();
  // Tap outside to close, but not with the tap that lands as a finger lifts after a press-and-hold opened it.
  el.addEventListener("click", (e) => { if (e.target === el && performance.now() - openedAt > 700) el.remove(); });
  document.body.append(el);
  return el;
}

// Level list for one game: pick any level; it starts fresh from there. Levels also move up and down by
// themselves (advance() in core.js); the switch below pins them where a grown-up puts them, in every game.
function openLevelPicker(g) {
  const p = prog(g.id);
  const el = sheet(`<h2></h2><p class="note">Choose a level</p><div class="level-list"></div>
    <button class="soft adapt-toggle" aria-pressed="false"></button><button class="soft cancel">Close</button>
    <p class="note version">Number Garden ${APP_VERSION}</p>`);
  el.querySelector("h2").textContent = g.name;
  const list = el.querySelector(".level-list");
  g.levels.forEach((L, i) => {
    const b = h(`<button class="level-btn${i === p.level ? " on" : ""}"><span class="lvl-num">${i + 1}</span><span class="lvl-name"></span></button>`);
    b.querySelector(".lvl-name").textContent = L.label;
    b.onclick = () => {
      setLevel(p, i); save(); el.remove(); click();
      renderControls(); g.next(true);
    };
    list.append(b);
  });
  const adapt = el.querySelector(".adapt-toggle");
  const showAdapt = () => {
    adapt.setAttribute("aria-pressed", S.adapt);
    adapt.textContent = S.adapt ? "Levels change by themselves" : "Levels stay where you put them";
  };
  adapt.onclick = () => { S.adapt = !S.adapt; save(); click(S.adapt); showAdapt(); renderControls(); };
  showAdapt();
  el.querySelector(".cancel").onclick = () => el.remove();
}
addEventListener("hashchange", () => { closeSheets(); show(); }); // a level list left open by Back would start a game on the home screen

(function start() {
  const saved = loadState();
  S.score = +saved.score || 0;
  S.sound = saved.sound !== false;
  S.mode = saved.mode === "down" ? "down" : "up";
  S.adapt = saved.adapt !== false;
  S.prog = saved.prog && typeof saved.prog === "object" ? saved.prog : {};
  for (const p of Object.values(S.prog)) if (p && typeof p === "object") p.best = Math.max(+p.best || 0, +p.level || 0);
  S.missed = Array.isArray(saved.missed) ? saved.missed.filter((m) => m && typeof m.g === "string" && m.n > 0) : [];
  save();
  show();
})();

// Offline support. Only works over http(s); opening index.html as a file still plays, just not offline-cached.
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
