// Пробный тест HSK 1 по настоящим вариантам (H10000–H11005): картинки заданий вырезаны из бланка,
// аудио — запись экзамена. Аудирование (20 заданий, ~15 мин) → 3 минуты перенести ответы → чтение (20 заданий, 17 мин).
// Проверка в конце: баллы, зачёт от 120 из 200, разбор каждого задания с расшифровкой и фрагментом аудио.
(function () {
  "use strict";
  const ZOOM = 2.4, PT = 1.3;            // картинки отрисованы в 2.4× от размера бланка; на экране — 1.3 px на пункт бланка
  const FILL = 180, READ = 17 * 60;      // секунды: перенос ответов, чтение
  const PARTS = [
    { id: "l1", sec: "li", q: [1, 5], kind: "tf", t: "Аудирование · часть 1", d: "Каждая фраза звучит два раза. Подходит ли к ней картинка? Отметь ✓ или ✗." },
    { id: "l2", sec: "li", q: [6, 10], kind: "abc", t: "Аудирование · часть 2", d: "Каждое предложение звучит два раза. Выбери картинку, которая к нему подходит." },
    { id: "l3", sec: "li", q: [11, 15], kind: "af", t: "Аудирование · часть 3", d: "Короткие диалоги, каждый звучит два раза. Выбери картинку к каждому диалогу." },
    { id: "l4", sec: "li", q: [16, 20], kind: "abc", t: "Аудирование · часть 4", d: "Один говорит фразу, второй задаёт по ней вопрос. Выбери ответ." },
    { id: "r1", sec: "re", q: [21, 25], kind: "tf", t: "Чтение · часть 1", d: "Подходит ли слово к картинке? Отметь ✓ или ✗." },
    { id: "r2", sec: "re", q: [26, 30], kind: "af", t: "Чтение · часть 2", d: "Выбери картинку к каждому предложению." },
    { id: "r3", sec: "re", q: [31, 35], kind: "af", t: "Чтение · часть 3", d: "Найди ответ на каждый вопрос." },
    { id: "r4", sec: "re", q: [36, 40], kind: "af", t: "Чтение · часть 4", d: "Какое слово подходит в пропуск?" }
  ];
  const LET = ["A", "B", "C", "D", "E", "F"];
  let E = null, api = null, root = null, tick = null;
  const audio = new Audio();
  audio.preload = "metadata";

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const mmss = s => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  const ansOf = q => E.test.ans[q - 1];               // "1" — ✓, "0" — ✗, иначе буква
  const label = v => v == null ? "—" : v === "1" ? "✓" : v === "0" ? "✗" : v;
  const partOf = q => PARTS.find(p => q >= p.q[0] && q <= p.q[1]);
  const qs = p => { const a = []; for (let q = p.q[0]; q <= p.q[1]; q++) a.push(q); return a; };

  function img(name, alt, cls) {
    const sz = E.test.img[name];
    if (!sz) return "";
    const w = Math.round(sz[0] / ZOOM * PT);
    return `<img class="x-img${cls ? " " + cls : ""}" src="hsk/${E.test.id}/${name}.webp" width="${sz[0]}" height="${sz[1]}" style="width:min(100%,${w}px)" alt="${esc(alt)}" loading="lazy" decoding="async">`;
  }

  // ---------- запуск ----------
  function start(test, opt, a) {
    api = a;
    E = { test, strict: !!opt.strict, phase: "intro", picks: Array(40).fill(null), t0: 0, end: 0, follow: true, nowQ: 0, only: false };
    audio.pause();
    audio.src = `hsk/${test.id}/listening.mp3`;
    audio.currentTime = 0;
  }
  function begin() {
    E.phase = "listen"; E.t0 = Date.now();
    audio.currentTime = 0;
    const p = audio.play();
    if (p && p.catch) p.catch(() => {});
    api.redraw(); api.toTop();
  }
  function toFill() {
    audio.pause();
    E.phase = "fill"; E.end = Date.now() + FILL * 1000;
    api.redraw();
  }
  function toRead() {
    audio.pause();
    E.phase = "read"; E.end = Date.now() + READ * 1000;
    api.redraw(); api.toTop();
  }
  function finish(auto) {
    audio.pause();
    const sec = E.t0 ? Math.round((Date.now() - E.t0) / 1000) : 0;
    let li = 0, re = 0;
    for (let q = 1; q <= 40; q++) if (E.picks[q - 1] === ansOf(q)) { if (q <= 20) li += 5; else re += 5; }
    E.phase = "done"; E.auto = !!auto; E.score = { li, re, score: li + re, sec };
    api.saveTest({ t: Date.now(), score: li + re, li, re, sec, v: E.test.id }, E.picks.filter((p, k) => p === ansOf(k + 1)).length);
    api.redraw(); api.toTop();
  }
  function stopAll() { audio.pause(); clearInterval(tick); tick = null; E = null; }

  // ---------- отрисовка ----------
  function html() {
    if (!E) return "";
    if (E.phase === "intro") return introHTML();
    if (E.phase === "done") return resultHTML();
    const sec = E.phase === "read" ? "re" : "li";
    const n = E.picks.filter(p => p != null).length;
    const bar = `<div class="x-bar" data-x-bar><div class="x-bar-row">` +
      `<button type="button" class="btn" data-x-exit>✕ Выйти</button>` +
      `<span class="x-phase">${E.phase === "listen" ? "Аудирование" : E.phase === "fill" ? "Перенеси ответы" : "Чтение"}</span>` +
      `<span class="x-clock" data-x-clock>${clockText()}</span>` +
      `<span class="x-count" data-x-count>${n} / 40</span></div>` +
      (sec === "li" ? playerHTML() : "") + `</div>`;
    let body = PARTS.filter(p => p.sec === sec).map(partHTML).join("");
    let foot = "";
    if (E.phase === "listen") foot = `<div class="x-foot"><p class="muted small">Когда запись закончится, будет 3 минуты, чтобы проверить ответы, потом начнётся чтение.</p><button type="button" class="btn-go" data-x-to-read>Перейти к чтению</button></div>`;
    else if (E.phase === "fill") foot = `<div class="x-foot"><p class="muted small">Аудирование закончилось. Проверь ответы — чтение начнётся само, когда время выйдет.</p><button type="button" class="btn-go" data-x-to-read>Начать чтение сейчас</button></div>`;
    else foot = `<div class="x-foot"><button type="button" class="btn-go" data-x-finish>Закончить тест</button></div>`;
    return `<div class="tr-session x-exam" data-mode="exam"><p class="tr-kicker">Пробный тест HSK 1 · вариант ${esc(E.test.id)}</p>${bar}${body}${foot}</div>`;
  }
  function clockText() {
    if (E.phase === "listen") {
      const d = audio.duration || E.test.dur;
      return `осталось ~${mmss(d - audio.currentTime + FILL)}`;
    }
    return `осталось ${mmss((E.end - Date.now()) / 1000)}`;
  }
  function playerHTML() {
    const d = audio.duration || E.test.dur;
    const strict = E.strict;
    return `<div class="x-player${strict ? " strict" : ""}">` +
      `<button type="button" class="x-pbtn" data-x-play aria-label="${audio.paused ? "Слушать" : "Пауза"}"${strict && !audio.paused ? " hidden" : ""}>${audio.paused ? "▶" : "❚❚"}</button>` +
      (strict ? "" : `<button type="button" class="x-pbtn x-skip" data-x-seek="-5" aria-label="Назад на 5 секунд">−5</button>`) +
      `<input type="range" class="x-range" data-x-range min="0" max="${Math.round(d * 10)}" step="1" value="${Math.round(audio.currentTime * 10)}" aria-label="Перемотка записи"${strict ? " disabled" : ""}>` +
      (strict ? "" : `<button type="button" class="x-pbtn x-skip" data-x-seek="5" aria-label="Вперёд на 5 секунд">+5</button>`) +
      `<span class="x-time" data-x-time>${mmss(audio.currentTime)} / ${mmss(d)}</span>` +
      `<span class="x-now" data-x-now>${E.nowQ ? `звучит задание ${E.nowQ}` : ""}</span>` +
      (strict ? "" : `<label class="x-follow"><input type="checkbox" data-x-follow${E.follow ? " checked" : ""}> листать за записью</label>`) +
      `</div>`;
  }
  function choices(p, q) {
    const pick = E.picks[q - 1];
    const vals = p.kind === "tf" ? ["1", "0"] : p.kind === "abc" ? LET.slice(0, 3) : LET;
    const ex = E.test.ex[p.id];
    return `<div class="x-choices x-${p.kind}" role="group" aria-label="Ответ на задание ${q}">` + vals.map(v =>
      `<button type="button" class="x-ch${pick === v ? " on" : ""}${v === ex ? " x-exl" : ""}" data-x-pick="${q}" data-v="${v}" aria-pressed="${pick === v}"` +
      `${v === ex ? ` title="Этот ответ занят примером"` : ""}>${label(v)}</button>`).join("") + `</div>`;
  }
  function partHTML(p) {
    let h = `<section class="x-part" id="x-${p.id}"><h2 class="x-part-h">${p.t} <span class="muted">· задания ${p.q[0]}–${p.q[1]}</span></h2><p class="x-part-d">${p.d}</p>`;
    h += `<details class="x-example"${p.id === "l1" || p.id === "r1" ? " open" : ""}><summary>Пример</summary><div class="x-paper">${img(p.id + "-ex", "Пример")}</div></details>`;
    if (p.id === "l3" || p.id === "r2" || p.id === "r4") h += `<div class="x-paper x-opts">${img(p.id + "-opts", "Варианты A–F")}</div>`;
    if (p.id === "r3") h += `<div class="x-paper x-opts x-r3">${LET.map(l => img("r3-" + l, "Ответ " + l)).join("")}</div>`;
    if (E.test.ex[p.id]) h += `<p class="muted small x-exnote">Вариант ${E.test.ex[p.id]} уже использован в примере.</p>`;
    h += qs(p).map(q => {
      const pic = p.id === "l3" ? `<span class="x-qn">${q}.</span>` : `<div class="x-paper">${img("q" + String(q).padStart(2, "0"), "Задание " + q)}</div>`;
      return `<div class="x-q${E.picks[q - 1] != null ? " answered" : ""}${p.id === "l3" ? " x-q-row" : ""}" data-x-q="${q}">${pic}${choices(p, q)}</div>`;
    }).join("");
    return h + `</section>`;
  }
  function introHTML() {
    const t = E.test;
    return `<div class="tr-session x-exam"><p class="tr-kicker">Пробный тест HSK 1 · вариант ${esc(t.id)}</p>` +
      `<div class="fcard x-intro"><h2 class="tr-h">Как устроен тест</h2>` +
      `<ol class="x-steps"><li><b>Аудирование</b> — 20 заданий, запись идёт ${Math.round(t.dur / 60)} минут, каждое задание звучит два раза.</li>` +
      `<li><b>3 минуты</b> — проверить ответы на аудирование.</li><li><b>Чтение</b> — 20 заданий, 17 минут.</li></ol>` +
      `<p>За каждый верный ответ — 5 баллов: до 100 за аудирование и до 100 за чтение. Зачёт — от <b>120 из 200</b>. Ответы проверяются в конце, там же разбор каждого задания с расшифровкой записи.</p>` +
      `<p class="muted small">${E.strict ? "Режим как на экзамене: запись нельзя остановить или перемотать." : "Запись можно ставить на паузу и перематывать ползунком. Чтобы было как на экзамене, включи «без паузы и перемотки» перед началом."}</p>` +
      `<p class="muted small">Надень наушники или включи звук.</p></div>` +
      `<div class="btn-row tr-end"><button type="button" class="btn-go" data-x-begin data-focus>Начать аудирование</button><button type="button" class="btn" data-x-exit>Назад</button></div></div>`;
  }
  function resultHTML() {
    const { li, re, score, sec } = E.score, pass = score >= 120;
    const wrongN = E.picks.filter((p, k) => p !== ansOf(k + 1)).length;
    let h = `<div class="tr-session tr-result x-exam"><p class="tr-kicker">Пробный тест HSK 1 · вариант ${esc(E.test.id)}</p>` +
      `<h2 class="tr-h">Результат: ${score} из 200 — ${pass ? "зачёт" : "пока не зачёт"}</h2>` +
      (E.auto ? `<p class="tr-hint">Время на чтение вышло — тест закончился сам.</p>` : "") +
      `<div class="tr-summary"><div class="tr-stat"><span class="v">${li}</span><span class="t">аудирование из 100</span></div>` +
      `<div class="tr-stat"><span class="v">${re}</span><span class="t">чтение из 100</span></div>` +
      `<div class="tr-stat"><span class="v">${Math.max(1, Math.round(sec / 60))} мин</span><span class="t">заняло</span></div></div>` +
      `<div class="x-review-bar"><h3 class="tr-h3">Разбор</h3><div class="seg-btns"><button type="button" class="btn${E.only ? "" : " on"}" data-x-only="0" aria-pressed="${!E.only}">Все задания</button>` +
      `<button type="button" class="btn${E.only ? " on" : ""}" data-x-only="1" aria-pressed="${E.only}">Только ошибки · ${wrongN}</button></div></div>`;
    for (const p of PARTS) {
      const list = qs(p).filter(q => !E.only || E.picks[q - 1] !== ansOf(q));
      if (!list.length) continue;
      h += `<section class="x-part"><h2 class="x-part-h">${p.t} <span class="muted">· ${p.q[0]}–${p.q[1]}</span></h2>`;
      if (p.id === "l3" || p.id === "r2" || p.id === "r4") h += `<div class="x-paper x-opts">${img(p.id + "-opts", "Варианты A–F")}</div>`;
      if (p.id === "r3") h += `<div class="x-paper x-opts x-r3">${LET.map(l => img("r3-" + l, "Ответ " + l)).join("")}</div>`;
      h += list.map(q => {
        const my = E.picks[q - 1], ok = my === ansOf(q), num = String(q).padStart(2, "0"), t = E.test.t[q];
        return `<div class="x-q x-rev ${ok ? "ok" : "bad"}">` +
          `<div class="x-verdict"><b>${q}.</b> ${ok ? `<span class="x-tag ok">верно · ${label(my)}</span>` : `<span class="x-tag bad">твой ответ: ${label(my)}</span> <span class="x-tag ok">правильно: ${label(ansOf(q))}</span>`}</div>` +
          (p.id === "l3" ? "" : `<div class="x-paper">${img("q" + num, "Задание " + q)}</div>`) +
          (q <= 20 ? `<div class="x-script"><span class="muted small">Что звучало:</span><div class="x-paper">${img("s" + num, "Расшифровка задания " + q)}</div>` +
            (t ? `<button type="button" class="btn x-frag" data-x-frag="${q}">▶ Послушать задание ${q}</button>` : "") + `</div>` : "") +
          `</div>`;
      }).join("") + `</section>`;
    }
    return h + `<div class="btn-row tr-end"><button type="button" class="btn-go" data-x-again>Пройти этот вариант ещё раз</button><button type="button" class="btn" data-x-exit data-focus>К тренажёру</button></div></div>`;
  }

  // ---------- живые обновления без перерисовки (чтобы не сбивать прокрутку) ----------
  function $(sel) { return root ? root.querySelector(sel) : null; }
  function updLive() {
    if (!E || !root || !root.isConnected) { if (E && !audio.paused && (!root || !root.isConnected)) audio.pause(); return; }
    const c = $("[data-x-clock]"); if (c) c.textContent = clockText();
    if (E.phase === "fill" || E.phase === "read") {
      if (Date.now() >= E.end) { if (E.phase === "fill") toRead(); else finish(true); }
    }
  }
  function updPlayer() {
    if (!E || !root) return;
    const d = audio.duration || E.test.dur;
    const r = $("[data-x-range]");
    if (r && !r.matches(":active")) { r.max = Math.round(d * 10); r.value = Math.round(audio.currentTime * 10); }
    const tm = $("[data-x-time]"); if (tm) tm.textContent = `${mmss(audio.currentTime)} / ${mmss(d)}`;
    const pb = $("[data-x-play]"); if (pb) { if (E.strict) pb.hidden = !audio.paused; pb.textContent = audio.paused ? "▶" : "❚❚"; pb.setAttribute("aria-label", audio.paused ? "Слушать" : "Пауза"); }
    // какое задание звучит
    if (E.phase === "done") {
      if (E.fragEnd && audio.currentTime >= E.fragEnd) { audio.pause(); E.fragEnd = 0; }
      return;
    }
    const now = audio.currentTime;
    let q = 0;
    for (const k in E.test.t) { const [a, b] = E.test.t[k]; if (now >= a && now < b) q = +k; }
    if (q !== E.nowQ) {
      E.nowQ = q;
      const nw = $("[data-x-now]"); if (nw) nw.textContent = q ? `звучит задание ${q}` : "";
      root.querySelectorAll(".x-q.now").forEach(el => el.classList.remove("now"));
      const el = q && $(`[data-x-q="${q}"]`);
      if (el) {
        el.classList.add("now");
        if (E.follow && !audio.paused) {
          const bar = $("[data-x-bar]"), off = (bar ? bar.getBoundingClientRect().bottom : 0) + 8;
          const r = el.getBoundingClientRect();
          if (r.top < off || r.bottom > innerHeight) window.scrollTo({ top: scrollY + r.top - off, behavior: "smooth" });
        }
      }
    }
  }
  audio.addEventListener("timeupdate", updPlayer);
  audio.addEventListener("play", updPlayer);
  audio.addEventListener("pause", updPlayer);
  audio.addEventListener("loadedmetadata", updPlayer);
  audio.addEventListener("ended", () => { if (E && E.phase === "listen") toFill(); });

  function mount(el) {
    root = el;
    if (!tick) tick = setInterval(updLive, 500);
    const bar = $("[data-x-bar]");
    if (bar && api.topOffset) bar.style.top = api.topOffset() + "px";
    updPlayer();
  }

  // ---------- события ----------
  document.addEventListener("click", e => {
    if (!E || !root || !root.contains(e.target)) return;
    const t = e.target.closest("[data-x-pick],[data-x-play],[data-x-seek],[data-x-begin],[data-x-exit],[data-x-to-read],[data-x-finish],[data-x-again],[data-x-only],[data-x-frag]");
    if (!t || t.disabled) return;
    const d = t.dataset;
    if (d.xPick) {
      const q = +d.xPick, v = d.v;
      E.picks[q - 1] = E.picks[q - 1] === v ? null : v;   // второе нажатие снимает ответ
      const box = t.closest(".x-q");
      box.querySelectorAll(".x-ch").forEach(b => { const on = b.dataset.v === E.picks[q - 1]; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
      box.classList.toggle("answered", E.picks[q - 1] != null);
      const c = $("[data-x-count]"); if (c) c.textContent = `${E.picks.filter(p => p != null).length} / 40`;
    }
    else if ("xPlay" in d) { if (E.strict && !audio.paused) return; if (audio.paused) { const p = audio.play(); if (p && p.catch) p.catch(() => {}); } else audio.pause(); }
    else if (d.xSeek) audio.currentTime = Math.max(0, Math.min((audio.duration || E.test.dur) - 0.5, audio.currentTime + +d.xSeek));
    else if ("xBegin" in d) begin();
    else if ("xExit" in d) {
      if ((E.phase === "listen" || E.phase === "fill" || E.phase === "read") && !confirm("Выйти из теста? Ответы не сохранятся.")) return;
      stopAll(); api.stop();
    }
    else if ("xToRead" in d) {
      if (E.phase === "listen" && audio.currentTime < (audio.duration || E.test.dur) - 5 && !confirm("Запись ещё идёт. Перейти к чтению? Вернуться к аудированию будет нельзя.")) return;
      toRead();
    }
    else if ("xFinish" in d) {
      const miss = E.picks.slice(20).filter(p => p == null).length;
      if (miss && !confirm(`В чтении без ответа ${miss} ${api.plural(miss, "задание", "задания", "заданий")}. Закончить тест?`)) return;
      finish(false);
    }
    else if ("xAgain" in d) { start(E.test, { strict: E.strict }, api); api.redraw(); api.toTop(); }
    else if (d.xOnly) { E.only = d.xOnly === "1"; api.redraw(); }
    else if (d.xFrag) {
      const [a, b] = E.test.t[d.xFrag];
      audio.currentTime = a; E.fragEnd = b;
      const p = audio.play(); if (p && p.catch) p.catch(() => {});
    }
  });
  document.addEventListener("input", e => {
    if (!E || !e.target.matches || !e.target.matches("[data-x-range]")) return;
    audio.currentTime = +e.target.value / 10;
  });
  document.addEventListener("change", e => {
    if (!E || !e.target.matches || !e.target.matches("[data-x-follow]")) return;
    E.follow = e.target.checked;
  });
  document.addEventListener("keydown", e => {
    if (!E || !root || !root.isConnected || E.phase !== "listen" && E.phase !== "fill" || E.strict) return;
    if (e.key !== " " || /input|textarea|select|button/i.test((document.activeElement || {}).tagName || "")) return;
    e.preventDefault();
    if (audio.paused) audio.play().catch(() => {}); else audio.pause();
  });

  window.ZEXAM = { start, html, mount, active: () => !!E, stop: stopAll, tests: () => window.EXAMS || [] };
})();
