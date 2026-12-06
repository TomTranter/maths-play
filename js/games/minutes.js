// Minute Clock — NC Y3: tell and write the time from an analogue clock, including using Roman numerals
// from I to XII; read the time to the nearest minute; record and compare time in terms of hours and minutes.
//
// Every time is to the exact minute (never a multiple of 5, which the Clock game already covers).
// Uses clockFace() from js/games/clock.js, which loads first.
"use strict";

const MINUTES_ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
const MINUTES_PAST = Array.from({ length: 29 }, (_, i) => i + 1).filter((m) => m % 5);
const MINUTES_TO = MINUTES_PAST.map((m) => 60 - m);
// Words for a time the hands show: hour hand on (just past) `hr`, long hand on minute `m`.
function minutesLabel(hr, m) {
  const next = (hr % 12) + 1;
  if (m === 0) return `${hr} o'clock`;
  if (m === 15) return `quarter past ${hr}`;
  if (m === 30) return `half past ${hr}`;
  if (m === 45) return `quarter to ${next}`;
  const k = m < 30 ? m : 60 - m, unit = k % 5 ? (k === 1 ? " minute" : " minutes") : "";
  return m < 30 ? `${k}${unit} past ${hr}` : `${k}${unit} to ${next}`;
}
const minutesDigital = (hr, m) => `${hr}:${String(m).padStart(2, "0")}`;
const MINUTES_HINT = {
  minute: "Count the minutes from the 12. Count in fives, then ones.",
  side: "Look at the long hand. Is it past the hour, or coming up to the next one?",
  past: "Look at the short hand. Which number has it just gone past?",
  to: "For minutes to, say the hour that comes next.",
};

const minutes = {
  id: "minutes", name: "Minute Clock", strand: "Time to the minute", year: 3,
  levels: [
    { label: "Minutes past", mins: MINUTES_PAST },
    { label: "Minutes to", mins: MINUTES_TO },
    { label: "Digital time", mins: [...MINUTES_PAST, ...MINUTES_TO], digital: true },
    { label: "Roman numerals", mins: [...MINUTES_PAST, ...MINUTES_TO], roman: true },
  ],
  art: `<svg viewBox="0 0 120 90" aria-hidden="true">
    <circle cx="44" cy="45" r="38" fill="#fff" stroke="#1d3557" stroke-width="4"/>
    ${Array.from({ length: 60 }, (_, i) => { const a = (i * Math.PI) / 30, r1 = i % 5 ? 33 : 29;
      return `<line x1="${(44 + r1 * Math.sin(a)).toFixed(1)}" y1="${(45 - r1 * Math.cos(a)).toFixed(1)}" x2="${(44 + 35 * Math.sin(a)).toFixed(1)}" y2="${(45 - 35 * Math.cos(a)).toFixed(1)}" stroke="#1d3557" stroke-width="${i % 5 ? 1 : 2.4}"/>`; }).join("")}
    <line x1="44" y1="45" x2="${(44 + 28 * Math.sin((23 * Math.PI) / 30)).toFixed(1)}" y2="${(45 - 28 * Math.cos((23 * Math.PI) / 30)).toFixed(1)}" stroke="#13558a" stroke-width="3.5" stroke-linecap="round"/>
    <line x1="44" y1="45" x2="${(44 + 18 * Math.sin((4.38 * Math.PI) / 6)).toFixed(1)}" y2="${(45 - 18 * Math.cos((4.38 * Math.PI) / 6)).toFixed(1)}" stroke="#e63946" stroke-width="5" stroke-linecap="round"/>
    <circle cx="44" cy="45" r="3.5" fill="#1d3557"/>
    <rect x="86" y="32" width="30" height="26" rx="6" fill="#1d3557"/>
    <text x="101" y="51" text-anchor="middle" font-size="13" font-weight="800" fill="#ffd23f" font-family="Baloo 2, sans-serif">4:23</text>
  </svg>`,

  css: `
    .minutes-wrap .clockface .digits.roman { font-size: 15px; }
  `,

  next() {
    const L = level(minutes);
    const hr = rand(1, 12), m = pick(L.mins);
    const fmt = L.digital ? minutesDigital : minutesLabel;
    const answer = fmt(hr, m);
    const t = newTask({ hr, m, answer });

    const wrap = h(`<div class="clockwrap minutes-wrap">${clockFace()}</div>`);
    if (L.roman) wrap.querySelectorAll(".digits").forEach((e, i) => {
      e.textContent = MINUTES_ROMAN[i];
      e.classList.add("roman");
    });
    for (const [sel, deg] of [[".hand.hour", (hr % 12) * 30 + m * 0.5], [".hand.minute", m * 6]]) {
      const el = wrap.querySelector(sel);
      el.style.transition = "none";
      el.style.transform = `rotate(${deg}deg)`;
    }
    $("stage").replaceChildren(wrap);
    setInstruction("What time is it?", "What time is it?");

    // The usual slips: the mirror time (past/to swapped), miscounting by 5, and reading the wrong hour.
    const past = m < 30, wrap60 = (x) => ((x % 60) + 60) % 60, hourOf = (x) => ((x + 11) % 12) + 1;
    const near = [m + 5, m - 5].filter((x) => x > 0 && x < 60 && (x < 30) === past);
    const wrongs = [
      { text: fmt(hr, 60 - m), hint: MINUTES_HINT.side },
      { text: fmt(hr, pick(near.length ? near : [wrap60(m + 1)])), hint: MINUTES_HINT.minute },
      // Wrong hour: past the hour (and every digital time) the slip is reading the next hour; for "minutes to" it's the hour just gone.
      { text: fmt(hourOf(past || L.digital ? hr + 1 : hr - 1), m), hint: past || L.digital ? MINUTES_HINT.past : MINUTES_HINT.to },
    ].filter((w, i, a) => w.text !== answer && a.findIndex((x) => x.text === w.text) === i);
    const g = $("ground"); g.innerHTML = "";
    for (const o of shuffle([{ text: answer }, ...shuffle(wrongs).slice(0, 2)])) {
      const b = h(`<button class="choice wide"></button>`);
      b.textContent = o.text;
      b.onclick = () => {
        if (busy) return;
        if (o.text === answer) win(b, answer, `Yes! It's ${minutesLabel(hr, m)}.`);
        else { b.disabled = true; shakeEl(b); miss(o.hint); }
      };
      g.append(b);
    }
  },

  voiceLines() {
    const lines = ["What time is it?", ...Object.values(MINUTES_HINT)];
    for (let hr = 1; hr <= 12; hr++) for (const m of [...MINUTES_PAST, ...MINUTES_TO]) lines.push(`Yes! It's ${minutesLabel(hr, m)}.`);
    return lines;
  },

  test: {
    answer() { tapChoice(task.answer); },
  },
};
addGame(minutes);
