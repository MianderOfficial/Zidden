// Пробный тест HSK 1 по настоящим вариантам (H10000–H11005) и «случайный» — задания из разных вариантов.
// Задания — текст с пиньинем (как на бланке), картинки — только там, где на бланке картинка.
// Аудирование (20 заданий) → 3 минуты проверить ответы → чтение (20 заданий, 17 минут).
// В конце — баллы, зачёт от 120 из 200, разбор каждого задания с расшифровкой и фрагментом записи.
(function () {
  "use strict";
  const FILL = 180;   // секунды
  const GAP = 0.6;                    // пауза между заданиями в случайном варианте, с
  // lay — как часть выглядит на экране (общая разметка для HSK 2.0 и 3.0)
  const PARTS2 = [
    { id: "l1", sec: "li", kind: "tf", t: "Аудирование · часть 1", d: "Каждая фраза звучит два раза. Подходит ли к ней картинка? Отметь ✓ или ✗." },
    { id: "l2", sec: "li", kind: "pic3", t: "Аудирование · часть 2", d: "Каждое предложение звучит два раза. Выбери картинку, которая к нему подходит." },
    { id: "l3", sec: "li", kind: "af", t: "Аудирование · часть 3", d: "Короткие диалоги, каждый звучит два раза. Выбери картинку к каждому диалогу." },
    { id: "l4", sec: "li", kind: "abc", t: "Аудирование · часть 4", d: "Один говорит фразу, второй задаёт по ней вопрос. Выбери ответ." },
    { id: "r1", sec: "re", kind: "tf", t: "Чтение · часть 1", d: "Подходит ли слово к картинке? Отметь ✓ или ✗." },
    { id: "r2", sec: "re", kind: "af", t: "Чтение · часть 2", d: "Выбери картинку к каждому предложению." },
    { id: "r3", sec: "re", kind: "af", t: "Чтение · часть 3", d: "Найди ответ на каждый вопрос." },
    { id: "r4", sec: "re", kind: "af", t: "Чтение · часть 4", d: "Какое слово подходит в пропуск?" }
  ].map(p => ({ ...p, lay: p.id }));
  // новый HSK 3.0 (с 2026 года): те же 40 заданий, но другие типы заданий
  const PARTS3 = [
    { id: "n1", lay: "l2", sec: "li", t: "Аудирование · часть 1", d: "Каждая фраза звучит два раза. Выбери картинку, которая к ней подходит." },
    { id: "n2", lay: "q3", sec: "li", t: "Аудирование · часть 2", d: "Звучит вопрос, два раза. Выбери подходящий ответ." },
    { id: "n3", lay: "l3", sec: "li", t: "Аудирование · часть 3", d: "Короткие диалоги, каждый звучит два раза. Выбери картинку к каждому диалогу." },
    { id: "n4", lay: "l4", sec: "li", t: "Аудирование · часть 4", d: "Фраза или диалог, потом вопрос по нему. Выбери ответ." },
    { id: "n5", lay: "r2", sec: "re", t: "Чтение · часть 1", d: "Выбери картинку к каждому предложению." },
    { id: "n6", lay: "r3", sec: "re", t: "Чтение · часть 2", d: "Найди ответ на каждый вопрос." },
    { id: "n7", lay: "r4", sec: "re", t: "Чтение · часть 3", d: "Какое слово подходит в пропуск?" },
    { id: "n8", lay: "r5", sec: "re", t: "Чтение · часть 4", d: "Прочитай предложение и ответь на вопрос со звёздочкой ★." }
  ];
  const fmt3 = id => { const t = testById(id); return !!(t && t.fmt === 3); };
  const partsOf = id => fmt3(id) ? PARTS3 : PARTS2;
  const layOf = pid => (PARTS2.concat(PARTS3).find(p => p.id === pid) || {}).lay;
  const SHARED = { l3: 1, r2: 1, r3: 1, r4: 1 };   // (по lay) у этих частей общие варианты ответа — часть берётся из одного варианта целиком
  const LET = ["A", "B", "C", "D", "E", "F"];
  const LISTEN_N = 20;   // HSK 1: задания 1–20 — аудирование, 21–40 — чтение
  const LOWQ = new Set(["H11004", "H11005"]);   // записаны с частотой 11 кГц — звук глухой
  let E = null, api = null, root = null, tick = null;
  const audio = new Audio();
  audio.preload = "metadata";

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const mmss = s => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  const label = v => v == null ? "—" : v === "1" ? "✓" : v === "0" ? "✗" : v;
  const tests = () => window.EXAMS || [];
  const testById = id => tests().find(t => t.id === id);
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pickOne = a => a[Math.floor(Math.random() * a.length)];

  // ---------- текст с пиньинем ----------
  function zh(toks, o) {
    o = o || {};
    if (o.mark) {   // подряд идущие ключевые токены — одной подсветкой
      const mk = keyIdx(toks, o.mark), o2 = Object.assign({}, o, { mark: null }); let h = "", run = [];
      const flush = () => { if (run.length) h += `<mark class="x-key">${zh(run, o2)}</mark>`; run = []; };
      (toks || []).forEach((t, i) => { if (mk.has(i)) run.push(t); else { flush(); h += zh([t], o2); } });
      flush(); return h;
    }
    return (toks || []).map((t, i) => {
      if (typeof t === "string") return `<span class="x-pn">${esc(t)}</span>`;
      if (t && typeof t === "object" && !Array.isArray(t)) {   // пропуск
        const v = o.fill;
        return `<span class="x-gap${v ? " filled" : ""}">（<span class="x-gap-in">${v ? v : t.gap ? esc(t.gap) : "&nbsp;"}</span>）</span>`;
      }
      const [h, p] = t;
      const ruby = `<ruby>${esc(h)}<rt>${esc(p || "")}</rt></ruby>`;
      return o.links && api.hasWord(h) ? `<a class="x-w" href="${api.href(h)}">${ruby}</a>` : ruby;
    }).join("");
  }
  // индексы токенов, которые попадают в ключевые слова (для подсветки в разборе)
  function keyIdx(toks, keys) {
    const txt = [], own = [];
    toks.forEach((t, i) => { const s = typeof t === "string" ? t : Array.isArray(t) ? t[0] : ""; for (const ch of s) { txt.push(ch); own.push(i); } });
    const str = txt.join(""), hit = new Set();
    for (const k of keys) {
      if (!k) continue;
      let at = str.indexOf(k);
      while (at >= 0) { for (let c = at; c < at + [...k].length; c++) if (typeof toks[own[c]] !== "string") hit.add(own[c]); at = str.indexOf(k, at + 1); }
    }
    return hit;
  }
  // расшифровка в виде диалога: реплики «男：/女：/问：» — отдельными пузырями
  const WHO = { "男": ["м", "Мужчина"], "女": ["ж", "Женщина"], "问": ["q", "Вопрос"] };
  function dialog(ls, o) {
    return `<div class="x-dlg">` + (ls || []).map(l => {
      let who = null, toks = l;
      if (typeof l[0] === "string") { const m = l[0].match(/^([男女问])[：:]\s*/); if (m) { who = WHO[m[1]]; const rest = l[0].slice(m[0].length); toks = (rest ? [rest] : []).concat(l.slice(1)); } }
      return `<div class="x-say${who ? " x-say-" + who[0] : ""}">${who ? `<span class="x-who">${who[1]}</span>` : ""}<div class="x-bub x-zh">${zh(toks, o)}</div></div>`;
    }).join("") + `</div>`;
  }
  const lines = (ls, o) => (ls || []).map(l => `<div class="x-ln">${zh(l, o)}</div>`).join("");
  function pic(src, name, alt) {
    const t = testById(src), sz = t && t.img[name];
    if (!sz) return "";
    return `<img class="x-pic${t.fmt === 3 ? " x-photo" : ""}" src="hsk/${src}/${name}.webp" width="${sz[0]}" height="${sz[1]}" alt="${esc(alt || "")}" loading="lazy" decoding="async">`;
  }

  // ---------- сборка теста ----------
  function build(id) {
    const parts = {};
    let n = 0;
    const ids = id === "mix" ? tests().filter(t => t.fmt !== 3).map(t => t.id) : [id];
    const PARTS = partsOf(id);
    for (const p of PARTS) {
      let src, qs;
      if (id !== "mix" || SHARED[p.id]) {
        src = id === "mix" ? pickOne(ids) : id;
        qs = testById(src).parts[p.id].qs.map(q => ({ src, q }));
      } else {
        // задания из разных вариантов: на каждое место — задание с тем же номером из случайного варианта
        // (диктор называет номер задания, так он совпадёт с номером на экране)
        const n0 = testById(ids[0]).parts[p.id].qs.length;
        qs = [];
        for (let k = 0; k < n0; k++) {
          const s = pickOne(ids);
          qs.push({ src: s, q: testById(s).parts[p.id].qs[k] });
        }
        src = pickOne(ids);   // откуда пример (и объяснение диктора к части)
      }
      parts[p.id] = { src, part: testById(src).parts[p.id], qs: qs.map(x => ({ ...x, num: ++n, p: p.id })) };
    }
    const items = PARTS.flatMap(p => parts[p.id].qs);
    // запись аудирования: целиком (настоящий вариант) или по заданиям из разных записей (случайный)
    let segs;
    if (id === "mix") {
      // приветствие → для каждой части объяснение диктора на китайском и пример → задания → «听力考试现在结束»
      segs = [];
      const add = (src, r, num) => { if (r) segs.push({ src, a: r[0], b: r[1], num: num || 0 }); };
      const any = pickOne(ids);
      add(any, testById(any).li && testById(any).li.open);
      for (const p of PARTS.filter(p => p.sec === "li")) {
        const P = parts[p.id], li = testById(P.src).li || {};
        add(P.src, li[p.id]);
        P.qs.forEach(x => { if (x.q.t) add(x.src, x.q.t, x.num); });
      }
      add(any, testById(any).li && testById(any).li.end);
    }
    else segs = [{ src: id, a: 0, b: testById(id).dur }];
    let off = 0;
    segs.forEach(s => { s.off = off; off += s.b - s.a + (id === "mix" ? GAP : 0); });
    return { parts, items, segs, total: off, P: PARTS, read: (fmt3(id) ? 20 : 17) * 60 };
  }

  // ---------- запись: несколько отрезков как одна дорожка ----------
  function segAt(v) {
    const S = E.segs;
    for (let i = S.length - 1; i >= 0; i--) if (v >= S[i].off) return i;
    return 0;
  }
  function vtime() {
    const s = E.segs[E.seg];
    return s ? s.off + Math.max(0, Math.min(s.b - s.a, audio.currentTime - s.a)) : 0;
  }
  function loadSeg(i, local, play) {
    const s = E.segs[i];
    if (!s) return;
    E.seg = i;
    const url = `hsk/${s.src}/listening.mp3`;
    const go = () => { audio.currentTime = s.a + (local || 0); if (play) { const p = audio.play(); if (p && p.catch) p.catch(() => {}); } };
    if (!audio.src.endsWith(url)) { audio.src = url; audio.addEventListener("loadedmetadata", go, { once: true }); audio.load(); }
    else go();
  }
  function seekV(v, play) {
    v = Math.max(0, Math.min(E.total - 0.3, v));
    const i = segAt(v), s = E.segs[i];
    loadSeg(i, Math.min(s.b - s.a, v - s.off), play == null ? !audio.paused : play);
  }
  function playing() { return !audio.paused || E.gapTimer; }
  function pauseAll() {
    audio.pause(); clearTimeout(E && E.gapTimer);
    if (E) { E.gapTimer = null; if (E.countTimer) { clearInterval(E.countTimer); E.countTimer = null; E.count = 0; } }
  }

  // ---------- запуск ----------
  function start(id, opt, a) {
    api = a;
    pauseAll();
    const b = build(id);
    E = { id, ...b, strict: !!opt.strict, phase: "intro", picks: Array(40).fill(null), t0: 0, end: 0, follow: true, nowQ: 0, only: false,
      py: opt.py !== false && !opt.strict, seg: 0, gapTimer: null, fragEnd: null };
    loadSeg(0, 0, false);
  }
  // Практика: запись включает сам пользователь кнопкой ▶. Экзамен: обратный отсчёт 5 секунд, потом запись идёт сама.
  const COUNT = 5;
  function begin() {
    E.phase = "listen"; E.t0 = Date.now();
    loadSeg(0, 0, false);
    if (E.strict) {
      E.count = COUNT;
      E.countTimer = setInterval(() => {
        if (!E) return;
        E.count--;
        const c = $("[data-x-countdown]");
        if (E.count > 0) { if (c) c.querySelector("b").textContent = E.count; return; }
        clearInterval(E.countTimer); E.countTimer = null; E.count = 0;
        if (c) c.remove();
        const p = audio.play(); if (p && p.catch) p.catch(() => {});
      }, 1000);
    } else E.waiting = true;
    api.redraw(); api.toTop();
  }
  function toFill() { pauseAll(); E.phase = "fill"; E.end = Date.now() + FILL * 1000; api.redraw(); }
  function toRead() { pauseAll(); E.phase = "read"; E.end = Date.now() + E.read * 1000; api.redraw(); api.toTop(); }
  function finish(auto) {
    pauseAll();
    const sec = E.strict ? (E.t0 ? Math.round((Date.now() - E.t0) / 1000) : 0) : Math.round(elapsed());
    // как на экзамене: каждый раздел — 100 баллов, делённые поровну на его задания (HSK 1: 20 + 20 → по 5), итог — сумма, округление до целого
    let liOk = 0, reOk = 0, liN = 0, reN = 0, ok = 0;
    E.items.forEach((x, k) => { const r = E.picks[k] === x.q.ans; if (r) ok++; if (x.num <= LISTEN_N) { liN++; liOk += r; } else { reN++; reOk += r; } });
    const li = liN ? Math.round(liOk * 100 / liN) : 0, re = reN ? Math.round(reOk * 100 / reN) : 0;
    E.phase = "done"; E.auto = !!auto; E.score = { li, re, score: li + re, sec };
    api.saveTest({ t: Date.now(), score: li + re, li, re, sec, v: E.id }, ok);
    api.redraw(); api.toTop();
  }
  function stopAll() { pauseAll(); clearInterval(tick); tick = null; E = null; }

  // ---------- отрисовка ----------
  const title = () => E.id === "mix" ? "случайный вариант" : fmt3(E.id) ? "свой вариант по формату HSK 3.0" : `вариант ${E.id}`;
  function html() {
    if (!E) return "";
    if (E.phase === "intro") return introHTML();
    if (E.phase === "card") return cardHTML();
    if (E.phase === "done") return resultHTML();
    const sec = E.phase === "read" ? "re" : "li";
    const n = E.picks.filter(p => p != null).length;
    const bar = `<div class="x-bar" data-x-bar><div class="x-bar-row">` +
      `<button type="button" class="btn" data-x-exit>✕ Выйти</button>` +
      `<span class="x-phase">${E.strict ? (E.phase === "listen" ? "听力" : E.phase === "fill" ? "填写答题卡" : "阅读") : E.phase === "listen" ? "Аудирование" : E.phase === "fill" ? "Проверь ответы" : "Чтение"}</span>` +
      `<span class="x-clock${E.strict ? "" : " x-sw"}" data-x-clock>${clockText()}</span>` +
      `<span class="x-count" data-x-count>${n} / 40</span>` +
      (E.phase === "listen" || E.phase === "fill" ? `<button type="button" class="btn x-toread" data-x-to-read>К чтению →</button>` : "") +
      (E.strict ? `<span class="x-pyt x-pyoff" title="В режиме экзамена пиньинь не показывается">пиньинь</span>`
        : `<label class="x-pyt"><input type="checkbox" data-x-py${E.py ? " checked" : ""}> пиньинь</label>`) + `</div>` +
      (sec === "li" ? playerHTML() : "") +
      (E.phase === "listen" && E.count ? `<div class="x-countdown" data-x-countdown role="status">Запись начнётся через <b>${E.count}</b></div>` : "") +
      (E.phase === "listen" && E.waiting ? `<div class="x-countdown x-wait" data-x-wait>Нажми <button type="button" class="x-pbtn" data-x-play aria-label="Слушать">▶</button>, когда будешь готов — запись начнётся с начала.</div>` : "") +
      `</div>`;
    const body = E.P.filter(p => p.sec === sec).map(p => partHTML(p, false)).join("");
    let foot;
    if (E.phase === "listen") foot = `<div class="x-foot"><p class="muted small">${E.strict ? "Когда запись закончится, будет 3 минуты, чтобы проверить ответы, потом начнётся чтение." : "Время не ограничено: когда закончишь с аудированием, переходи к чтению сам."} Если всё уже отмечено, можно перейти к чтению сразу — кнопкой «К чтению» вверху или здесь.</p><button type="button" class="btn-go" data-x-to-read>Перейти к чтению</button></div>`;
    else if (E.phase === "fill") foot = `<div class="x-foot"><p class="muted small">Аудирование закончилось. ${E.strict ? "Проверь ответы — чтение начнётся само, когда время выйдет." : "Проверь ответы и переходи к чтению, когда будешь готов."}</p><button type="button" class="btn-go" data-x-to-read>Начать чтение сейчас</button></div>`;
    else foot = `<div class="x-foot"><button type="button" class="btn-go" data-x-finish>Закончить тест</button></div>`;
    return `<div class="tr-session x-exam${E.py ? "" : " x-nopy"}" data-mode="exam"><p class="tr-kicker">Пробный тест HSK 1 · ${title()}</p>${bar}${body}${foot}</div>`;
  }
  // тренировка (без режима экзамена): вместо обратного отсчёта — секундомер; идёт с первого нажатия ▶ и не останавливается до конца теста
  const elapsed = () => E.sw0 ? (Date.now() - E.sw0) / 1000 : 0;
  function clockText() {
    if (!E.strict) return `прошло ${mmss(elapsed())}`;
    if (E.phase === "listen") return `осталось ~${mmss(E.total - vtime() + FILL)}`;
    return `осталось ${mmss((E.end - Date.now()) / 1000)}`;
  }
  function playerHTML() {
    const strict = E.strict, on = playing();
    return `<div class="x-player${strict ? " strict" : ""}">` +
      `<button type="button" class="x-pbtn" data-x-play aria-label="${on ? "Пауза" : "Слушать"}"${strict && on ? " hidden" : ""}>${on ? "❚❚" : "▶"}</button>` +
      (strict ? "" : `<button type="button" class="x-pbtn x-skip" data-x-seek="-5" aria-label="Назад на 5 секунд">−5</button>`) +
      `<input type="range" class="x-range" data-x-range min="0" max="${Math.round(E.total * 10)}" step="1" value="${Math.round(vtime() * 10)}" aria-label="Перемотка записи"${strict ? " disabled" : ""}>` +
      (strict ? "" : `<button type="button" class="x-pbtn x-skip" data-x-seek="5" aria-label="Вперёд на 5 секунд">+5</button>`) +
      `<span class="x-time" data-x-time>${mmss(vtime())} / ${mmss(E.total)}</span>` +
      `<span class="x-now" data-x-now>${E.nowQ ? `звучит задание ${E.nowQ}` : ""}</span>` +
      `<label class="x-follow"><input type="checkbox" data-x-follow${E.follow ? " checked" : ""}> листать за записью</label>` +
      `</div>`;
  }
  // кнопки ответа: done — разбор (правильный зелёным, неверно выбранный красным)
  function choiceBtns(x, vals, done, content) {
    const k = x.num - 1, pick = E.picks[k], ans = x.q.ans;
    return vals.map((v, i) => {
      let cls = "x-ch";
      if (!done && pick === v) cls += " on";
      if (done && v === ans) cls += " right";
      if (done && pick === v && v !== ans) cls += " wrong";
      const inner = content ? content(v, i) : esc(label(v));
      return `<button type="button" class="${cls}${content ? " x-ch-rich" : ""}" data-x-pick="${x.num}" data-v="${v}" aria-pressed="${pick === v}"${done ? " disabled" : ""}>${inner}</button>`;
    }).join("");
  }
  // В режиме «как на экзамене» заголовки и инструкции частей — по-китайски, как в настоящем тесте
  const ZH_RULE = {
    l1: "听录音，判断对错。", l2: "听句子，选择对应的图片。", l3: "听对话，选择对应的图片。", l4: "听句子和问题，选择正确的答案。",
    r1: "看图片，判断对错。", r2: "看句子，选择对应的图片。", r3: "给问题选择对应的答句。", r4: "选词填空。",
    n1: "听短语，选择正确的图片。", n2: "听问题，选择正确的回答。", n3: "听对话，选择对应的图片。", n4: "听句子和问题，选择正确的答案。",
    n5: "看句子，选择对应的图片。", n6: "给问题选择对应的答句。", n7: "选词填空。", n8: "读句子，回答问题。"
  };
  const ZH_NUM = ["", "一", "二", "三", "四"];
  const zhMode = done => E.strict && !done;
  function partTitle(p, a, b, done) {
    if (!zhMode(done)) return `${p.t} <span class="muted">· задания ${a}–${b}</span>`;
    const k = E.P.filter(x => x.sec === p.sec).indexOf(p) + 1;
    return `<span lang="zh">${p.sec === "li" ? "一、听力" : "二、阅读"} · 第${ZH_NUM[k]}部分</span> <span class="muted" lang="zh">· 第${a}～${b}题</span>`;
  }
  function partHTML(p, done) {
    const P = E.parts[p.id], src = P.src, part = P.part;
    const list = done && E.only ? P.qs.filter(x => E.picks[x.num - 1] !== x.q.ans) : P.qs;
    if (!list.length) return "";
    const a = P.qs[0].num, b = P.qs[P.qs.length - 1].num;
    let h = `<section class="x-part" id="x-${p.id}"><h2 class="x-part-h">${partTitle(p, a, b, done)}</h2>`;
    if (!done) h += `<p class="x-part-d"${zhMode(done) ? ' lang="zh"' : ""}>${zhMode(done) ? ZH_RULE[p.id] : p.d}</p>` + exampleHTML(p, P);
    // общие варианты ответа
    const tk = done ? new Set() : taken(p.id), tc = i => tk.has(LET[i]) ? " x-taken" : "";
    if (p.lay === "l3" || p.lay === "r2") h += `<div class="x-grid6" data-x-opts="${p.id}">${part.opts.map((nm, i) => `<figure class="x-opt${part.exAns === LET[i] ? " x-used" : ""}${tc(i)}" data-l="${LET[i]}"><span class="x-let">${LET[i]}</span>${pic(src, nm, "Картинка " + LET[i])}</figure>`).join("")}</div>`;
    if (p.lay === "r3") h += `<div class="x-answers" data-x-opts="${p.id}">${part.opts.map((t, i) => `<div class="x-ansl${part.exAns === LET[i] ? " x-used" : ""}${tc(i)}" data-l="${LET[i]}"><span class="x-let">${LET[i]}</span><span class="x-zh">${zh(t, { links: done })}</span></div>`).join("")}</div>`;
    if (p.lay === "r4") h += `<div class="x-bank" data-x-opts="${p.id}">${part.opts.map((t, i) => `<span class="x-word${part.exAns === LET[i] ? " x-used" : ""}${tc(i)}" data-l="${LET[i]}"><span class="x-let">${LET[i]}</span><span class="x-zh">${zh(t, { links: done })}</span></span>`).join("")}</div>`;
    if (part.exAns && !done && !E.strict) h += `<p class="muted small x-exnote">${part.exAns} уже использован в примере.</p>`;
    h += list.map(x => qHTML(p, x, done)).join("");
    return h + `</section>`;
  }
  // буквы, уже выбранные в этой части — в списке вариантов зачёркиваются
  function taken(pid) {
    const set = new Set();
    if (!SHARED[layOf(pid)] || !E.parts[pid]) return set;
    E.parts[pid].qs.forEach(x => { const v = E.picks[x.num - 1]; if (v) set.add(v); });
    return set;
  }
  function updTaken(pid) {
    const box = $(`[data-x-opts="${pid}"]`);
    if (!box) return;
    const tk = taken(pid);
    box.querySelectorAll("[data-l]").forEach(el => el.classList.toggle("x-taken", tk.has(el.dataset.l)));
  }
  function exampleHTML(p, P) {
    const part = P.part, src = P.src, ex = part.ex;
    let b = "";
    if (p.lay === "l1" || p.lay === "r1") b = (ex || []).map(e => `<div class="x-exrow">${pic(src, e.img, "Пример")}${e.word ? `<span class="x-zh x-big">${zh(e.word)}</span>` : ""}<span class="x-exans">${label(e.ans)}</span></div>`).join("");
    else if (p.lay === "l2") b = (ex || []).map(e => `<div class="x-pics3">${e.imgs.map((nm, i) => `<figure class="x-opt${e.ans === LET[i] ? " x-right" : ""}"><span class="x-let">${LET[i]}</span>${pic(src, nm, "")}</figure>`).join("")}</div>`).join("");
    else if (p.lay === "l3") b = `<p class="muted small">Например, звучит диалог «你好！— 你好！很高兴认识你。» — ответ ${esc(part.exAns || "")}.</p>`;
    else if (p.lay === "r5") b = `<div class="x-zh">${lines(ex.text)}<div class="x-ask"><span class="x-star">★</span>${zh(ex.ask)}</div></div><div class="x-choices">${ex.opts.map((t, i) => `<span class="x-ch x-ch-rich${ex.ans === LET[i] ? " right" : ""}"><b>${LET[i]}</b> <span class="x-zh">${zh(t)}</span></span>`).join("")}</div>`;
    else if (p.lay === "l4" || p.lay === "q3") b = `<div class="x-zh">${p.lay === "q3" ? dialog(ex.text) : lines(ex.text)}</div><div class="x-choices">${ex.opts.map((t, i) => `<span class="x-ch x-ch-rich${ex.ans === LET[i] ? " right" : ""}"><b>${LET[i]}</b> <span class="x-zh">${zh(t)}</span></span>`).join("")}</div>`;
    else if (ex && ex.text) b = `<div class="x-zh">${lines(ex.text)}</div><p class="muted small">Ответ: ${esc(part.exAns || "")}</p>`;
    return b ? `<details class="x-example"><summary>${E.strict ? '<span lang="zh">例如</span>' : "Пример"}</summary><div class="x-exbox">${b}</div></details>` : "";
  }
  function qHTML(p, x, done) {
    const q = x.q, k = x.num - 1, pick = E.picks[k], ok = pick === q.ans;
    let body = "", btns = "";
    if (p.lay === "l1") { body = pic(x.src, q.img, "Задание " + x.num); btns = choiceBtns(x, ["1", "0"], done); }
    else if (p.lay === "r1") { body = `<div class="x-r1">${pic(x.src, q.img, "Задание " + x.num)}<span class="x-zh x-big">${zh(q.word, { links: done })}</span></div>`; btns = choiceBtns(x, ["1", "0"], done); }
    else if (p.lay === "l2") btns = choiceBtns(x, ["A", "B", "C"], done, (v, i) => `<span class="x-let">${v}</span>${pic(x.src, q.imgs[i], "Картинка " + v)}`);
    else if (p.lay === "l3") btns = choiceBtns(x, LET, done);
    else if (p.lay === "l4" || p.lay === "q3") btns = choiceBtns(x, ["A", "B", "C"], done, (v, i) => `<b>${v}</b> <span class="x-zh">${zh(q.opts[i], { links: done })}</span>`);
    else if (p.lay === "r5") {
      body = `<div class="x-zh x-sent">${lines(q.text, { links: done })}<div class="x-ask"><span class="x-star">★</span>${zh(q.ask, { links: done })}</div></div>`;
      btns = choiceBtns(x, ["A", "B", "C"], done, (v, i) => `<b>${v}</b> <span class="x-zh">${zh(q.opts[i], { links: done })}</span>`);
    }
    else if (p.lay === "r4") {
      const bank = E.parts[p.id].part.opts, v = pick && bank[LET.indexOf(pick)];
      body = `<div class="x-zh x-sent">${lines(q.text, { links: done, fill: v ? zh(v) : done ? zh(bank[LET.indexOf(q.ans)]) : "" })}</div>`;
      btns = choiceBtns(x, LET, done);
    }
    else { body = `<div class="x-zh x-sent">${lines(q.text, { links: done })}</div>`; btns = choiceBtns(x, LET, done); }
    const cls = `x-q x-q-${p.lay}${pick != null ? " answered" : ""}${done ? " x-rev " + (ok ? "ok" : "bad") : ""}`;
    let rev = "";
    if (done) {
      rev = `<div class="x-verdict">${ok ? `<span class="x-tag ok">верно</span>` : `<span class="x-tag bad">твой ответ: ${label(pick)}</span> <span class="x-tag ok">правильно: ${label(q.ans)}</span>`}` +
        (E.id === "mix" ? ` <span class="muted small">из варианта ${esc(x.src)}</span>` : "") + `</div>`;
      rev += whyHTML(p, x);
      if (x.num <= LISTEN_N && q.s) rev += `<div class="x-script"><span class="muted small">Что звучало${q.key ? " · главное подсвечено" : ""}:</span>${dialog(q.s, { links: true, mark: q.key })}` +
        (q.t ? `<button type="button" class="btn x-frag" data-x-frag="${x.num}">▶ Послушать задание ${x.num}</button>` : "") + `</div>`;
    }
    return `<div class="${cls}" data-x-q="${x.num}"><div class="x-qhead"><span class="x-qn">${x.num}.</span>${body}</div><div class="x-choices x-c-${p.lay}" role="group" aria-label="Ответ на задание ${x.num}">${btns}</div>${rev}</div>`;
  }
  // ---------- почему такой ответ ----------
  const plain = toks => (toks || []).map(t => typeof t === "string" ? t : Array.isArray(t) ? t[0] : "（　）").join("");
  const words = toks => (toks || []).filter(Array.isArray).map(t => t[0]);
  const gloss = toks => words(toks).map(h => api.gloss(h)).filter(Boolean).join(" ");
  const q_ = s => `«${esc(s)}»`;
  function whyHTML(p, x) {
    const q = x.q, a = q.ans, part = E.parts[p.id].part, L = LET.indexOf(a);
    const said = q.ru ? q_(q.ru.split(" / Вопрос: ")[0]) : "";
    let t = "";
    if (q.why) t = esc(q.why).replace(/[\u3400-\u9fff]+/g, m => `<span class="x-zhw" lang="zh">${m}</span>`);
    else if (p.lay === "l1") t = a === "1" ? `Звучит ${said} — это и нарисовано, поэтому ✓.` : `Звучит ${said}, а на картинке другое, поэтому ✗.`;
    else if (p.lay === "l2") t = `Звучит ${said} — это картинка ${a}.`;
    else if (p.lay === "l3") t = `Диалог: ${said} — к нему подходит картинка ${a}.`;
    else if (p.lay === "q3") {
      const opt = q.opts[L], g = gloss(opt);
      t = `Звучит вопрос ${said}. Подходит ответ ${a} — ${esc(plain(opt))}${g ? ` (${esc(g)})` : ""}.`;
    }
    else if (p.lay === "r5") {
      const [say, ask] = (q.ru || "").split(" / ★ "), opt = q.opts[L], g = gloss(opt);
      t = `${q_(say)} Вопрос: ${q_(ask || "")} Ответ ${a} — ${esc(plain(opt))}${g ? ` (${esc(g)})` : ""}.`;
    }
    else if (p.lay === "l4") {
      const [say, ask] = (q.ru || "").split(" / Вопрос: ");
      const opt = q.opts[L], g = gloss(opt);
      t = `${q_(say)} Вопрос: ${q_(ask || "")} Ответ ${a} — ${esc(plain(opt))}${g ? ` (${esc(g)})` : ""}.`;
    }
    else if (p.lay === "r1") {
      const g = gloss(q.word);
      t = `${esc(plain(q.word))}${g ? ` — ${esc(g)}` : ""}. ${a === "1" ? "Это и нарисовано, поэтому ✓." : "На картинке другое, поэтому ✗."}`;
    }
    else if (p.lay === "r2") t = `${q_((q.ru || "").replace(/[.]$/, ""))} — к этому подходит картинка ${a}.`;
    else if (p.lay === "r3") {
      const zhA = plain(part.opts[L]).replace(/[。！？.!?]+$/, ""), ruA = part.optsRu ? part.optsRu[L].replace(/[.!?]+$/, "") : "";
      t = `${q_(q.ru || "")} — ответ ${a}: ${esc(zhA)}${ruA ? ` («${esc(ruA)}»)` : ""}.`;
    }
    else if (p.lay === "r4") {
      const w = part.opts[L], g = gloss(w);
      t = `Пропущено ${a} — ${esc(plain(w))}${g ? ` (${esc(g)})` : ""}: ${q_((q.ru || "").replace(/[.]$/, ""))}.`;
    }
    return t ? `<p class="x-why"><b>Почему:</b> ${t}</p>` : "";
  }

  function introHTML() {
    const mix = E.id === "mix";
    return `<div class="tr-session x-exam"><p class="tr-kicker">Пробный тест HSK 1 · ${title()}</p>` +
      `<div class="fcard x-intro"><h2 class="tr-h">Как устроен тест</h2>` +
      `<ol class="x-steps"><li><b>Аудирование</b> — 20 заданий, запись идёт ${Math.round(E.total / 60)} минут, каждое задание звучит два раза.</li>` +
      `<li><b>3 минуты</b> — проверить ответы на аудирование.</li><li><b>Чтение</b> — 20 заданий, ${E.read / 60} минут.</li></ol>` +
      (fmt3(E.id) ? `<p class="x-own">Это <b>свой вариант</b>, а не официальный: задания составлены для Zidden по структуре нового HSK 1 (стандарт HSK 3.0), только на словах HSK 1. Задания озвучены моделью синтеза речи, а не человеком (вступление и номера заданий — из официальной записи HSK), а картинки к заданиям сгенерированы нейросетью — это не настоящие фотографии. Модель говорит чуть быстрее, чем диктор на настоящем экзамене, и кому-то речь может показаться слегка быстрой — замедлить её без потери качества звука, к сожалению, нельзя. Если не успеваешь разобрать, в обычном режиме запись можно ставить на паузу и перематывать.</p>` : "") +
      (LOWQ.has(E.id) ? `<p class="x-lowq">У этого варианта запись глуховатая — так её записали изначально, лучшей версии нет. Слова разобрать можно, но слушать чуть труднее, чем в других вариантах.</p>` : "") +
      (mix ? `<p>Задания собраны из разных вариантов и перемешиваются заново каждый раз. Части с общими картинками или ответами берутся из одного варианта целиком.</p>` : "") +
      `<p>За каждый верный ответ — 5 баллов: до 100 за аудирование и до 100 за чтение. Зачёт — от <b>120 из 200</b>. Ответы проверяются в конце, там же разбор каждого задания с расшифровкой записи.</p>` +
      `<p class="muted small">${E.strict ? "Режим как на экзамене: после 5-секундного отсчёта запись пойдёт сама, остановить или перемотать её нельзя." : "Запись включаешь сам кнопкой ▶, когда будешь готов; её можно ставить на паузу и перематывать ползунком. Это тренировка, поэтому время не ограничено: вместо обратного отсчёта вверху идёт секундомер — он запускается кнопкой ▶ и идёт до конца теста, чтобы в конце было видно, сколько всё заняло. Чтобы было как на экзамене, включи «без паузы и перемотки» перед началом."} ${E.strict ? "Пиньиня над иероглифами нет — как на экзамене по своим силам; в разборе после теста его можно включить." : "Пиньинь над иероглифами можно скрыть галочкой в верхней строке."}</p>` +
      `<p class="muted small">Надень наушники или включи звук.</p></div>` +
      `<div class="btn-row tr-end"><button type="button" class="btn-go" ${E.strict && window.ZKIM ? "data-x-card" : "data-x-begin"} data-focus>${E.strict ? (window.ZKIM ? "Заполнить бланк ответов" : "Начать аудирование") : "К заданиям"}</button><button type="button" class="btn" data-x-exit>Назад</button></div></div>`;
  }
  // Бланк ответов (答题卡): как на экзамене, перед аудированием заполняются сведения о себе
  function cardHTML() {
    return `<div class="tr-session x-exam"><p class="tr-kicker">Пробный тест HSK 1 · ${title()}</p>` +
      `<div class="fcard x-card"><h2 class="tr-h"><span lang="zh">答题卡</span> · бланк ответов</h2>` +
      `<p>На настоящем экзамене перед началом заполняют верх бланка. Напиши от руки мышью, пером планшета или пальцем своё имя <b>латиницей</b> в поле 姓名 и <b>по-китайски</b> в поле 中文姓名, отметь <b>пол</b> (男 — мужской, 女 — женский) и <b>возраст</b> — две цифры, нажатием на кружки. Коды места проведения, гражданства и номер кандидата уже заполнены.</p>` +
      window.ZKIM.html() + `</div>` +
      `<div class="btn-row tr-end"><button type="button" class="btn-go" data-x-begin data-focus>Начать аудирование</button><button type="button" class="btn" data-x-exit>Назад</button></div></div>`;
  }
  function resultHTML() {
    if (window.ZKIM) window.ZKIM.reset();
    const { li, re, score, sec } = E.score, pass = score >= 120;
    const wrongN = E.items.filter((x, k) => E.picks[k] !== x.q.ans).length;
    let h = `<div class="tr-session tr-result x-exam${E.py ? "" : " x-nopy"}"><p class="tr-kicker">Пробный тест HSK 1 · ${title()}</p>` +
      `<h2 class="tr-h">Результат: ${score} из 200 — ${pass ? "зачёт" : "пока не зачёт"}</h2>` +
      (E.auto ? `<p class="tr-hint">Время на чтение вышло — тест закончился сам.</p>` : "") +
      `<div class="tr-summary"><div class="tr-stat"><span class="v">${li}</span><span class="t">аудирование из 100</span></div>` +
      `<div class="tr-stat"><span class="v">${re}</span><span class="t">чтение из 100</span></div>` +
      `<div class="tr-stat"><span class="v">${E.strict ? Math.max(1, Math.round(sec / 60)) + " мин" : mmss(sec)}</span><span class="t">${E.strict ? "заняло" : "заняло (от запуска записи)"}</span></div></div>` +
      `<p class="muted small">Считается как на HSK 1: каждый раздел оценивается из 100, итог — их сумма. Минимума по отдельному разделу нет: важно набрать от 120 в сумме.</p>` +
      (E.strict && window.ZKIM && window.ZSHEET ? `<h3 class="tr-h3">Твой бланк ответов</h3><p class="muted small">Так выглядел бы твой бланк на настоящем экзамене: сведения о себе, которые ты заполнил перед тестом, и все отмеченные ответы. Внизу проверяющий выставил баллы.</p>` +
        window.ZKIM.sheetHTML({ f: fmt3(E.id) ? 3 : 2, li, re, picks: Object.fromEntries(E.items.map((x, k) => [x.num, E.picks[k]]).filter(p => p[1] != null)) }) : "") +
      `<div class="x-review-bar"><h3 class="tr-h3">Разбор</h3><div class="seg-btns"><button type="button" class="btn${E.only ? "" : " on"}" data-x-only="0" aria-pressed="${!E.only}">Все задания</button>` +
      `<button type="button" class="btn${E.only ? " on" : ""}" data-x-only="1" aria-pressed="${E.only}">Только ошибки · ${wrongN}</button></div>` +
      `<label class="x-pyt"><input type="checkbox" data-x-py${E.py ? " checked" : ""}> пиньинь</label></div>` +
      `<p class="muted small">Слова в заданиях — ссылки на словарь.</p>`;
    h += E.P.map(p => partHTML(p, true)).join("");
    if (E.only && !wrongN) h += `<p class="verdict ok">Ни одной ошибки!</p>`;
    return h + `<div class="btn-row tr-end"><button type="button" class="btn-go" data-x-again>${E.id === "mix" ? "Новый случайный вариант" : "Пройти этот вариант ещё раз"}</button><button type="button" class="btn" data-x-exit data-focus>К тренажёру</button></div></div>`;
  }

  // ---------- живые обновления без перерисовки ----------
  function $(sel) { return root ? root.querySelector(sel) : null; }
  function updLive() {
    if (!E) return;
    if (!root || !root.isConnected) { if (playing()) pauseAll(); return; }
    const c = $("[data-x-clock]"); if (c) c.textContent = clockText();
    if (E.strict && (E.phase === "fill" || E.phase === "read") && Date.now() >= E.end) { if (E.phase === "fill") toRead(); else finish(true); }
  }
  function curQ() {
    const v = vtime();
    if (E.id === "mix") { const s = E.segs[E.seg]; return s && v >= s.off ? s.num : 0; }
    const t = testById(E.id);
    let q = 0;
    for (const x of E.items) if (x.num <= 20 && x.q.t && v >= x.q.t[0] && v < x.q.t[1]) q = x.num;
    return t ? q : 0;
  }
  function updPlayer() {
    if (!E || !root) return;
    const r = $("[data-x-range]");
    if (r && !r.matches(":active")) r.value = Math.round(vtime() * 10);
    const tm = $("[data-x-time]"); if (tm) tm.textContent = `${mmss(vtime())} / ${mmss(E.total)}`;
    const pb = $(".x-player [data-x-play]");
    if (pb) { const on = playing(); if (E.strict) pb.hidden = on; pb.textContent = on ? "❚❚" : "▶"; pb.setAttribute("aria-label", on ? "Пауза" : "Слушать"); }
    if (E.phase !== "listen" && E.phase !== "fill") return;
    const q = curQ();
    if (q !== E.nowQ) {
      E.nowQ = q;
      const nw = $("[data-x-now]"); if (nw) nw.textContent = q ? `звучит задание ${q}` : "";
      root.querySelectorAll(".x-q.now").forEach(el => el.classList.remove("now"));
      const el = q && $(`[data-x-q="${q}"]`);
      if (el) {
        el.classList.add("now");
        if (E.follow && playing()) {
          const bar = $("[data-x-bar]"), off = (bar ? bar.getBoundingClientRect().bottom : 0) + 8, rc = el.getBoundingClientRect();
          if (rc.top < off || rc.bottom > innerHeight) window.scrollTo({ top: scrollY + rc.top - off, behavior: "smooth" });
        }
      }
    }
  }
  function onTime() {
    if (!E) return;
    if (E.fragEnd != null && audio.currentTime >= E.fragEnd) { audio.pause(); E.fragEnd = null; return; }
    const s = E.segs[E.seg];
    if (E.phase !== "done" && s && audio.currentTime >= s.b - 0.05 && !audio.paused) {
      // конец отрезка: следующий отрезок (в случайном варианте — после короткой паузы) или конец записи
      if (E.seg + 1 < E.segs.length) {
        audio.pause();
        const nx = E.seg + 1;
        E.gapTimer = setTimeout(() => { E.gapTimer = null; loadSeg(nx, 0, true); }, GAP * 1000);
      } else if (E.phase === "listen") toFill();
    }
    updPlayer();
  }
  audio.addEventListener("timeupdate", onTime);
  audio.addEventListener("play", () => {
    if (E && E.waiting) { E.waiting = false; const w = $("[data-x-wait]"); if (w) w.remove(); }
    // запись включили раньше конца отсчёта — отсчёт больше не нужен
    if (E && E.countTimer) { clearInterval(E.countTimer); E.countTimer = null; E.count = 0; const c = $("[data-x-countdown]"); if (c) c.remove(); }
    updPlayer();
  });
  audio.addEventListener("pause", updPlayer);
  audio.addEventListener("ended", () => { if (E && E.phase === "listen" && E.seg + 1 >= E.segs.length) toFill(); });

  function mount(el) {
    root = el;
    if (!tick) tick = setInterval(updLive, 500);
    const bar = $("[data-x-bar]");
    if (bar && api.topOffset) bar.style.top = api.topOffset() + "px";
    E && (E.nowQ = -1);
    updPlayer();
  }

  // ---------- события ----------
  document.addEventListener("click", e => {
    if (!E || !root || !root.contains(e.target)) return;
    const t = e.target.closest("[data-x-pick],[data-x-play],[data-x-seek],[data-x-begin],[data-x-card],[data-x-exit],[data-x-to-read],[data-x-finish],[data-x-again],[data-x-only],[data-x-frag]");
    if (!t || t.disabled) return;
    const d = t.dataset;
    if (d.xPick) {
      const q = +d.xPick, v = d.v;
      E.picks[q - 1] = E.picks[q - 1] === v ? null : v;   // второе нажатие снимает ответ
      const box = t.closest(".x-q");
      box.querySelectorAll(".x-ch").forEach(b => { const on = b.dataset.v === E.picks[q - 1]; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
      box.classList.toggle("answered", E.picks[q - 1] != null);
      // пропуск в предложении: показать выбранное слово
      if (box.classList.contains("x-q-r4")) {
        const gin = box.querySelector(".x-gap-in"), w = E.picks[q - 1] && E.parts[E.items[q - 1].p].part.opts[LET.indexOf(E.picks[q - 1])];
        if (gin) { gin.innerHTML = w ? zh(w) : "&nbsp;"; gin.parentNode.classList.toggle("filled", !!w); }
      }
      const c = $("[data-x-count]"); if (c) c.textContent = `${E.picks.filter(p => p != null).length} / 40`;
      const pid = E.items[q - 1].p; if (SHARED[layOf(pid)]) updTaken(pid);
    }
    else if ("xPlay" in d) {
      if (playing()) { if (!E.strict) pauseAll(); }
      else if (E.gapTimer == null) { if (!E.strict && !E.sw0) E.sw0 = Date.now(); const p = audio.play(); if (p && p.catch) p.catch(() => {}); }
      updPlayer();
    }
    else if (d.xSeek) { clearTimeout(E.gapTimer); E.gapTimer = null; seekV(vtime() + +d.xSeek); }
    else if ("xBegin" in d) { window.ZKIM && window.ZKIM.reset(); begin(); }
    else if ("xCard" in d) { E.phase = "card"; api.redraw(); api.toTop(); requestAnimationFrame(() => window.ZKIM && window.ZKIM.mount(root)); }
    else if ("xExit" in d) {
      const go = () => { window.ZKIM && window.ZKIM.reset(); stopAll(); api.stop(); };
      if (E.phase === "listen" || E.phase === "fill" || E.phase === "read") zAsk({ text: "Выйти из теста? Ответы не сохранятся.", ok: "Выйти", cancel: "Остаться" }).then(y => y && go());
      else go();
    }
    else if ("xToRead" in d) {
      if (E.phase === "listen" && vtime() < E.total - 5) zAsk({ text: "Запись ещё идёт. Перейти к чтению? Вернуться к аудированию будет нельзя.", ok: "К чтению", cancel: "Дослушать" }).then(y => y && E && toRead());
      else toRead();
    }
    else if ("xFinish" in d) {
      const miss = E.picks.slice(20).filter(p => p == null).length;
      if (miss) zAsk({ text: `В чтении без ответа ${miss} ${api.plural(miss, "задание", "задания", "заданий")}. Закончить тест?`, ok: "Закончить", cancel: "Вернуться" }).then(y => y && E && finish(false));
      else finish(false);
    }
    else if ("xAgain" in d) { start(E.id, { strict: E.strict, py: E.py }, api); api.redraw(); api.toTop(); }
    else if (d.xOnly) { E.only = d.xOnly === "1"; api.redraw(); }
    else if (d.xFrag) {
      const x = E.items[+d.xFrag - 1];
      pauseAll();
      const url = `hsk/${x.src}/listening.mp3`;
      const go = () => { audio.currentTime = x.q.t[0]; E.fragEnd = x.q.t[1]; const p = audio.play(); if (p && p.catch) p.catch(() => {}); };
      if (!audio.src.endsWith(url)) { audio.src = url; audio.addEventListener("loadedmetadata", go, { once: true }); audio.load(); } else go();
    }
  });
  document.addEventListener("input", e => {
    if (!E || !e.target.matches || !e.target.matches("[data-x-range]")) return;
    clearTimeout(E.gapTimer); E.gapTimer = null;
    seekV(+e.target.value / 10);
  });
  document.addEventListener("change", e => {
    if (!E || !e.target.matches) return;
    if (e.target.matches("[data-x-follow]")) E.follow = e.target.checked;
    if (e.target.matches("[data-x-py]")) {
      E.py = e.target.checked; if (!E.strict) api.setPy(E.py);
      const s = e.target.closest(".x-exam"); if (s) s.classList.toggle("x-nopy", !E.py);
    }
  });
  document.addEventListener("keydown", e => {
    if (!E || !root || !root.isConnected || E.phase !== "listen" && E.phase !== "fill" || E.strict) return;
    if (e.key !== " " || /input|textarea|select|button/i.test((document.activeElement || {}).tagName || "")) return;
    e.preventDefault();
    if (playing()) pauseAll(); else audio.play().catch(() => {});
  });

  window.ZEXAM = { start, html, mount, active: () => !!E, stop: stopAll, tests, lowq: id => LOWQ.has(id), unmount: () => { root = null; } };
})();
