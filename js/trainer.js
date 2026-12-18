/* Zidden (字典) — тренажёр: карточки с интервальными повторениями, тесты, прописи, пробный тест HSK 1.
   Прогресс хранится в браузере (localStorage, ключ zidian.srs); его можно сохранить в файл и перенести. */
(function () {
  "use strict";
  let Z = null;            // API словаря из app.js (window.ZIDIAN)
  let db = null;           // прогресс
  let root = null;         // <main>, куда рисуется тренажёр
  const DAY = 864e5;

  window.ZTRAIN = { init, view, mount, unmount: () => { root = null; if (window.ZEXAM && window.ZEXAM.unmount) window.ZEXAM.unmount(); }, dueCount, entryHTML, ruleCount: id => ruleTones(id).length || ruleSentences(id).length, ruleIsTone: id => ruleTones(id).length > 0, cyCount: () => CYL().length, startCy: () => startCy(), startRule: id => ruleTones(id).length ? startRuleTone(id) : startRuleBuild(id) };

  // ================= навыки и упражнения =================
  // Как «оценки» (scorefiles) в Pleco: у каждого навыка своё расписание повторений.
  const SKILLS = {
    rec: { t: "Узнавание", d: "видишь иероглифы — вспоминаешь чтение и перевод" },
    prod: { t: "Перевод → слово", d: "видишь перевод — вспоминаешь иероглифы" },
    aud: { t: "На слух", d: "слышишь слово — узнаёшь его" },
    ton: { t: "Пиньинь и тоны", d: "вспоминаешь чтение с тонами" },
    pyr: { t: "Пиньинь → слово", d: "видишь пиньинь — узнаёшь слово и перевод" },
    wri: { t: "Написание", d: "пишешь иероглифы по памяти" }
  };
  const EX = [
    { id: "flash-rec", mode: "flash", skill: "rec", t: "Карточки: слово → перевод", d: "Видишь иероглифы, вспоминаешь, переворачиваешь и честно оцениваешь себя.", rad: true },
    { id: "flash-prod", mode: "flash", skill: "prod", t: "Карточки: перевод → слово", d: "Видишь перевод — вспоминаешь, как это по-китайски." },
    { id: "flash-pyr", mode: "flash", skill: "pyr", t: "Карточки: пиньинь → перевод", d: "Видишь только пиньинь — вспоминаешь, что за слово. Помогает быстро узнавать слова по записи, как в заданиях HSK." },
    { id: "choice-pyr", mode: "choice", skill: "pyr", t: "Пиньинь: выбери перевод", d: "Видишь пиньинь — выбираешь перевод из четырёх." },
    { id: "choice-rec", mode: "choice", skill: "rec", t: "Выбери перевод", d: "Четыре варианта перевода, один верный.", rad: true },
    { id: "choice-prod", mode: "choice", skill: "prod", t: "Выбери иероглифы", d: "По переводу найди слово среди похожих по длине." },
    { id: "choice-aud", mode: "choice", skill: "aud", t: "На слух", d: "Слушаешь запись и выбираешь, какое это слово." },
    { id: "tones", mode: "tones", skill: "ton", t: "Тоны", d: "Расставь тон каждому слогу, потом послушай." },
    { id: "type", mode: "type", skill: "ton", t: "Пиньинь с клавиатуры", d: "Напиши, как читается слово, вместе с тонами: знаками (nǐhǎo) или цифрой после каждого слога (ni3hao3)." },
    { id: "write", mode: "write", skill: "wri", t: "Прописи", d: "Пишешь иероглифы мышью, пером планшета или пальцем — каждая черта проверяется. По памяти или по контуру — выбирается в настройках ниже.", rad: true },
    { id: "build", mode: "build", t: "Собери фразу", d: "Составь китайское предложение из слов по переводу." },
    { id: "rbuild", mode: "rbuild", t: "Правила: собери фразу", d: "Примеры из раздела «Правила»: составь предложение по переводу. Набор не нужен." },
    { id: "cy", mode: "cy", t: "Чэнъюи", d: "Устойчивые выражения из четырёх иероглифов: угадай значение, вставь пропущенный иероглиф, узнай по переводу." },
    { id: "hsk", mode: "hsk", t: "Пробный тест HSK 1", d: "Настоящие варианты экзамена: 40 заданий с картинками и записью, таймер, 200 баллов, зачёт от 120." }
  ];
  const GRADES = [
    { g: 1, t: "Снова", d: "не вспомнил" },
    { g: 2, t: "Трудно", d: "вспомнил с трудом" },
    { g: 3, t: "Хорошо", d: "вспомнил" },
    { g: 4, t: "Легко", d: "сразу и уверенно" }
  ];
  const LEVELS = ["новое", "учу", "знакомо", "знаю", "выучено"];
  // шкала «новое → выучено»: в тёмной теме от тёмного к светлому
  const LC_LIGHT = ["#d9dee9", "#a3b3e3", "#6d86d4", "#3a56bd", "#1c2d7c"], LC_DARK = ["#343b52", "#3f5296", "#5f78d6", "#93abff", "#d4ddff"];
  const LEVEL_COLORS = new Proxy([], { get: (t, k) => (document.documentElement.dataset.theme === "dark" ? LC_DARK : LC_LIGHT)[k] });

  // Текст с примерами пиньиня (nǐhǎo, ni3hao3): экранировать и набрать примеры шрифтом пиньиня —
  // в шрифте интерфейса тройка с плоским верхом похожа на русскую «З».
  const pyText = s => esc(s).replace(/\(([a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü0-9 ,=]+)\)/g, (m, x) => `(<span class="py">${x}</span>)`);

  // ================= хранилище =================
  function fresh() { return { v: 1, cards: {}, log: {}, sets: [], tests: [], opt: {} }; }
  function load() {
    db = Z.store.get("srs", null);
    if (!db || typeof db !== "object" || db.v !== 1) db = fresh();
    ["cards", "log", "opt"].forEach(k => { if (!db[k] || typeof db[k] !== "object") db[k] = {}; });
    ["sets", "tests"].forEach(k => { if (!Array.isArray(db[k])) db[k] = []; });
  }
  function save() { Z.store.set("srs", db); if (YD.token()) YD.later(); }
  const OPT_DEF = { deck: "hsk1", ex: "flash-rec", size: 20, order: "srs", newPerDay: 10, autoplay: true, outline: "off", tab: "train", hskVar: "", hskStrict: "false", hskPy: "true" };
  const opt = k => (k in db.opt ? db.opt[k] : OPT_DEF[k]);
  function setOpt(k, v) { db.opt[k] = v; save(); }

  function dayKey(t) {
    const d = new Date(t || Date.now());
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  function logDay() { const k = dayKey(); return db.log[k] || (db.log[k] = { n: 0, ok: 0, nw: 0, sec: 0 }); }

  // ================= интервальные повторения =================
  // Упрощённый SM-2 (как в Anki). «Снова» — карточка вернётся через 10 минут, в этой же тренировке.
  // Новая (или забытая) карточка: Трудно — через час, Хорошо — завтра, Легко — через 3 дня.
  // Дальше интервал растёт от прошлого: Трудно ×1,2, Хорошо ×лёгкость (≈2,5), Легко ×лёгкость×1,3 —
  // и всегда Трудно < Хорошо < Легко хотя бы на день.
  const MIN10 = 10 / 1440, HOUR = 1 / 24;
  function st(id, sk) { const c = db.cards[id]; return c && c[sk] ? c[sk] : null; }
  function nextIv(s, g) {
    if (g === 1) return MIN10;
    const reps = s ? s.reps : 0, iv = s ? s.iv : 0, ef = s ? s.ef : 2.5;
    if (reps === 0) return { 2: HOUR, 3: 1, 4: 3 }[g];
    const hard = Math.max(1, iv * 1.2);
    if (g === 2) return hard;
    const good = Math.max(hard + 1, iv * ef);
    if (g === 3) return good;
    return Math.max(good + 1, iv * ef * 1.3);
  }
  function grade(id, sk, g) {
    const now = Date.now();
    const c = db.cards[id] || (db.cards[id] = {});
    const old = c[sk];
    const s = old || { iv: 0, ef: 2.5, reps: 0, lapses: 0, due: now, last: 0, h: [] };
    const L = logDay();
    if (!old) L.nw++;
    L.n++; if (g > 1) L.ok++;
    if (g === 1) {
      if (s.reps > 0) s.lapses++;
      s.reps = 0; s.ef = Math.max(1.3, s.ef - 0.2); s.iv = 0; s.due = now + MIN10 * DAY;
    } else {
      let iv = nextIv(old, g);
      if (iv > 2) iv *= 0.95 + Math.random() * 0.1;
      if (g === 2) s.ef = Math.max(1.3, s.ef - 0.15);
      if (g === 4) s.ef = Math.min(3.2, s.ef + 0.15);
      s.iv = iv; s.reps++; s.due = now + iv * DAY;
    }
    s.last = now;
    s.h = (s.h || []).concat([[now, g]]).slice(-30);
    c[sk] = s;
    save();
  }
  function level(s) {
    if (!s || !s.last) return 0;
    if (s.reps === 0 || s.iv < 1) return 1;
    if (s.iv < 7) return 2;
    if (s.iv < 21) return 3;
    return 4;
  }
  // Насколько вероятно вспомнить сейчас: 90% в день повторения, дальше падает
  function retention(s, now) {
    if (!s || !s.last) return 0;
    const S = Math.max(s.iv, 10 / 1440);
    return Math.pow(0.9, ((now || Date.now()) - s.last) / DAY / S);
  }
  function fmtIv(days) {
    if (days <= 0) return "10 мин";
    if (days < 1 / 24) return Math.max(1, Math.round(days * 1440)) + " мин";
    if (days < 0.96) return Math.round(days * 24) + " ч";
    // до трёх месяцев — в днях, чтобы соседние кнопки не показывали одно и то же
    if (days < 90) { const d = Math.round(days); return `${d} ${Z.plural(d, "день", "дня", "дней")}`; }
    if (days < 365) { const m = Math.round(days / 30); return `${m} мес`; }
    return (days / 365).toFixed(1).replace(".0", "").replace(".", ",") + " г";
  }
  function fmtDue(s) {
    if (!s) return "";
    const d = (s.due - Date.now()) / DAY;
    if (d <= 0) return "пора повторить";
    return "повтор через " + fmtIv(d);
  }

  // ================= карточки и наборы =================
  let ITEMS = null, ITEM = null;      // все карточки слов; id → карточка
  function buildItems() {
    const map = new Map();
    Z.WORDS.forEach(w => {
      const id = "w:" + w.h + "|" + w.p;
      if (!map.has(id)) map.set(id, { id, kind: "w", h: w.h, p: w.p, syl: w.syl, py: Z.pyOf(w), rs: [], ws: [], lvl: w.lvl, my: false, cats: new Set() });
      const it = map.get(id);
      if (!it.rs.includes(w.r)) it.rs.push(w.r);
      it.ws.push(w);
      if (w.my) it.my = true;
      if (w.lvl && (!it.lvl || w.lvl < it.lvl)) it.lvl = w.lvl;
      w.cats.forEach(c => it.cats.add(c));
    });
    ITEMS = [...map.values()];
    ITEMS.forEach(it => { it.r = it.rs.join("; "); it.q = hideZh(it.r); it.ex = it.ws.flatMap(w => w.ex || []); });
    Z.RADS.forEach(r => {
      if (!r.ch.length && !r.top) return;
      ITEMS.push({ id: "k:" + r.n, kind: "k", h: r.r, p: r.p, syl: [r.p], py: r.p, r: r.m + (r.nm ? ` (${r.nm})` : ""), q: r.m, rad: r, ex: [], cats: new Set() });
    });
    ITEM = new Map(ITEMS.map(it => [it.id, it]));
  }
  // Подсказки из словаря вроде «кто? (谁的 — чей?)» или «здесь (= 这儿)» выдают ответ в тренажёре:
  // в вопросах и вариантах убираем скобки с иероглифами. Полный перевод виден после ответа.
  function hideZh(t) {
    const out = t.replace(/\s*\([^()]*[\u3400-\u9fff][^()]*\)/g, "").replace(/\s+([;,])/g, "$1").trim();
    return out && !/[\u3400-\u9fff]/.test(out) ? out : t.replace(/[\u3400-\u9fff…]+/g, "…");
  }
  const words = () => ITEMS.filter(it => it.kind === "w");
  function decks() {
    const list = [
      { id: "hsk1", t: "HSK 1", items: words().filter(it => it.lvl === 1) },
      { id: "my", t: "Из тетради", items: words().filter(it => it.my) },
      { id: "hsk2", t: "HSK 2", items: words().filter(it => it.lvl === 2) },
      { id: "all", t: "Все слова", items: words() },
      { id: "rad", t: "Ключи: главные", items: ITEMS.filter(it => it.kind === "k" && it.rad.top), rad: true },
      { id: "radall", t: "Ключи: все из словаря", items: ITEMS.filter(it => it.kind === "k" && it.rad.ch.length), rad: true }
    ];
    db.sets.forEach(s => list.push({ id: "set:" + s.id, t: s.name, own: s, items: s.ids.map(id => ITEM.get(id)).filter(Boolean) }));
    Z.CATS.forEach(pos => pos.subs.forEach(sub => {
      const items = words().filter(it => it.cats.has(sub.id));
      if (items.length >= 4) list.push({ id: "cat:" + sub.id, t: pos.subs.length > 1 ? `${pos.title}: ${sub.title.toLowerCase()}` : pos.title, items, cat: true });
    }));
    return list.filter(d => d.items.length || d.own);
  }
  function deckById(id) { return decks().find(d => d.id === id) || decks()[0]; }
  function exById(id) { return EX.find(e => e.id === id) || EX[0]; }
  function exFits(e, d) { return d.rad ? !!e.rad : true; }
  function applies(it, sk) {
    if (sk === "aud") return it.kind === "w" && Z.hasAudio(it.h, it.p);
    if (sk === "ton" || sk === "prod") return it.kind === "w";
    if (sk === "wri") return [...it.h].every(Z.isHan);
    return true;
  }
  function deckStats(d, sk) {
    const now = Date.now(), lv = [0, 0, 0, 0, 0];
    let due = 0;
    const items = d.items.filter(it => applies(it, sk));
    items.forEach(it => { const s = st(it.id, sk); lv[level(s)]++; if (s && s.due <= now) due++; });
    return { lv, due, total: items.length };
  }
  function newToday() { return (db.log[dayKey()] || {}).nw || 0; }
  function dueCount() {
    if (!db) return "";
    const now = Date.now(); let n = 0;
    Object.values(db.cards).forEach(c => Object.values(c).forEach(s => { if (s.due <= now) n++; }));
    return n || "";
  }
  function streak() {
    let n = 0, t = Date.now();
    if (!(db.log[dayKey(t)] || {}).n) t -= DAY;
    while ((db.log[dayKey(t)] || {}).n) { n++; t -= DAY; }
    return n;
  }

  // ================= утилиты =================
  const esc = s => Z.esc(s);
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pick = (a, n) => shuffle(a).slice(0, n);
  const hzLen = h => [...h].length;
  function sayBtn(it, cls) {
    return `<button type="button" class="say-mini ${cls || ""}" data-say="${esc(it.h)}" data-py="${esc(it.p)}" aria-label="Послушать: ${esc(it.h)}" title="Послушать">${Z.ICON_SOUND}</button>`;
  }
  function play(it, btn) { if (it.kind === "w" || Z.hasAudio(it.h, it.p)) Z.say(it.h, it.p, btn); }
  const plainSyl = s => Z.sylInfo(s).base.replace(/v/g, "ü");

  // ================= отрисовка =================
  let S = null;    // идущая тренировка

  function init(api) { Z = api; load(); buildItems(); YD.start(); }
  function view() { return S ? sessionHTML() : homeHTML(); }
  function mount(el) {
    root = el;
    if (S && S.after) { const f = S.after; S.after = null; f(); }
    if (S && S.exam) window.ZEXAM.mount(root);
    if (S && !S.hsk && !S.build && !S.done && S.mode === "write") runWrite();
  }
  function redraw() {
    if (!root || !root.isConnected) return;
    root.innerHTML = view();
    mount(root);
    const fb = root.querySelector("[data-focus]");
    if (fb) fb.focus({ preventScroll: true });
    fitActions();
  }
  // повёрнутый телефон: экран низкий — докрутить так, чтобы кнопки ответа были видны
  function fitActions() {
    if (!S || !root || !LANDSCAPE.matches) return;
    const act = root.querySelector(".grades, .opts, .tone-grid, .type-form, .tr-next, [data-tr-flip], [data-tr-next]");
    if (act && act.getBoundingClientRect().bottom > innerHeight) act.scrollIntoView({ block: "end" });
  }
  const LANDSCAPE = matchMedia("(max-height: 520px) and (orientation: landscape) and (pointer: coarse)");
  // начало и конец занятия: верх тренажёра должен быть на экране
  function toTop() {
    if (!root) return;
    const off = Z.topOffset ? Z.topOffset() : 0, y = root.getBoundingClientRect().top - off;
    if (y < 0) window.scrollTo({ top: window.scrollY + y - 12 });
    fitActions();
  }

  // ---------- главная ----------
  function homeHTML() {
    const tab = opt("tab");
    const tabs = [["train", "Тренировка"], ["stats", "Прогресс"], ["sets", "Мои наборы"]];
    // напоминание о копии: прогресс уже заметный, а копию давно не сохраняли
    const n = Object.keys(db.cards).length, lb = db.opt.lastBackup;
    const remind = n >= 20 && tab !== "stats" && (!lb || Date.now() - lb > 14 * DAY)
      ? `<p class="tr-hint bk-remind">${lb ? `Копию прогресса не сохраняли ${agoText(lb).replace(" назад", "")}.` : "Копию прогресса ещё не сохраняли."} Чтобы не потерять его и заниматься на других устройствах, загляни в <button type="button" class="lk-btn" data-tr-tab="stats" data-tr-bk>Прогресс → Перенести прогресс</button>.</p>` : "";
    let html = `<h1 class="page-title">Тренажёр</h1>` + summaryHTML() + remind +
      `<div class="seg tr-tabs" role="tablist" aria-label="Разделы тренажёра">${tabs.map(([id, t]) =>
        `<button type="button" class="seg-btn" role="tab" aria-selected="${tab === id}" data-tr-tab="${id}">${t}</button>`).join("")}</div>`;
    if (tab === "stats") html += statsHTML();
    else if (tab === "sets") html += setsHTML();
    else html += setupHTML();
    return html;
  }
  function summaryHTML() {
    const L = db.log[dayKey()] || { n: 0, ok: 0 };
    const due = dueCount() || 0;
    const studied = Object.keys(db.cards).length;
    const sk = streak();
    const cell = (v, t) => `<div class="tr-stat"><span class="v">${v}</span><span class="t">${t}</span></div>`;
    return `<div class="tr-summary">` +
      cell(L.n, `${Z.plural(L.n, "ответ", "ответа", "ответов")} сегодня${L.n ? `, ${Math.round(L.ok / L.n * 100)}% верно` : ""}`) +
      cell(due, "пора повторить") +
      cell(studied, `${Z.plural(studied, "карточка", "карточки", "карточек")} в работе`) +
      cell(sk, `${Z.plural(sk, "день", "дня", "дней")} подряд`) + `</div>` + activityHTML();
  }
  // Ответы за 30 дней: столбики, наведение показывает число
  function activityHTML() {
    const days = [];
    for (let k = 29; k >= 0; k--) { const t = Date.now() - k * DAY; days.push({ t, k: dayKey(t), v: (db.log[dayKey(t)] || {}).n || 0, ok: (db.log[dayKey(t)] || {}).ok || 0 }); }
    const max = Math.max(...days.map(d => d.v));
    if (!max) return `<p class="tr-hint">Здесь появится график занятий за последние 30 дней.</p>`;
    const W = 600, H = 92, base = 74, bw = 14, step = W / 30;
    const bars = days.map((d, i) => {
      const x = i * step + (step - bw) / 2, h = d.v ? Math.max(3, (d.v / max) * (base - 14)) : 0;
      const date = new Date(d.t).toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
      const tip = `${date}: ${d.v} ${Z.plural(d.v, "ответ", "ответа", "ответов")}${d.v ? `, верно ${Math.round(d.ok / d.v * 100)}%` : ""}`;
      const r = Math.min(4, h / 2);
      const path = h ? `M${x},${base}V${base - h + r}Q${x},${base - h} ${x + r},${base - h}H${x + bw - r}Q${x + bw},${base - h} ${x + bw},${base - h + r}V${base}Z` : "";
      return `<g class="act-bar" tabindex="0" aria-label="${esc(tip)}"><title>${esc(tip)}</title><rect x="${i * step}" y="0" width="${step}" height="${base}" fill="transparent"/>` +
        (path ? `<path d="${path}" fill="#2b47ad"/>` : "") + `</g>`;
    }).join("");
    const last = days[29];
    return `<figure class="tr-activity"><figcaption>Ответы за 30 дней · больше всего ${max} за день</figcaption>` +
      `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Число ответов по дням за последние 30 дней">${bars}` +
      `<line x1="0" x2="${W}" y1="${base + 0.5}" y2="${base + 0.5}" stroke="#b8c3d8" stroke-width="1"/>` +
      `<text x="0" y="${H - 2}" class="ax">${new Date(days[0].t).toLocaleDateString("ru-RU", { day: "numeric", month: "short" })}</text>` +
      `<text x="${W}" y="${H - 2}" text-anchor="end" class="ax">сегодня${last.v ? ` · ${last.v}` : ""}</text></svg></figure>`;
  }
  function distBar(lv, total) {
    if (!total) return "";
    let x = 0;
    const segs = lv.map((n, i) => {
      if (!n) return "";
      const w = n / total * 100, s = `<span class="db-seg" style="left:${x}%;width:calc(${w}% - 2px);background:${LEVEL_COLORS[i]}" title="${LEVELS[i]}: ${n}"></span>`;
      x += w; return s;
    }).join("");
    return `<div class="dist"><div class="db" role="img" aria-label="${lv.map((n, i) => `${LEVELS[i]} ${n}`).join(", ")}">${segs}</div>` +
      `<div class="db-legend">${lv.map((n, i) => `<span><i style="background:${LEVEL_COLORS[i]}"></i>${LEVELS[i]} <b>${n}</b></span>`).join("")}</div></div>`;
  }
  function setupHTML() {
    const all = decks(), d = deckById(opt("deck"));
    let e = exById(opt("ex"));
    if (!exFits(e, d)) e = EX.find(x => exFits(x, d));
    const main = all.filter(x => !x.cat), cats = all.filter(x => x.cat);
    const deckBtn = x => `<button type="button" class="deck${x.id === d.id ? " on" : ""}" data-tr-deck="${esc(x.id)}" aria-pressed="${x.id === d.id}">` +
      `<span class="deck-t">${esc(x.t)}</span><span class="deck-n">${x.items.length}</span></button>`;
    let html = `<section class="tr-step"><h2 class="tr-h">Что учить</h2><div class="decks">${main.map(deckBtn).join("")}</div>` +
      (cats.length ? `<label class="sel tr-cat">Или тема из словаря <select data-tr-cat><option value="">—</option>${cats.map(x =>
        `<option value="${esc(x.id)}"${x.id === d.id ? " selected" : ""}>${esc(x.t)} · ${x.items.length}</option>`).join("")}</select></label>` : "") + `</section>`;
    html += `<section class="tr-step"><h2 class="tr-h">Упражнение</h2><div class="ex-grid">` + EX.filter(x => exFits(x, d)).map(x => {
      let meta = "";
      if (x.skill) {
        const ds = deckStats(d, x.skill);
        meta = ds.total ? `${ds.due ? `<b>${ds.due}</b> пора повторить · ` : ""}${ds.lv[0]} ${Z.plural(ds.lv[0], "новое", "новых", "новых")}` : "нет подходящих слов";
      } else if (x.mode === "rbuild") meta = `${ruleSentences().length} ${Z.plural(ruleSentences().length, "фраза", "фразы", "фраз")} из правил`;
      else if (x.mode === "cy") meta = `${CYL().length} ${Z.plural(CYL().length, "чэнъюй", "чэнъюя", "чэнъюев")}`;
      else if (x.mode === "build") meta = `${sentencePool(d).length} ${Z.plural(sentencePool(d).length, "фраза", "фразы", "фраз")}`;
      else if (x.mode === "hsk") { const done = new Set(db.tests.map(t => t.v).filter(Boolean)); meta = `${examList().length} ${Z.plural(examList().length, "вариант", "варианта", "вариантов")}${done.size ? ` · пройдено ${done.size}` : ""}`; }
      return `<button type="button" class="ex${x.id === e.id ? " on" : ""}" data-tr-ex="${x.id}" aria-pressed="${x.id === e.id}">` +
        `<span class="ex-t">${esc(x.t)}</span><span class="ex-d">${pyText(x.d)}</span><span class="ex-m">${meta}</span></button>`;
    }).join("") + `</div></section>`;
    if (e.skill) {
      const ds = deckStats(d, e.skill);
      html += `<section class="tr-step"><h2 class="tr-h">Как запомнено: ${esc(SKILLS[e.skill].t.toLowerCase())} <span class="muted small">— ${esc(SKILLS[e.skill].d)}</span></h2>${distBar(ds.lv, ds.total)}</section>`;
    }
    // настройка — ряд «таблеток»: все варианты видны сразу, выбранный подсвечен (вместо выпадающего списка)
    const sel = (k, label, opts) => `<div class="tr-opt" role="group" aria-label="${esc(label)}"><span class="tr-opt-l">${label}</span><div class="pills">${opts.map(([v, t]) =>
      `<button type="button" class="pill" data-tr-optv="${k}" data-v="${v}" aria-pressed="${String(opt(k)) === String(v)}">${t}</button>`).join("")}</div></div>`;
    if (e.mode === "hsk") html += examPickHTML();
    if (e.mode !== "hsk") {
      html += `<section class="tr-step"><h2 class="tr-h">Настройки</h2><div class="tr-opts">` +
        sel("size", /build|cy/.test(e.mode) ? "Фраз за раз" : "Карточек за раз", [[10, "10"], [20, "20"], [30, "30"], [50, "50"]]) +
        (e.skill ? sel("order", "Какие карточки", [["srs", "по расписанию"], ["weak", "сначала слабые"], ["random", "все вперемешку"]]) +
          sel("newPerDay", "Новых в день", [[5, "5"], [10, "10"], [20, "20"], [50, "50"], [9999, "без ограничения"]]) : "") +
        // в «собери фразу» звука нет: целых фраз в записи нет, а склейка из слов звучит плохо
        // прописи: по памяти (с кнопкой «Не помню» для отдельного иероглифа) или по контуру
        (e.mode === "write" ? sel("outline", "Как писать", [["off", "по памяти"], ["on", "по контуру"]]) : "") +
        (/build|cy/.test(e.mode) ? "" : sel("autoplay", "Звук", [["true", "проигрывать сам"], ["false", "по кнопке"]])) +
        `</div></section>`;
    }
    const plan = e.skill ? planQueue(d, e) : null;
    let note = "";
    if (plan && !plan.length) note = `<p class="tr-hint">На сегодня по этому упражнению всё: повторять пока нечего, лимит новых карточек исчерпан. Можно выбрать «все вперемешку» или «сначала слабые».</p>`;
    else if (plan) {
      const nd = plan.filter(it => st(it.id, e.skill)).length;
      note = `<p class="tr-hint">${plan.length} ${Z.plural(plan.length, "карточка", "карточки", "карточек")}: ${nd} на повторение, ${plan.length - nd} ${Z.plural(plan.length - nd, "новая", "новых", "новых")}.</p>`;
    }
    html += `<div class="tr-go">${note}<button type="button" class="btn-go" data-tr-start${plan && !plan.length ? " disabled" : ""}>Начать</button></div>`;
    return html;
  }

  // ---------- прогресс ----------
  function statsHTML() {
    const d = deckById(opt("deck"));
    let html = `<p class="tr-hint">Набор: <b>${esc(d.t)}</b> (выбирается на вкладке «Тренировка»).</p>`;
    html += `<div class="skill-dist">` + Object.keys(SKILLS).filter(sk => !d.rad || sk === "rec" || sk === "wri").map(sk => {
      const ds = deckStats(d, sk);
      return ds.total ? `<div class="sd-row"><div class="sd-h"><b>${SKILLS[sk].t}</b> <span class="muted small">${ds.due ? `пора повторить: ${ds.due}` : ""}</span></div>${distBar(ds.lv, ds.total)}</div>` : "";
    }).join("") + `</div>`;
    const now = Date.now();
    const rows = d.items.map(it => {
      const ss = Object.keys(SKILLS).map(sk => st(it.id, sk)).filter(Boolean);
      if (!ss.length) return null;
      const r = Math.min(...ss.map(s => retention(s, now)));
      const due = Math.min(...ss.map(s => s.due));
      const lapses = ss.reduce((a, s) => a + (s.lapses || 0), 0);
      return { it, r, due, lapses, ss };
    }).filter(Boolean).sort((a, b) => a.r - b.r);
    if (!rows.length) return html + `<p class="tr-hint">В этом наборе ещё ничего не тренировалось.</p>` + testsHTML() + backupHTML();
    const cols = Object.keys(SKILLS).filter(sk => rows.some(x => st(x.it.id, sk)));
    html += `<h2 class="tr-h" style="margin-top:22px">Слова: сначала самые слабые</h2><div class="tbl-wrap"><table class="rtable tr-table"><thead><tr><th>Слово</th><th>Значение</th>` +
      cols.map(sk => `<th title="${esc(SKILLS[sk].d)}">${SKILLS[sk].t}</th>`).join("") + `<th>Вспомню сейчас</th><th>Повтор</th></tr></thead><tbody>` +
      rows.slice(0, 80).map(({ it, r, due }) => `<tr><td><a class="lk" href="${it.kind === "k" ? "#k=" + it.rad.n : Z.href(it.h)}"><span class="hz">${esc(it.h)}</span></a> <span class="py">${esc(it.py)}</span></td>` +
        `<td class="small">${esc(it.r.length > 40 ? it.r.slice(0, 38) + "…" : it.r)}</td>` +
        cols.map(sk => { const s = st(it.id, sk); return `<td class="small">${s ? `<i class="lv-dot" style="background:${LEVEL_COLORS[level(s)]}"></i>${LEVELS[level(s)]}` : `<span class="nil">—</span>`}</td>`; }).join("") +
        `<td><span class="ret"><i style="width:${Math.round(r * 100)}%"></i></span> ${Math.round(r * 100)}%</td>` +
        `<td class="small">${due <= now ? "сейчас" : "через " + fmtIv((due - now) / DAY)}</td></tr>`).join("") +
      `</tbody></table></div>` + (rows.length > 80 ? `<p class="tr-hint">Показаны 80 самых слабых из ${rows.length}.</p>` : "");
    return html + testsHTML() + backupHTML();
  }
  function testsHTML() {
    if (!db.tests.length) return "";
    return `<h2 class="tr-h" style="margin-top:22px">Пробные тесты HSK 1</h2><div class="tbl-wrap"><table class="rtable"><thead><tr><th>Дата</th><th>Вариант</th><th>Баллы</th><th>Аудирование</th><th>Чтение</th><th>Время</th></tr></thead><tbody>` +
      db.tests.slice().reverse().slice(0, 20).map(t => `<tr><td>${new Date(t.t).toLocaleDateString("ru-RU")}</td><td>${t.v === "mix" ? "случайный" : t.v ? esc(t.v) : "из словаря"}</td><td><b>${t.score}</b> / 200 ${t.score >= 120 ? "· зачёт" : ""}</td><td>${t.li} / 100</td><td>${t.re} / 100</td><td>${Math.round(t.sec / 60)} мин</td></tr>`).join("") +
      `</tbody></table></div>`;
  }
  // ---------- синхронизация через Яндекс Диск ----------
  // Своего сервера нет: прогресс лежит файлом progress.json в папке приложения на Диске самого пользователя
  // (Приложения/Zidden). Доступ — только к этой папке (cloud_api:disk.app_folder), токен хранится в этом браузере.
  const YD_CLIENT_ID = "5a2cbee86469487083f849dd5303a588";  // ClientID приложения с oauth.yandex.ru (не секрет)
  const YD_API = "https://cloud-api.yandex.net/v1/disk/resources";
  const YD_PATH = "app:/progress.json";
  const YD = (() => {
    let timer = 0, busy = false, lastErr = "";
    const st = () => Z.store.get("ydisk", null) || {};
    const put = o => Z.store.set("ydisk", Object.assign(st(), o));
    const token = () => st().token || "";
    // журнал синхронизации: последние 40 строк видны в блоке на сайте и в консоли
    const log = (...a) => {
      console.info("[Zidden sync]", ...a);
      const line = new Date().toLocaleTimeString("ru-RU") + "  " + a.map(x => typeof x === "string" ? x : JSON.stringify(x)).join(" ");
      try { const L = JSON.parse(localStorage.getItem("zidian.ydlog") || "[]"); L.push(line); localStorage.setItem("zidian.ydlog", JSON.stringify(L.slice(-40))); } catch (e) {}
    };
    function login() {
      if (!YD_CLIENT_ID) { zAsk({ text: "Синхронизация ещё не настроена.", cancel: null }); return; }
      const state = Math.random().toString(36).slice(2) + Date.now().toString(36);
      try { sessionStorage.setItem("zidian.ydState", state); } catch (e) {}
      location.href = "https://oauth.yandex.ru/authorize?response_type=token&client_id=" + encodeURIComponent(YD_CLIENT_ID) +
        "&redirect_uri=" + encodeURIComponent(location.origin + "/") + "&state=" + state + "&force_confirm=no";
    }
    function logout() { Z.store.set("ydisk", null); lastErr = ""; redraw(); }
    async function api(url, opt = {}) {
      const r = await fetch(url, Object.assign({}, opt, { headers: Object.assign({ Authorization: "OAuth " + token(), Accept: "application/json" }, opt.headers || {}) }));
      if (r.status === 401) { put({ token: "" }); throw new Error("auth"); }
      return r;
    }
    // Скачивать файлы с Диска прямо из браузера нельзя: сервер скачивания Яндекса не отдаёт заголовок CORS.
    // Поэтому прогресс хранится в метаданных (custom_properties) папок app:/sync/c000, c001… — их читает и пишет
    // тот же cloud-api, что и остальное. В одной папке помещается ~1000 символов, прогресс сжимается и режется на куски.
    // Файл progress.json всё равно загружается рядом — как копия, которую видно на Диске (загрузка из браузера работает).
    const DIR = "app:/sync", CH = 900;
    let seen = "", seenSlot = "";  // версия копии на Диске, которую мы прочитали, и в каком она наборе папок
    // У каждого устройства свои два набора папок (<устройство>a-000… и <устройство>b-000…). Пишем в свой набор,
    // на который «оглавление» сейчас НЕ указывает. Так два устройства никогда не пишут в одни и те же папки,
    // а целая копия на Диске не портится, даже если запись прервётся на середине.
    function devId() { let d = st().dev; if (!d) { d = Math.random().toString(36).slice(2, 7); put({ dev: d }); } return d; }
    // какая версия на Диске прямо сейчас (одно лёгкое чтение «оглавления»)
    async function headVer() {
      const r = await api(YD_API + "?path=" + encodeURIComponent(DIR) + "&limit=0&fields=custom_properties");
      if (r.status === 404) return "";
      if (!r.ok) throw new Error("прочитать оглавление: " + r.status);
      return ((await r.json()).custom_properties || {}).v || "";
    }
    async function gz(str) {
      if (!window.CompressionStream) return "r" + btoa(unescape(encodeURIComponent(str)));
      const buf = await new Response(new Blob([str]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer();
      let bin = ""; new Uint8Array(buf).forEach(b => { bin += String.fromCharCode(b); });
      return "z" + btoa(bin);
    }
    async function gunzip(s) {
      if (s[0] === "r") return decodeURIComponent(escape(atob(s.slice(1))));
      const bin = atob(s.slice(1)), u = new Uint8Array(bin.length);
      for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
      return await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
    }
    async function mkdir(path) {
      const r = await api(YD_API + "?path=" + encodeURIComponent(path), { method: "PUT" });
      if (!r.ok && r.status !== 409) throw new Error(`создать папку ${path}: ${r.status}`);  // 409 — уже есть
    }
    async function patch(path, props) {
      const r = await api(YD_API + "?path=" + encodeURIComponent(path) + "&fields=name", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ custom_properties: props }) });
      if (r.status === 404) return false;
      if (!r.ok) throw new Error(`записать ${path}: ${r.status}`);
      return true;
    }
    async function pull() {
      const r = await api(YD_API + "?path=" + encodeURIComponent(DIR) + "&limit=1000&fields=custom_properties,_embedded.items.name,_embedded.items.custom_properties");
      if (r.status === 404) { log("на Диске ещё нет прогресса"); return null; }
      if (!r.ok) throw new Error("прочитать прогресс: " + r.status);
      const j = await r.json(), m = j.custom_properties || {};
      const n = +m.n, ver = m.v, slot = m.s || "c";
      seen = ver || ""; seenSlot = slot;
      if (!n || !ver) { log("на Диске ещё нет прогресса"); return null; }
      const parts = {};
      // папки "c000…" без пометки набора — копии от прошлой версии сайта
      for (const it of ((j._embedded || {}).items || [])) { const p = it.custom_properties || {}; if (p.v === ver && it.name.startsWith(m.s ? slot + "-" : "c")) parts[+p.i] = p.d; }
      let str = "";
      for (let k = 0; k < n; k++) {
        // неполная копия (две записи столкнулись) — не застреваем: свой прогресс цел в браузере, просто перезапишем копию
        if (typeof parts[k] !== "string") { log(`на Диске неполная копия (нет куска ${k + 1} из ${n})`); throw new Error("partial"); }
        str += parts[k];
      }
      log(`прочитано с Диска: ${n} кусков, ${str.length} символов`);
      return JSON.parse(await gunzip(str));
    }
    async function push() {
      const data = await gz(JSON.stringify(db)), ver = Date.now().toString(36);
      // ничего не поменялось с прошлой отправки — не гоняем десятки запросов зря
      let sum = 0; for (let k = 0; k < data.length; k++) sum = (sum * 31 + data.charCodeAt(k)) | 0;
      if (st().sum === sum + ":" + data.length) { log("изменений нет — отправлять нечего"); return; }
      const n = Math.ceil(data.length / CH);
      await mkdir(DIR);
      const dev = devId(), slot = seenSlot === dev + "a" ? dev + "b" : dev + "a";
      for (let k = 0; k < n; k++) {
        const path = `${DIR}/${slot}-${String(k).padStart(3, "0")}`, props = { v: ver, i: String(k), d: data.slice(k * CH, (k + 1) * CH) };
        // новую папку Диск иногда «видит» не сразу — повторяем, и если кусок так и не записался, не пишем оглавление
        let ok = await patch(path, props);
        for (let t = 0; !ok && t < 4; t++) { if (!t) await mkdir(path); else await new Promise(r => setTimeout(r, 400 * t)); ok = await patch(path, props); }
        if (!ok) throw new Error(`записать кусок ${k + 1} из ${n}: папка не создалась`);
      }
      // Пока мы читали и писали, другое устройство могло успеть сохранить своё. Тогда не затираем его копию,
      // а начинаем заново: прочитаем его версию, объединим и только потом запишем.
      if ((await headVer()) !== seen) { log("пока писали, другое устройство сохранило свой прогресс — объединяем ещё раз"); throw new Error("race"); }
      await patch(DIR, { n: String(n), v: ver, s: slot });  // «оглавление» пишем последним: пока его нет, читается старая копия
      seen = ver; seenSlot = slot;
      log(`сохранено на Диск: ${n} кусков, ${data.length} символов`);
      put({ sum: sum + ":" + data.length });
      // копия файлом, чтобы её было видно на Диске; если не получится — не страшно
      try {
        const r = await api(YD_API + "/upload?overwrite=true&path=" + encodeURIComponent(YD_PATH));
        if (r.ok) { const { href, method } = await r.json(); await fetch(href, { method: method || "PUT", body: JSON.stringify(db) }); }
      } catch (e) { log("копия progress.json не загрузилась:", e.message); }
    }
    async function sync(why) {
      if (!token() || busy) return;
      busy = true; clearTimeout(timer); lastErr = "";
      log(`синхронизация (${why})…`);
      try {
        let skipPull = false;
        for (let tries = 1; ; tries++) {
          try {
            seen = ""; seenSlot = "";
            const x = await pull().catch(e => {
              // копия на Диске повреждена (не хватает куска — запись когда-то прервалась): прочитать её нельзя,
              // и ждать бесполезно. Свой прогресс цел в браузере — записываем его поверх, и синхронизация снова работает.
              if (e.message === "partial" && skipPull) { log("копия на Диске повреждена — заменяем её прогрессом с этого устройства"); return null; }
              if (e.message === "partial") { skipPull = true; throw new Error("race"); }
              throw e;
            });
            if (x && x.v === 1 && typeof x.cards === "object") { const r = mergeProgress(x); log(`объединено: новых ${r.added}, обновлено ${r.newer}, без изменений ${r.same}`); Z.store.set("srs", db); }
            await push();
            break;
          } catch (e) {
            if (e.message !== "race" || tries >= 4) throw e;
            await new Promise(ok => setTimeout(ok, 1500 * tries + Math.random() * 1000));
          }
        }
        put({ at: Date.now() }); log("готово");
      } catch (e) {
        lastErr = e.message === "auth" ? "Вход устарел — войди через Яндекс ещё раз." : "Не удалось синхронизироваться с Яндекс Диском. Подробности — в журнале ниже.";
        log("ОШИБКА:", e && e.name === "TypeError" ? `${e.message} (запрос не дошёл: сеть или CORS)` : (e && e.message) || e);
      } finally {
        busy = false;
        if (!S) redraw();  // обновить статус и числа, если открыт тренажёр (во время занятия не мешаем)
      }
    }
    function later() { clearTimeout(timer); timer = setTimeout(() => sync("после занятия"), 8000); }
    function start() {
      // вернулись со страницы входа Яндекса
      let a = null;
      try { a = JSON.parse(sessionStorage.getItem("zidian.ydAuth") || "null"); sessionStorage.removeItem("zidian.ydAuth"); } catch (e) {}
      if (a) {
        let want = null; try { want = sessionStorage.getItem("zidian.ydState"); sessionStorage.removeItem("zidian.ydState"); } catch (e) {}
        if (a.access_token && want && a.state === want) { put({ token: a.access_token, since: Date.now() }); log("вход выполнен"); }
        else if (a.error) { lastErr = "Вход через Яндекс отменён."; log("вход:", a.error); }
        else log("ответ входа не прошёл проверку state — пропускаем");
      }
      if (token()) sync("при открытии");
      document.addEventListener("visibilitychange", () => {
        if (!token()) return;
        if (document.visibilityState === "visible") sync("вернулись на вкладку");
        else if (timer) sync("уходим со страницы");
      });
    }
    const journal = () => { try { return JSON.parse(localStorage.getItem("zidian.ydlog") || "[]"); } catch (e) { return []; } };
    return { token, login, logout, sync, later, start, journal, busy: () => busy, err: () => lastErr, at: () => st().at || 0 };
  })();
  function ydHTML() {
    if (!YD_CLIENT_ID) return "";
    const on = !!YD.token(), at = YD.at(), err = YD.err();
    return `<section class="tr-backup yd-box"><h2 class="tr-h">Синхронизация через Яндекс Диск</h2>` +
      (on
        ? `<p class="bk-status">Подключено. ${YD.busy() ? "Синхронизирую…" : at ? `Последняя синхронизация: ${agoMin(at)}.` : "Ещё не синхронизировалось."}</p>` +
          (err ? `<p class="bk-status bk-old">${esc(err)}</p>` : "") +
          `<p class="tr-hint">Прогресс сам сохраняется на твой Яндекс Диск после занятий и подтягивается при открытии сайта. На другом устройстве просто войди через Яндекс тем же аккаунтом — прогресс объединится.</p>` +
          `<div class="btn-row"><button type="button" class="btn-go" data-tr-yd-sync${YD.busy() ? " disabled" : ""}>Синхронизировать сейчас</button><button type="button" class="btn" data-tr-yd-out>Отключить</button></div>`
        : (err ? `<p class="bk-status bk-old">${esc(err)}</p>` : "") +
          `<p class="tr-hint">Войди через Яндекс — и прогресс будет сам сохраняться на твой Яндекс Диск и переноситься между телефоном и компьютером. Сайт получит доступ только к своей папке на Диске (Приложения → Zidden) и не видит остальные файлы. Сервера у сайта нет: прогресс лежит только у тебя на Диске.</p>` +
          `<div class="btn-row"><button type="button" class="btn-go" data-tr-yd-in>Войти через Яндекс</button></div>`) +
      (YD.journal().length ? `<details class="yd-log"><summary>Журнал синхронизации</summary><pre>${esc(YD.journal().slice().reverse().join("\n"))}</pre>` +
        `<button type="button" class="btn" data-tr-yd-copy>Скопировать журнал</button></details>` : "") +
      `</section>`;
  }
  function agoMin(t) {
    const m = Math.round((Date.now() - t) / 60000);
    return m < 1 ? "только что" : m < 60 ? `${m} мин назад` : agoText(t);
  }

  // ---------- перенос прогресса ----------
  const BK_TYPE = "text/plain";  // .txt: файлы .json многие телефоны не дают отправить через «Поделиться»
  function bkFile() {
    return new File([JSON.stringify(db)], `zidden-progress-${dayKey()}.txt`, { type: BK_TYPE });
  }
  function canShareFile() {
    try { return !!(navigator.canShare && navigator.share && navigator.canShare({ files: [new File(["{}"], "x.txt", { type: BK_TYPE })] })); }
    catch (e) { return false; }
  }
  function agoText(t) {
    const d = Math.floor((Date.now() - t) / DAY);
    return d <= 0 ? "сегодня" : d === 1 ? "вчера" : `${d} ${Z.plural(d, "день", "дня", "дней")} назад`;
  }
  function backupHTML() {
    const n = Object.keys(db.cards).length, lb = db.opt.lastBackup, share = canShareFile();
    const mouse = matchMedia("(pointer: fine)").matches;
    const status = (n ? `В этом браузере прогресс по ${n} ${Z.plural(n, "слову", "словам", "словам")}.` : "В этом браузере прогресса пока нет.") +
      " " + (lb ? `Последняя копия сохранена ${agoText(lb)}.` : (n ? "Копию ещё не сохраняли." : ""));
    return ydHTML() + `<section class="tr-backup" data-tr-drop><h2 class="tr-h">Перенести прогресс файлом</h2>` +
      `<p class="tr-hint">Прогресс хранится только в этом браузере и никуда не отправляется. Обновления сайта его не стирают, но он пропадёт, если очистить данные браузера, и его не видно на другом телефоне или компьютере. Поэтому его переносят файлом:</p>` +
      `<ol class="bk-steps">` +
        `<li><b>Здесь</b> нажми «${share ? "Отправить файл" : "Сохранить файл"}»${share ? " и выбери, куда: например, себе в «Избранное» в Telegram или на почту" : " — скачается файл прогресса. Перешли его себе любым удобным способом"}.</li>` +
        `<li><b>На другом устройстве</b> скачай этот файл, открой Zidden → Тренажёр → Прогресс и нажми «Загрузить файл»${mouse ? " или просто перетащи файл сюда" : ""}.</li>` +
        `<li>Прогресс <b>объединится</b>: по каждому слову останется более свежий результат, а наборы и тесты сложатся. Ничего не потеряется, поэтому переносить можно в обе стороны сколько угодно раз.</li>` +
      `</ol>` +
      `<p class="bk-status${n && (!lb || Date.now() - lb > 14 * DAY) ? " bk-old" : ""}">${status}</p>` +
      `<div class="btn-row">` +
        (share ? `<button type="button" class="btn-go" data-tr-share>Отправить файл</button>` : "") +
        `<button type="button" class="${share ? "btn" : "btn-go"}" data-tr-export>Сохранить файл</button>` +
        `<label class="btn">Загрузить файл<input type="file" accept=".txt,.json,text/plain,application/json" data-tr-import hidden></label>` +
      `</div>` +
      `<p class="tr-hint small">Начать заново: <button type="button" class="btn danger" data-tr-reset>Сбросить весь прогресс</button></p></section>`;
  }

  // ---------- наборы ----------
  function setsHTML() {
    let html = `<p class="tr-hint">Свои наборы карточек — как категории в Pleco. Добавляй слова кнопкой в карточке слова или списком иероглифов ниже.</p>`;
    html += db.sets.map(s => {
      const items = s.ids.map(id => ITEM.get(id)).filter(Boolean);
      return `<section class="set-box"><div class="set-head"><h3 class="set-t">${esc(s.name)} <span class="muted small">${items.length}</span></h3>` +
        `<span class="btn-row"><button type="button" class="btn" data-tr-train-set="${s.id}">Учить</button><button type="button" class="btn" data-tr-rename="${s.id}">Переименовать</button><button type="button" class="btn danger" data-tr-del="${s.id}">Удалить</button></span></div>` +
        (items.length ? `<div class="chips">${items.map(it => `<span class="chip"><a class="hz" href="${Z.href(it.h)}">${esc(it.h)}</a><span class="py">${esc(it.py)}</span>` +
          `<button type="button" class="chip-x" data-tr-unset="${s.id}" data-id="${esc(it.id)}" aria-label="Убрать ${esc(it.h)} из набора">×</button></span>`).join("")}</div>` : `<p class="tr-hint">Пока пусто.</p>`) +
        `<form class="set-add" data-tr-add="${s.id}"><label class="vh" for="add-${s.id}">Добавить слова</label><input id="add-${s.id}" type="text" placeholder="Добавить: 你好 谢谢 朋友 (через пробел или запятую)" autocomplete="off"><button class="btn" type="submit">Добавить</button></form></section>`;
    }).join("");
    html += `<form class="set-new" data-tr-new><label class="vh" for="set-new">Название набора</label><input id="set-new" type="text" placeholder="Название нового набора, например «Урок 5»" autocomplete="off"><button class="btn" type="submit">Создать набор</button></form>`;
    return html;
  }
  function addToSet(sid, text) {
    const s = db.sets.find(x => String(x.id) === String(sid));
    if (!s) return [];
    const missing = [];
    text.split(/[\s,，、;；]+/).filter(Boolean).forEach(h => {
      const its = words().filter(it => it.h === h);
      if (!its.length) { missing.push(h); return; }
      its.forEach(it => { if (!s.ids.includes(it.id)) s.ids.push(it.id); });
    });
    save();
    return missing;
  }
  function newSet(name) {
    const id = Date.now().toString(36);
    db.sets.push({ id, name: name || "Мой набор", ids: [] });
    save();
    return db.sets[db.sets.length - 1];
  }

  // ---------- карточка слова (вставка в app.js) ----------
  function entryHTML(h, entries) {
    if (!db) return "";
    const its = words().filter(it => it.h === h);
    if (!its.length) return "";
    const rows = its.map(it => {
      const skills = Object.keys(SKILLS).map(sk => [sk, st(it.id, sk)]).filter(x => x[1]);
      const head = its.length > 1 ? `<span class="py">${esc(it.py)}</span> ` : "";
      if (!skills.length) return `<p class="tr-entry-line">${head}<span class="muted">Ещё не тренировалось.</span></p>`;
      return `<p class="tr-entry-line">${head}${skills.map(([sk, s]) =>
        `<span class="tr-skill" title="${esc(SKILLS[sk].d)}"><i class="lv-dot" style="background:${LEVEL_COLORS[level(s)]}"></i>${SKILLS[sk].t}: <b>${LEVELS[level(s)]}</b> <span class="muted">· ${fmtDue(s)}</span></span>`).join("")}</p>`;
    }).join("");
    const sets = db.sets.length
      ? `<div class="chips tr-sets">${db.sets.map(s => { const on = its.every(it => s.ids.includes(it.id));
        return `<button type="button" class="chip set-chip${on ? " cur" : ""}" data-tr-toggle="${s.id}" data-h="${esc(h)}" aria-pressed="${on}">${on ? "✓ " : "+ "}${esc(s.name)}</button>`; }).join("")}</div>`
      : `<button type="button" class="btn" data-tr-toggle="new" data-h="${esc(h)}">+ В мой набор</button>`;
    return `<section class="e-sec"><h2 class="e-sec-h">Тренажёр</h2>${rows}<p class="also-h">Мои наборы:</p>${sets}</section>`;
  }

  // ================= очередь =================
  function planQueue(d, e) {
    const sk = e.skill, now = Date.now(), size = +opt("size");
    const items = d.items.filter(it => applies(it, sk));
    const order = opt("order");
    if (order === "random") return pick(items, size);
    if (order === "weak") {
      const seen = items.filter(it => st(it.id, sk)).sort((a, b) => retention(st(a.id, sk), now) - retention(st(b.id, sk), now));
      return seen.concat(items.filter(it => !st(it.id, sk))).slice(0, size);
    }
    const due = items.filter(it => { const s = st(it.id, sk); return s && s.due <= now; }).sort((a, b) => st(a.id, sk).due - st(b.id, sk).due);
    const allow = Math.max(0, +opt("newPerDay") - newToday());
    const nw = items.filter(it => !st(it.id, sk)).slice(0, Math.min(allow, Math.max(0, size - due.length)));
    return due.slice(0, size).concat(shuffle(nw));
  }
  function start() {
    const d = deckById(opt("deck"));
    let e = exById(opt("ex"));
    if (!exFits(e, d)) e = EX.find(x => exFits(x, d));
    Z.stopSound();
    if (e.mode === "hsk") return startExam();
    if (e.mode === "rbuild") return startRuleBuild(null);
    if (e.mode === "cy") return startCy();
    if (e.mode === "build") return startBuild(d);
    const q = planQueue(d, e);
    if (!q.length) return;
    S = { e, d, mode: e.mode, sk: e.skill, q: q.map(it => ({ it, first: true })), i: 0, res: [], wrong: [], t0: Date.now() };
    beginCard();
    redraw(); toTop();
  }
  function stop() { if (S && S.exam && window.ZEXAM) window.ZEXAM.stop(); if (S && S.t0) logDay().sec += Math.round((Date.now() - S.t0) / 1000); S = null; save(); Z.stopSound(); Z.render(); toTop(); }
  const cur = () => S.q[S.i];

  // Записать ответ: в расписание идёт только первая попытка; ошибка — карточка вернётся в конце
  function answer(g) {
    const c = cur();
    if (c.first) {
      grade(c.it.id, S.sk, g);
      S.res.push({ it: c.it, g });
      if (g === 1) S.wrong.push(c.it);
    }
    if (g === 1) {
      const pos = Math.min(S.q.length, S.i + 4 + Math.floor(Math.random() * 3));
      S.q.splice(pos, 0, { it: c.it, first: false });
    }
  }
  function next() {
    S.i++;
    if (S.i >= S.q.length) { S.done = true; S.t1 = Date.now(); }
    else beginCard();
    redraw();
  }
  function beginCard() {
    const c = cur();
    c.state = {};
    if (S.mode === "choice") c.state.opts = choiceOptions(c.it, S.sk);
    if (S.mode === "tones") c.state.tones = c.it.syl.map(() => null);
    // звук в начале — только там, где он не подсказывает ответ: «на слух» и прописи
    S.after = () => {
      if (S.sk === "aud" || (auto() && S.mode === "write" && c.it.kind === "w")) play(c.it);
      if (S.mode === "type") { const inp = root.querySelector("[data-tr-type]"); if (inp) inp.focus(); }
    };
  }
  function auto() { const a = opt("autoplay"); return a === true || a === "true"; }

  // ================= экран тренировки =================
  function sessionHTML() {
    if (S.exam) return window.ZEXAM.html();
    if (S.hsk) return hskHTML();
    if (S.build) return S.cy ? cyHTML() : S.rt ? toneHTML() : buildHTML();
    if (S.done) return resultHTML();
    const c = cur(), total = S.q.length;
    const top = `<div class="tr-top"><button type="button" class="btn" data-tr-stop>✕ Завершить</button>` +
      `<div class="tr-progress" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${S.i}" aria-label="Пройдено"><i style="width:${S.i / total * 100}%"></i></div>` +
      `<span class="tr-count">${S.i + 1} / ${total}</span></div>`;
    const body = { flash: flashHTML, choice: choiceHTML, tones: tonesHTML, type: typeHTML, write: writeHTML }[S.mode](c);
    return `<div class="tr-session" data-mode="${S.mode}"><p class="tr-kicker">${esc(S.e.t)} · ${esc(S.d.t)}${c.first ? "" : " · ещё раз"}</p>${top}${body}</div>`;
  }
  function backHTML(it) {
    const ex = (it.ex || [])[0];
    const rad = it.kind === "k" ? it.rad : null;
    return `<div class="fc-back"><div class="fc-hz hz">${esc(it.h)}</div>` +
      `<div class="fc-py"><span class="py">${esc(it.py)}</span>${it.kind === "w" ? sayBtn(it) : ""}</div>` +
      `<p class="fc-ru">${esc(it.r)}</p>` +
      (rad && rad.v.length ? `<p class="fc-ex muted">другие формы: <span class="hz">${esc(rad.v.join(" "))}</span>${rad.nr ? ` · название: «${esc(rad.nr)}»` : ""}</p>` : "") +
      (ex ? `<p class="fc-ex"><span class="hz">${esc(ex[0])}</span> <span class="muted">— ${esc(ex[1])}</span></p>` : "") +
      `<a class="fc-link small" href="${it.kind === "k" ? "#k=" + it.rad.n : Z.href(it.h)}">Открыть карточку в словаре</a></div>`;
  }
  function gradeButtons(it) {
    const s = st(it.id, S.sk);
    return `<div class="grades">${GRADES.map(G => `<button type="button" class="grade g${G.g}" data-tr-grade="${G.g}"${G.g === 3 ? " data-focus" : ""}>` +
      `<span class="gt">${G.t}</span><span class="gd">${cur().first ? fmtIv(nextIv(s, G.g)) : G.d}</span><kbd>${G.g}</kbd></button>`).join("")}</div>`;
  }
  // --- самооценка ---
  function flashHTML(c) {
    const it = c.it;
    let front;
    if (S.sk === "prod") front = `<p class="fc-q-label">Как это по-китайски?</p><p class="fc-prompt">${esc(it.q)}</p><p class="muted small">${hzLen(it.h)} ${Z.plural(hzLen(it.h), "иероглиф", "иероглифа", "иероглифов")}</p>`;
    else if (S.sk === "pyr") front = `<p class="fc-q-label">Что это за слово?</p><div class="fc-pyq py">${esc(it.py)}</div>${homo(it) ? `<p class="muted small">Так читается не одно слово — подойдёт любое из них</p>` : ""}`;
    else front = `<p class="fc-q-label">${it.kind === "k" ? "Что значит этот ключ?" : "Что это и как читается?"}</p><div class="fc-hz hz">${esc(it.h)}</div>`;
    if (!c.state.flipped) {
      return `<div class="fcard">${front}</div><div class="tr-actions"><button type="button" class="btn-go" data-tr-flip data-focus>Показать ответ <kbd>пробел</kbd></button></div>`;
    }
    // перевод уже есть на обороте под пиньинем — сверху его не повторяем
    return `<div class="fcard flipped">${backHTML(it)}</div>` +
      `<div class="tr-actions"><p class="tr-keys">Насколько легко вспомнилось? Под кнопкой — когда карточка вернётся.</p>${gradeButtons(it)}</div>`;
  }
  // слова с тем же пиньинем (他 / 她 / 它 — tā)
  function homo(it) {
    if (it.kind !== "w") return "";
    return ITEMS.filter(x => x.kind === "w" && x.py === it.py && x.h !== it.h).slice(0, 4).map(x => esc(x.h)).join(", ");
  }
  // --- выбор ответа ---
  function choiceOptions(it, sk) {
    const pool = (S.d.items.length >= 8 ? S.d.items : ITEMS).filter(x => x.kind === it.kind && x.h !== it.h && x.q !== it.q);
    let cand;
    if (sk === "pyr") {
      // варианты с другим чтением: слово с тем же пиньинем было бы тоже верным ответом
      const ok = x => x.py !== it.py && x.q !== it.q;
      const same = pool.filter(x => ok(x) && [...x.cats].some(c => it.cats.has(c)));
      cand = pick(same, 3);
      if (cand.length < 3) cand = cand.concat(pick(pool.filter(x => ok(x) && !cand.includes(x)), 3 - cand.length));
    } else if (sk === "rec") {
      const same = pool.filter(x => [...x.cats].some(c => it.cats.has(c)));
      cand = pick(same, 3);
      if (cand.length < 3) cand = cand.concat(pick(pool.filter(x => !cand.includes(x)), 3 - cand.length));
    } else {
      const sameLen = pool.filter(x => hzLen(x.h) === hzLen(it.h) && (sk !== "aud" || Z.hasAudio(x.h, x.p)));
      let near = sk === "aud" ? sameLen.filter(x => plainSyl(x.syl[0])[0] === plainSyl(it.syl[0])[0]) : sameLen.filter(x => [...x.cats].some(c => it.cats.has(c)));
      cand = pick(near, 3);
      if (cand.length < 3) cand = cand.concat(pick(sameLen.filter(x => !cand.includes(x)), 3 - cand.length));
      if (cand.length < 3) cand = cand.concat(pick(pool.filter(x => !cand.includes(x)), 3 - cand.length));
    }
    return shuffle([it].concat(cand));
  }
  function choiceHTML(c) {
    const it = c.it, st0 = c.state, done = st0.picked != null;
    let q;
    if (S.sk === "rec") q = `<p class="fc-q-label">Выбери перевод</p><div class="fc-hz hz">${esc(it.h)}</div>${done ? `<div class="fc-py"><span class="py">${esc(it.py)}</span>${it.kind === "w" ? sayBtn(it) : ""}</div>` : ""}`;
    else if (S.sk === "prod") q = `<p class="fc-q-label">Выбери слово</p><p class="fc-prompt">${esc(it.q)}</p>`;
    else if (S.sk === "pyr") q = `<p class="fc-q-label">Выбери перевод</p><div class="fc-pyq py">${esc(it.py)}</div>${done ? `<div class="fc-py"><span class="hz fc-pyhz">${esc(it.h)}</span>${sayBtn(it)}</div>` : ""}`;
    else q = `<p class="fc-q-label">Какое слово прозвучало?</p><button type="button" class="big-play" data-say="${esc(it.h)}" data-py="${esc(it.p)}" aria-label="Послушать ещё раз">${Z.ICON_SOUND}<span>Послушать ещё раз</span></button>`;
    const label = x => S.sk === "rec" || S.sk === "pyr" ? `<span class="opt-ru">${esc(done ? x.r : x.q)}</span>` : `<span class="hz opt-hz">${esc(x.h)}</span>${done ? `<span class="py opt-py">${esc(x.py)}</span>` : ""}`;
    const opts = st0.opts.map((x, k) => {
      let cls = "opt";
      if (done) { if (x === it) cls += " right"; else if (k === st0.picked) cls += " wrong"; }
      return `<button type="button" class="${cls}" data-tr-pick="${k}"${done ? " disabled" : ""}><kbd>${k + 1}</kbd>${label(x)}</button>`;
    }).join("");
    const after = done ? `<div class="tr-actions">${st0.opts[st0.picked] === it ? `<p class="verdict ok">Верно!</p>` : `<p class="verdict bad">Неверно. Правильно: <span class="hz">${esc(it.h)}</span> <span class="py">${esc(it.py)}</span> — ${esc(it.r)}</p>`}` +
      `<button type="button" class="btn-go" data-tr-next data-focus>Дальше <kbd>пробел</kbd></button></div>` : "";
    return `<div class="fcard">${q}</div><div class="opts${S.sk === "rec" || S.sk === "pyr" ? " opts-ru" : ""}">${opts}</div>${after}`;
  }
  function pickOpt(k) {
    const c = cur();
    if (c.state.picked != null) return;
    c.state.picked = k;
    const ok = c.state.opts[k] === c.it;
    answer(ok ? 3 : 1);
    if (S.sk !== "aud" && auto()) play(c.it);
    redraw();
  }
  // --- тоны ---
  const TONE_MARK = { 1: "ˉ", 2: "ˊ", 3: "ˇ", 4: "ˋ", 5: "·" };
  function tonesHTML(c) {
    const it = c.it, st0 = c.state, done = !!st0.checked;
    const truth = it.syl.map(s => Z.sylInfo(s).tone);
    const rows = it.syl.map((s, k) => {
      const base = plainSyl(s), ch = [...it.h][k];
      const btns = [1, 2, 3, 4, 5].map(t => {
        let cls = "tone-btn";
        if (st0.tones[k] === t) cls += " on";
        if (done && t === truth[k]) cls += " right";
        else if (done && st0.tones[k] === t) cls += " wrong";
        return `<button type="button" class="${cls}" data-tr-tone="${k}:${t}"${done ? " disabled" : ""} aria-label="${t === 5 ? "лёгкий тон" : t + "-й тон"}" title="${t === 5 ? "лёгкий тон" : t + "-й тон"}">` +
          `<span class="py">${esc(Z.markTone(Z.sylInfo(s).base, t))}</span><small>${t === 5 ? "лёгкий" : t + "-й"}</small></button>`;
      }).join("");
      return `<div class="tone-line"><span class="hz tl-hz">${esc(ch)}</span><span class="py tl-base">${esc(base)}</span><div class="tone-btns" role="group" aria-label="Тон слога ${esc(base)}">${btns}</div></div>`;
    }).join("");
    const ok = done && st0.tones.every((t, k) => t === truth[k]);
    const after = done
      ? `<div class="tr-actions"><p class="verdict ${ok ? "ok" : "bad"}">${ok ? "Верно!" : "Есть ошибка."} <span class="py">${esc(it.py)}</span> ${sayBtn(it)}</p><button type="button" class="btn-go" data-tr-next data-focus>Дальше <kbd>пробел</kbd></button></div>`
      : `<div class="tr-actions"><p class="tr-keys kbd-hint">С клавиатуры: нажимай цифры 1–4 и 5 (лёгкий тон) по слогам подряд.</p><button type="button" class="btn-go" data-tr-check${st0.tones.every(t => t) ? "" : " disabled"}>Проверить</button></div>`;
    return `<div class="fcard"><p class="fc-q-label">Расставь тоны</p><div class="fc-hz hz">${esc(it.h)}</div><p class="fc-ru">${esc(it.r)}</p><div class="tone-lines">${rows}</div></div>${after}`;
  }
  function setTone(k, t) {
    const c = cur();
    if (c.state.checked) return;
    c.state.tones[k] = t;
    redraw();
  }
  function checkTones() {
    const c = cur(), truth = c.it.syl.map(s => Z.sylInfo(s).tone);
    if (c.state.checked || !c.state.tones.every(Boolean)) return;
    c.state.checked = true;
    answer(c.state.tones.every((t, k) => t === truth[k]) ? 3 : 1);
    if (auto()) play(c.it);
    redraw();
  }
  // --- пиньинь с клавиатуры ---
  const MARKED = { "ā": "a1", "á": "a2", "ǎ": "a3", "à": "a4", "ē": "e1", "é": "e2", "ě": "e3", "è": "e4", "ī": "i1", "í": "i2", "ǐ": "i3", "ì": "i4",
    "ō": "o1", "ó": "o2", "ǒ": "o3", "ò": "o4", "ū": "u1", "ú": "u2", "ǔ": "u3", "ù": "u4", "ǖ": "v1", "ǘ": "v2", "ǚ": "v3", "ǜ": "v4" };
  function normInput(s) {
    return String(s).toLowerCase().replace(/[\s'’·.-]/g, "").replace(/ü|u:/g, "v").replace(/ĭ/g, "ǐ").replace(/ă/g, "ǎ").replace(/ŏ/g, "ǒ").replace(/ĕ/g, "ě").replace(/ŭ/g, "ǔ");
  }
  // Сравнить ответ с правильным чтением по слогам: [{base, tone, okBase, okTone}]
  function checkPinyin(input, it) {
    const exp = it.syl.map(s => Z.sylInfo(s));
    let s = normInput(input);
    const marks = [...s].some(ch => MARKED[ch]);
    const out = [];
    for (const e of exp) {
      const b = e.base.replace(/ü/g, "v");
      // база слога (с меткой тона внутри, если пишут знаками)
      let k = 0, got = "", tone = null;
      while (k < s.length && got.length < b.length) {
        const ch = s[k];
        if (MARKED[ch]) { got += MARKED[ch][0]; tone = +MARKED[ch][1]; } else if (!/\d/.test(ch)) got += ch; else break;
        k++;
      }
      const okBase = got === b;
      if (/\d/.test(s[k] || "")) { tone = +s[k]; k++; }
      if (tone === 0) tone = 5;
      if (tone === null) tone = marks || /\d/.test(s) ? 5 : null;
      out.push({ e, okBase, tone, okTone: tone === e.tone });
      s = s.slice(k);
    }
    return { syl: out, rest: s, noTones: !marks && !/\d/.test(normInput(input)) };
  }
  function typeHTML(c) {
    const it = c.it, st0 = c.state, done = !!st0.res;
    let after = "";
    if (done) {
      const r = st0.res, ok = r.syl.every(x => x.okBase && x.okTone) && !r.rest;
      const marked = r.syl.map(x => `<span class="${x.okBase && x.okTone ? "ok" : "bad"}">${esc(Z.markTone(x.e.base, x.e.tone))}</span>`).join(" ");
      after = `<div class="tr-actions"><p class="verdict ${ok ? "ok" : "bad"}">${ok ? "Верно!" : r.noTones ? "Не хватает тонов." : "Есть ошибка."} Правильно: <span class="py">${marked}</span> ${sayBtn(it)}</p>` +
        `<button type="button" class="btn-go" data-tr-next data-focus>Дальше <kbd>Enter</kbd></button></div>`;
    }
    return `<div class="fcard"><p class="fc-q-label">Как это читается?</p><div class="fc-hz hz">${esc(it.h)}</div><p class="fc-ru">${esc(it.r)}</p>` +
      `<form class="type-form" data-tr-typeform><label class="vh" for="tr-type">Чтение с тонами</label><input id="tr-type" data-tr-type type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="nǐhǎo или ni3hao3" value="${esc(st0.val || "")}"${done ? " readonly" : ""}>` +
      (done ? "" : `<button class="btn-go" type="submit">Проверить</button>`) + `</form><p class="tr-keys">${pyText("Тоны пиши знаками (nǐhǎo) или цифрой после каждого слога (ni3hao3). Лёгкий тон — цифра 5 или без цифры (ma5, ma), ü можно заменить на v (nv3 = nǚ).")}</p></div>${after}`;
  }
  function checkType(val) {
    const c = cur();
    if (c.state.res || !val.trim()) return;
    const r = checkPinyin(val, c.it);
    c.state.val = val; c.state.res = r;
    const ok = r.syl.every(x => x.okBase && x.okTone) && !r.rest;
    const baseOk = r.syl.every(x => x.okBase) && !r.rest;
    answer(ok ? 3 : baseOk && !r.noTones ? 2 : 1);
    if (auto()) play(c.it);
    redraw();
  }
  // --- прописи ---
  function writeHTML(c) {
    const it = c.it, st0 = c.state;
    const prompt = it.kind === "k" ? `<p class="fc-prompt">ключ «${esc(it.rad.m)}»</p><p class="py">${esc(it.p)}${it.rad.nm ? ` · ${esc(it.rad.nm)}` : ""}</p>`
      : `<p class="fc-prompt">${esc(it.q)}</p><div class="fc-py"><span class="py">${esc(it.py)}</span>${sayBtn(it)}</div>`;
    let after = "";
    if (st0.res) {
      const r = st0.res;
      const msg = r.forgot && r.forgot.length
        ? `${r.forgot.length > 1 ? "Иероглифы" : "Иероглиф"} <span class="hz">${esc(r.forgot.join(" "))}</span> ты разобрал по контуру. Слово вернётся в конце — напишешь его целиком по памяти.`
        : `${r.g >= 3 ? "Отлично!" : r.g === 2 ? "Получилось, но с ошибками." : "Стоит повторить."} Ошибок: ${r.mistakes}${r.hints ? `, подсказок: ${r.hints}` : ""}.`;
      after = `<div class="tr-actions"><p class="verdict ${r.g >= 3 ? "ok" : "bad"}">${msg}</p>` +
        `<div class="fc-hz hz small-hz">${esc(it.h)}</div><button type="button" class="btn-go" data-tr-next data-focus>Дальше <kbd>пробел</kbd></button></div>`;
    }
    return `<div class="fcard write-card"><p class="fc-q-label">Напиши ${it.kind === "k" ? "ключ" : hzLen(it.h) > 1 ? "слово" : "иероглиф"}</p>${prompt}` +
      `<div class="write-box" data-tr-writebox></div></div>${after}`;
  }
  function runWrite() {
    const c = cur(), box = root.querySelector("[data-tr-writebox]");
    if (!box || c.state.res) {
      if (box && c.state.res) Z.loadWriter().then(() => {
        box.innerHTML = "";
        const cells = document.createElement("div"); cells.className = "strokes"; box.appendChild(cells);
        [...c.it.h].forEach(ch => { const d = document.createElement("div"); d.className = "stroke-cell"; cells.appendChild(d);
          window.HanziWriter.create(d, ch, { width: 120, height: 120, padding: 8, charDataLoader: Z.charData, showOutline: true, strokeColor: Z.cssv("--ink"), outlineColor: Z.cssv("--rule"), radicalColor: Z.cssv("--seal") }).animateCharacter(); });
      });
      return;
    }
    const token = (c.state.token = (c.state.token || 0) + 1);
    const outline = opt("outline") === "on";   // прежнее значение «auto» считается «по памяти»
    Z.practice(c.it.h, box, { outline, forgetBtn: !outline }).then(r => {
      if (!S || cur() !== c || c.state.token !== token || c.state.res) return;
      const n = hzLen(c.it.h), m = r.mistakes / n;
      // забытый иероглиф (кнопка «Не помню») — карточка как «снова»: вернётся в конце сессии целиком
      let g = r.forgot.length || r.hints > 0 || m > 3 ? 1 : m > 1 ? 2 : outline ? 3 : (m === 0 ? 4 : 3);
      c.state.res = { mistakes: r.mistakes, hints: r.hints, g, forgot: r.forgot };
      answer(g);
      redraw();
    });
  }
  // --- итог ---
  function resultHTML() {
    const n = S.res.length, ok = S.res.filter(r => r.g > 1).length;
    const sec = Math.round(((S.t1 || Date.now()) - S.t0) / 1000);
    const wrong = [...new Map(S.wrong.map(it => [it.id, it])).values()];
    const soon = S.res.map(r => st(r.it.id, S.sk)).filter(Boolean).map(s => s.due).sort((a, b) => a - b)[0];
    return `<div class="tr-session tr-result"><h2 class="tr-h">Готово</h2>` +
      `<div class="tr-summary">${[[n, Z.plural(n, "карточка", "карточки", "карточек")], [n ? Math.round(ok / n * 100) + "%" : "—", "с первого раза"], [Math.max(1, Math.round(sec / 60)) + " мин", "заняло"]]
        .map(([v, t]) => `<div class="tr-stat"><span class="v">${v}</span><span class="t">${t}</span></div>`).join("")}</div>` +
      (wrong.length ? `<h3 class="tr-h3">Ошибки — загляни в карточки:</h3><div class="chips">${wrong.map(it => `<a class="chip" href="${it.kind === "k" ? "#k=" + it.rad.n : Z.href(it.h)}"><span class="hz">${esc(it.h)}</span><span class="py">${esc(it.py)}</span></a>`).join("")}</div>` : `<p class="verdict ok">Без единой ошибки!</p>`) +
      (soon ? `<p class="tr-hint">Ближайшее повторение — через ${fmtIv((soon - Date.now()) / DAY)}.</p>` : "") +
      `<div class="btn-row tr-end">${wrong.length ? `<button type="button" class="btn-go" data-tr-again>Повторить ошибки</button>` : ""}<button type="button" class="btn" data-tr-stop data-focus>К тренажёру</button></div></div>`;
  }
  function againWrong() {
    const wrong = [...new Map(S.wrong.map(it => [it.id, it])).values()];
    const keep = { e: S.e, d: S.d, mode: S.mode, sk: S.sk };
    logDay().sec += Math.round(((S.t1 || Date.now()) - S.t0) / 1000);
    S = Object.assign(keep, { q: shuffle(wrong).map(it => ({ it, first: false })), i: 0, res: [], wrong: [], t0: Date.now() });
    beginCard(); redraw();
  }

  // ================= собери фразу =================
  function segment(text) {
    const out = [], chars = [...text];
    for (let k = 0; k < chars.length;) {
      if (!Z.isHan(chars[k])) { out.push({ t: chars[k], p: true }); k++; continue; }
      let hit = chars[k];
      for (let L = Math.min(Z.maxLen, chars.length - k); L >= 2; L--) {
        const s = chars.slice(k, k + L).join("");
        if (Z.byH.has(s)) { hit = s; break; }
      }
      out.push({ t: hit });
      k += [...hit].length;
    }
    return out;
  }
  function sentencePool(d) {
    const seen = new Set(), list = [];
    d.items.forEach(it => (it.ex || []).forEach(([zh, ru]) => {
      if (seen.has(zh) || !ru) return;
      const toks = segment(zh).filter(x => !x.p);
      if (toks.length < 3 || toks.length > 9) return;
      seen.add(zh); list.push({ zh, ru, it });
    }));
    return list;
  }
  function startBuild(d) {
    const pool = sentencePool(d);
    if (!pool.length) return;
    const qs = pick(pool, +opt("size")).map(x => {
      const toks = segment(x.zh);
      const tiles = toks.filter(t => !t.p).map(t => t.t);
      const tail = toks.length && toks[toks.length - 1].p ? toks[toks.length - 1].t : "";
      const extra = pick(words().filter(w => !tiles.includes(w.h) && hzLen(w.h) <= 2).map(w => w.h), 2);
      return Object.assign(x, { tiles, tail, bank: shuffle(tiles.concat(extra).map((t, k) => ({ t, k }))), sel: [] });
    });
    S = { build: true, qs, i: 0, ok: 0, t0: Date.now(), e: exById("build"), d };
    redraw(); toTop();
  }
  // ---------- фразы из правил: строки «ex: 中文 = перевод», таблицы с колонкой «Перевод», «中文 — «перевод»» ----------
  let RULE_SENT = null;
  // Фразы из правил для тренировки «собери фразу».
  // Целые предложения (с 。？！) идут и в общее упражнение; короткие словосочетания из таблиц и примеров
  // вида «有点儿贵 — дороговато» — только в тренировку отдельного правила, если предложений в нём мало.
  let RULE_PHR = null;
  function ruleScan() {
    RULE_SENT = []; RULE_PHR = [];
    const CJ = /[\u4e00-\u9fff]/, RU = /[А-Яа-яЁё]|\d+:\d\d/, clean = t => t.replace(/\*\*/g, "").trim();
    const add = (r, zh, ru) => {
      zh = clean(zh); ru = clean(ru);
      if (!/[。？！]$/.test(zh)) return addP(r, zh, ru);
      if (/[×\/…]/.test(zh) || !ru) return;    // только целые предложения
      const toks = segment(zh).filter(x => !x.p);
      if (toks.length < 3 || toks.length > 10) return;
      if (!RULE_SENT.some(x => x.zh === zh)) RULE_SENT.push({ zh, ru, rule: r });
    };
    const addP = (r, zh, ru) => {
      zh = clean(zh).replace(/[。！]$/, ""); ru = clean(ru).replace(/[.;,]$/, "");
      if (!zh || !/^[\u4e00-\u9fff，？]+$/.test(zh) || !RU.test(ru)) return;
      const toks = segment(zh).filter(x => !x.p);
      if (toks.length < 2 || toks.length > 8) return;
      if (!RULE_PHR.some(x => x.zh === zh && x.rule === r) && !RULE_SENT.some(x => x.zh === zh)) RULE_PHR.push({ zh, ru, rule: r });
    };
    (window.RULES || []).forEach(r => {
      let head = null;
      String(r.body || "").split("\n").forEach(line => {
        let m;
        if ((m = line.match(/^ex:\s*(.+?)\s*=\s*(.+)$/))) {
          const zs = m[1].split(/\s*—\s*/), rs = m[2].split(/\s*—\s*/);
          if (zs.length === rs.length) zs.forEach((z, k) => add(r, z, rs[k])); else add(r, zs[0], m[2]);
          return;
        }
        if (line.startsWith("tone:")) return;
        if (line.startsWith("|")) {
          const cells = line.trim().replace(/^\||\|$/g, "").split("|").map(c => c.trim());
          if (!cells.some(c => CJ.test(c))) { head = cells; return; }
          if (head && head.includes("Перевод")) {
            const ti = head.indexOf("Перевод");
            const zhs = cells.filter((c, i) => i !== ti && c !== "—" && CJ.test(c));
            if (zhs.length === 1 && zhs[0].includes(" / ")) zhs[0].split(/\s*\/\s*/).forEach(z => add(r, z, cells[ti] || ""));
            else add(r, zhs.join(""), cells[ti] || "");
          } else {
            cells.forEach(c => { const mm = c.match(/^([^А-Яа-яЁё]+[。？！])\s+([А-Яа-яЁё].+)$/); if (mm) add(r, mm[1], mm[2]); });
            // строка «иероглифы | перевод или время»: первая клетка только из иероглифов
            const zi = cells.findIndex(c => /^[\u4e00-\u9fff，？。 ]+$/.test(c)), ri = cells.findIndex((c, i) => i !== zi && RU.test(c) && !CJ.test(c));
            if (zi >= 0 && ri >= 0) addP(r, cells[zi], cells[ri].split(/\s*[,(]\s*/)[0]);
          }
          cells.forEach(c => inlineP(r, c));
          return;
        }
        head = null;
        const re = /([\u4e00-\u9fff][\u4e00-\u9fff，、0-9]*[。？！])\s*—\s*«([^»]+)»/g;
        while ((m = re.exec(line))) add(r, m[1], m[2]);
        inlineP(r, line);
      });
    });
    function inlineP(r, line) {   // «好极了 — отлично», «两个人 — два человека»
      const re = /(^|[^×\u4e00-\u9fff])([\u4e00-\u9fff]{2,}[？]?)\s+—\s+([^—;:]+?)(?=,\s|\.\s|;|\.$|$)/g;
      let m;
      while ((m = re.exec(line))) addP(r, m[2], m[3]);
    }
  }
  function ruleSentences(id) {
    if (!RULE_SENT) ruleScan();
    if (!id) return RULE_SENT;
    const s = RULE_SENT.filter(x => x.rule.id === id);
    return s.length >= 5 ? s : s.concat(RULE_PHR.filter(x => x.rule.id === id)).slice(0, Math.max(s.length, 12));
  }
  // ---------- правила тонов: «как это звучит на самом деле?» ----------
  const TM = { a: "āáǎà", e: "ēéěè", i: "īíǐì", o: "ōóǒò", u: "ūúǔù", ü: "ǖǘǚǜ" };
  const toneOf = ch => { for (const b in TM) { const k = TM[b].indexOf(ch); if (k >= 0) return [b, k + 1]; } return null; };
  function ruleTones(id) {
    const r = (window.RULES || []).find(x => x.id === id);
    if (!r) return [];
    return String(r.body || "").split("\n").map(l => l.match(/^tone:\s*(.+?)\s*\|\s*(.+?)\s*\|\s*(.+?)\s*$/)).filter(Boolean)
      .map(m => ({ hz: m[1], wr: m[2], sp: m[3], rule: r }));
  }
  function startRuleTone(id) {
    const pool = ruleTones(id);
    const qs = shuffle(pool.slice()).map(x => {
      // третий вариант — изменившийся слог с другим тоном (не как пишется и не как звучит)
      const w = [...x.wr], sp = [...x.sp];
      const alt = sp.map((ch, i) => {
        const a = toneOf(ch), b = toneOf(w[i] || "");
        if (!a || !b || ch === w[i]) return ch;
        const t = [4, 1, 3, 2].find(n => n !== a[1] && n !== b[1]);
        return TM[a[0]][t - 1];
      }).join("");
      const opts = shuffle([...new Set([x.sp, x.wr, alt])]);
      return Object.assign({}, x, { opts, pick: null });
    });
    S = { build: true, rt: true, rule: id, qs, i: 0, ok: 0, t0: Date.now(), e: exById("rbuild"), d: { t: pool[0].rule.title } };
    redraw(); toTop();
  }
  function toneHTML() {
    const top = (i, n) => `<div class="tr-top"><button type="button" class="btn" data-tr-stop>✕ Завершить</button><div class="tr-progress"><i style="width:${i / n * 100}%"></i></div><span class="tr-count">${Math.min(i + 1, n)} / ${n}</span></div>`;
    if (S.i >= S.qs.length) {
      return `<div class="tr-session tr-result"><h2 class="tr-h">Готово</h2><div class="tr-summary"><div class="tr-stat"><span class="v">${S.ok} / ${S.qs.length}</span><span class="t">верно</span></div></div>` +
        `<div class="btn-row tr-end"><button type="button" class="btn-go" data-tr-build-again>Ещё раз</button><button type="button" class="btn" data-tr-stop data-focus>К тренажёру</button></div></div>`;
    }
    const q = S.qs[S.i], done = q.pick != null, ok = q.opts[q.pick] === q.sp;
    const btns = q.opts.map((o, k) => {
      const cls = done ? (o === q.sp ? " right" : k === q.pick ? " wrong" : "") : "";
      return `<button type="button" class="opt${cls}" data-tr-rt-pick="${k}"${done ? " disabled" : ""}><kbd>${k + 1}</kbd><span class="py opt-tone">${esc(o)}</span></button>`;
    }).join("");
    const after = done
      ? `<div class="tr-actions"><p class="verdict ${ok ? "ok" : "bad"}">${ok ? "Верно!" : "Не совсем."} Пишется <span class="py">${esc(q.wr)}</span>, а звучит <span class="py">${esc(q.sp)}</span>.</p>` +
        `<p class="tr-hint">Правило: <a href="#r=${esc(q.rule.id)}">${esc(q.rule.title)}</a></p>` +
        `<button type="button" class="btn-go" data-tr-build-next data-focus>Дальше <kbd>пробел</kbd></button></div>` : "";
    return `<div class="tr-session" data-mode="rtone"><p class="tr-kicker">Как звучит · ${esc(S.d.t)}</p>${top(S.i, S.qs.length)}` +
      `<div class="fcard"><p class="fc-q-label">Как это произносят на самом деле?</p><p class="fc-prompt hz big-zh">${esc(q.hz)}</p>` +
      `<p class="muted small">В словаре пишется: <span class="py">${esc(q.wr)}</span></p></div><div class="opts opts-3">${btns}</div>${after}</div>`;
  }
  // ---------- чэнъюи: три вида вопросов ----------
  const CYL = () => window.CHENGYU || [];
  function startCy() {
    const all = CYL();
    if (all.length < 4) return;
    const n = Math.min(+opt("size") || 10, all.length);
    const pick = (arr, k, not) => shuffle(arr.filter(x => !not.includes(x))).slice(0, k);
    const qs = shuffle(all.slice()).slice(0, n).map((c, i) => {
      const kind = ["mean", "gap", "back"][i % 3];
      const others = pick(all, 3, [c]);
      if (kind === "gap") {
        const chars = [...c.h], k = Math.floor(Math.random() * 4), right = chars[k];
        const pool = [...new Set(all.flatMap(x => [...x.h]))].filter(ch => !c.h.includes(ch));
        const opts = shuffle([right, ...shuffle(pool).slice(0, 3)]);
        return { c, kind, k, opts, ans: right, pick: null };
      }
      const opts = shuffle([c, ...others]).map(x => kind === "mean" ? x.r : x.h);
      return { c, kind, opts, ans: kind === "mean" ? c.r : c.h, pick: null };
    });
    S = { build: true, cy: true, qs, i: 0, ok: 0, t0: Date.now(), e: exById("cy"), d: { t: "Чэнъюи" } };
    redraw(); toTop();
  }
  function cyHTML() {
    const top = (i, n) => `<div class="tr-top"><button type="button" class="btn" data-tr-stop>✕ Завершить</button><div class="tr-progress"><i style="width:${i / n * 100}%"></i></div><span class="tr-count">${Math.min(i + 1, n)} / ${n}</span></div>`;
    if (S.i >= S.qs.length) {
      const bad = S.qs.filter(q => q.opts[q.pick] !== q.ans);
      return `<div class="tr-session tr-result"><h2 class="tr-h">Готово</h2><div class="tr-summary"><div class="tr-stat"><span class="v">${S.ok} / ${S.qs.length}</span><span class="t">верно</span></div></div>` +
        (bad.length ? `<p class="tr-h small">Стоит повторить:</p><ul class="cy-redo">${bad.map(q => `<li><a class="hz" href="#w=${encodeURIComponent(q.c.h)}">${esc(q.c.h)}</a> <span class="py">${esc(q.c.p)}</span> — ${esc(q.c.r)}</li>`).join("")}</ul>` : "") +
        `<div class="btn-row tr-end"><button type="button" class="btn-go" data-tr-build-again>Ещё раз</button><button type="button" class="btn" data-tr-stop data-focus>К тренажёру</button></div></div>`;
    }
    const q = S.qs[S.i], c = q.c, done = q.pick != null, ok = done && q.opts[q.pick] === q.ans;
    let prompt;
    if (q.kind === "mean") prompt = `<p class="fc-q-label">Что значит этот чэнъюй?</p><p class="fc-prompt hz big-zh">${esc(c.h)}</p>${done ? `<p class="py">${esc(c.p)}</p>` : ""}`;
    else if (q.kind === "gap") prompt = `<p class="fc-q-label">Какого иероглифа не хватает?</p><p class="fc-prompt hz big-zh">${[...c.h].map((ch, k) => k === q.k ? (done ? `<span class="cy-gap-f">${esc(ch)}</span>` : `<span class="cy-gap">？</span>`) : esc(ch)).join("")}</p><p class="muted">${esc(c.r)}</p>`;
    else prompt = `<p class="fc-q-label">Какой чэнъюй значит:</p><p class="fc-prompt">${esc(c.r)}</p>`;
    const btns = q.opts.map((o, k) => {
      const cls = done ? (o === q.ans ? " right" : k === q.pick ? " wrong" : "") : "";
      const lab = q.kind === "mean" ? `<span class="opt-ru">${esc(o)}</span>` : `<span class="hz opt-hz">${esc(o)}</span>`;
      return `<button type="button" class="opt${cls}" data-tr-cy-pick="${k}"${done ? " disabled" : ""}><kbd>${k + 1}</kbd>${lab}</button>`;
    }).join("");
    const after = done
      ? `<div class="tr-actions"><p class="verdict ${ok ? "ok" : "bad"}">${ok ? "Верно!" : "Не совсем."} <span class="hz">${esc(c.h)}</span> <span class="py">${esc(c.p)}</span> ` +
        (Z.hasAudio(c.h, c.p) ? `<button type="button" class="say-mini" data-say="${esc(c.h)}" data-py="${esc(c.p)}" aria-label="Послушать" title="Послушать">${Z.ICON_SOUND}</button>` : "") + ` — ${esc(c.r)}.</p>` +
        (c.lit ? `<p class="tr-hint">Дословно: ${esc(c.lit)}. <a href="#w=${encodeURIComponent(c.h)}">История и разбор</a></p>` : "") +
        `<button type="button" class="btn-go" data-tr-build-next data-focus>Дальше <kbd>пробел</kbd></button></div>` : "";
    return `<div class="tr-session" data-mode="cy"><p class="tr-kicker">Чэнъюи</p>${top(S.i, S.qs.length)}<div class="fcard">${prompt}</div>` +
      `<div class="opts${q.kind === "mean" ? " opts-ru" : ""}">${btns}</div>${after}</div>`;
  }
  function startRuleBuild(id) {
    const pool = ruleSentences(id);
    if (!pool.length) return;
    const qs = pick(pool, Math.min(pool.length, +opt("size") || 10)).map(x => {
      const toks = segment(x.zh);
      const tiles = toks.filter(t => !t.p).map(t => t.t);
      const tail = toks.length && toks[toks.length - 1].p ? toks[toks.length - 1].t : "";
      const extra = pick(words().filter(w => !tiles.includes(w.h) && hzLen(w.h) <= 2).map(w => w.h), 2);
      return Object.assign({}, x, { tiles, tail, bank: shuffle(tiles.concat(extra).map((t, k) => ({ t, k }))), sel: [] });
    });
    const r = id && pool[0].rule;
    S = { build: true, rb: true, rule: id, qs, i: 0, ok: 0, t0: Date.now(), e: exById("rbuild"), d: { t: r ? r.title : "фразы из правил" } };
    redraw(); toTop();
  }
  function buildHTML() {
    const top = (i, n) => `<div class="tr-top"><button type="button" class="btn" data-tr-stop>✕ Завершить</button><div class="tr-progress"><i style="width:${i / n * 100}%"></i></div><span class="tr-count">${Math.min(i + 1, n)} / ${n}</span></div>`;
    if (S.i >= S.qs.length) {
      return `<div class="tr-session tr-result"><h2 class="tr-h">Готово</h2><div class="tr-summary"><div class="tr-stat"><span class="v">${S.ok} / ${S.qs.length}</span><span class="t">фраз собрано верно</span></div></div>` +
        `<div class="btn-row tr-end"><button type="button" class="btn-go" data-tr-build-again>Ещё фразы</button><button type="button" class="btn" data-tr-stop data-focus>К тренажёру</button></div></div>`;
    }
    const q = S.qs[S.i], done = q.checked != null;
    const tileOn = (k, j) => `<button type="button" class="tile on" data-tr-untile="${j}"${done ? " disabled" : ""}><span class="hz">${esc(q.bank[k].t)}</span></button>`;
    // знак в конце фразы (。？！) приклеен к последнему слову, чтобы не переносился отдельно
    const line = q.sel.map((k, j) => j < q.sel.length - 1 ? tileOn(k, j)
      : `<span class="tile-last">${tileOn(k, j)}${q.tail ? `<span class="hz build-tail">${esc(q.tail)}</span>` : ""}</span>`).join("");
    const bank = q.bank.map((b, k) => `<button type="button" class="tile${q.sel.includes(k) ? " used" : ""}" data-tr-tile="${k}"${done || q.sel.includes(k) ? " disabled" : ""}><span class="hz">${esc(b.t)}</span></button>`).join("");
    const after = done
      ? `<div class="tr-actions"><p class="verdict ${q.checked ? "ok" : "bad"}">${q.checked ? "Верно!" : "Не совсем. Правильно:"} <span class="hz big-zh">${esc(q.zh)}</span></p>` +
        (q.rule ? `<p class="tr-hint">Правило: <a href="#r=${esc(q.rule.id)}">${esc(q.rule.title)}</a></p>` : "") +
        `<button type="button" class="btn-go" data-tr-build-next data-focus>Дальше <kbd>пробел</kbd></button></div>`
      : `<div class="tr-actions"><button type="button" class="btn-go" data-tr-build-check${q.sel.length ? "" : " disabled"}>Проверить</button></div>`;
    return `<div class="tr-session" data-mode="build"><p class="tr-kicker">Собери фразу · ${esc(S.d.t)}</p>${top(S.i, S.qs.length)}` +
      `<div class="fcard"><p class="fc-q-label">Переведи на китайский</p><p class="fc-prompt">${esc(q.ru)}</p>` +
      `<div class="build-line${done ? (q.checked ? " ok" : " bad") : ""}" aria-label="Твоя фраза">${line || `<span class="muted small">Нажимай на слова ниже по порядку</span>`}</div>` +
      `<div class="build-bank">${bank}</div><p class="tr-keys">В наборе есть два лишних слова.</p></div>${after}</div>`;
  }
  function buildCheck() {
    const q = S.qs[S.i];
    const got = q.sel.map(k => q.bank[k].t).join("");
    q.checked = got === q.tiles.join("");
    if (q.checked) S.ok++;
    const L = logDay(); L.n++; if (q.checked) L.ok++; save();
    redraw();
  }

  // ================= пробный тест HSK 1: настоящие варианты (js/exam.js) =================
  const examList = () => (window.ZEXAM ? window.ZEXAM.tests() : []);
  function examPickHTML() {
    const list = examList(), cur = opt("hskVar") || (list[0] && list[0].id) || "rand";
    const best = v => { const r = db.tests.filter(t => (t.v || "rand") === v); return r.length ? Math.max(...r.map(t => t.score)) : null; };
    const card = (id, t, d) => {
      const b = best(id);
      return `<button type="button" class="deck x-var${id === cur ? " on" : ""}" data-tr-var="${esc(id)}" aria-pressed="${id === cur}">` +
        `<span class="deck-t">${esc(t)}</span><span class="deck-n">${b === null ? d : `лучший ${b}${b >= 120 ? " ✓" : ""}${window.ZEXAM && window.ZEXAM.lowq(id) ? " · запись глуховатая" : ""}`}</span></button>`;
    };
    const old = list.filter(x => x.fmt !== 3), own = list.filter(x => x.fmt === 3 && x.dur > 0);   // без записи вариант ещё не готов
    return `<section class="tr-step"><h2 class="tr-h">Вариант</h2>` +
      `<h3 class="tr-h3 x-fmt-h">Официальные, формат HSK 2.0</h3><div class="decks">` +
      (old.length ? card("mix", "Случайный", "задания из разных вариантов") : "") +
      old.map(x => card(x.id, x.id === "H10000" ? "Образец H10000" : "Вариант " + x.id, window.ZEXAM.lowq(x.id) ? "не пройден · запись глуховатая" : "не пройден")).join("") +
      card("rand", "Быстрый, из словаря", "без картинок") + `</div>` +
      `<p class="tr-hint">Официальные пробные тесты HSK 1 (Hanban / Chinese Testing International), материалы с сайта <a href="https://studychinese.ru/hsk/1/" target="_blank" rel="noopener">studychinese.ru</a>.</p>` +
      (own.length ? `<h3 class="tr-h3 x-fmt-h">Новый формат HSK 3.0</h3><div class="decks">` +
        own.map(x => card(x.id, "Свой вариант " + x.id, "не пройден")).join("") + `</div>` : "") +
      // HSK 3.0: полных официальных вариантов пока нет — только свой вариант по их структуре и официальная онлайн-демоверсия
      `<div class="x-note"><p><b>Официальных вариантов нового HSK 3.0 (стандарт 2026 года) пока не опубликовано</b> — экзаменационный центр выложил только образцы отдельных заданий и онлайн-демоверсию. ` +
      `${own.length ? "Варианты в формате 3.0 здесь — свои: составлены по структуре официального HSK 1 на словах HSK 1, озвучены моделью синтеза речи, а не человеком, а картинки к ним сгенерированы нейросетью. Речь модели может показаться слегка быстрой — замедлить её без потери качества, к сожалению, нельзя. " : ""}Как только появятся настоящие варианты 3.0, они будут здесь.</p>` +
      `<p><a href="https://hsk3demo-intl.chinesetest.cn/?p=9999903" target="_blank" rel="noopener">Официальная демоверсия HSK 3.0</a> на сайте Chinese Testing International ` +
      `<span class="muted">(у некоторых открывается не сразу или только с компьютера)</span></p></div>` +
      (cur === "rand" ? `<p class="tr-hint">Упрощённый тест из слов словаря: без картинок и диалогов, без таймера.</p>`
        : `<label class="x-strict"><input type="checkbox" data-tr-strict${opt("hskStrict") === "true" ? " checked" : ""}> Как на экзамене: запись без паузы и перемотки</label>`) +
      `</section>`;
  }
  function startExam() {
    const id = opt("hskVar") || (examList()[0] && examList()[0].id) || "rand";
    if (id !== "mix" && !examList().some(x => x.id === id)) return startHsk();
    S = { exam: true };
    window.ZEXAM.start(id, { strict: opt("hskStrict") === "true", py: opt("hskPy") !== "false" }, {
      redraw, toTop, plural: Z.plural, topOffset: () => (Z.topOffset ? Z.topOffset() : 0),
      href: Z.href, hasWord: h => Z.byH.has(h),
      gloss: h => { const l = Z.byH.get(h); return l ? l[0].r.split(/[;；]/)[0].replace(/\s*\([^)]*\)/g, "").trim() : ""; }, setPy: v => setOpt("hskPy", String(v)),
      stop: () => { S = null; Z.render(); toTop(); },
      saveTest: (rec, ok) => { db.tests.push(rec); const L = logDay(); L.n += 40; L.ok += ok; L.sec += rec.sec; save(); }
    });
    redraw(); toTop();
  }

  // ================= быстрый тест из словаря =================
  // 40 заданий: аудирование (20) и чтение (20), по 5 баллов; ответы проверяются в конце, как на экзамене.
  function startHsk() {
    const hsk = words().filter(it => it.lvl === 1);
    const aud = hsk.filter(it => Z.hasAudio(it.h, it.p));
    const used = new Set();
    const take = (pool, n, f) => pick(pool.filter(it => !used.has(it.id) && (!f || f(it))), n).map(it => { used.add(it.id); return it; });
    const opts4 = (it, pool, sameLen) => {
      const p = pool.filter(x => x.h !== it.h && x.q !== it.q && (!sameLen || hzLen(x.h) === hzLen(it.h)));
      const same = p.filter(x => [...x.cats].some(c => it.cats.has(c)));
      let c = pick(same, 3);
      if (c.length < 3) c = c.concat(pick(p.filter(x => !c.includes(x)), 3 - c.length));
      return shuffle([it].concat(c));
    };
    // в пропуск: слова другой части речи, чтобы подходил только один ответ
    const posOf = it => new Set([...it.cats].map(c => Z.subInfo[c] && Z.subInfo[c].pos.id).filter(Boolean));
    const optsGap = (it, pool) => {
      const mine = posOf(it);
      const p = pool.filter(x => x.h !== it.h && x.q !== it.q && hzLen(x.h) === hzLen(it.h));
      const other = mine.size ? p.filter(x => { const ps = posOf(x); return ps.size && ![...ps].some(q => mine.has(q)); }) : p;
      let c = pick(other, 3);
      if (c.length < 3) c = c.concat(pick(p.filter(x => !c.includes(x)), 3 - c.length));
      return shuffle([it].concat(c));
    };
    const tf = it => { const right = Math.random() < 0.5; const other = pick(hsk.filter(x => x.h !== it.h && x.q !== it.q), 1)[0]; return { right, shown: right ? it.q : other.q }; };
    const qs = [];
    take(aud, 5).forEach(it => { const t = tf(it); qs.push({ sec: "li", part: "Аудирование, часть 1", kind: "tf-aud", it, shown: t.shown, ans: t.right ? 0 : 1, opts: ["Верно", "Неверно"] }); });
    take(aud, 10).forEach(it => { const o = opts4(it, aud, true); qs.push({ sec: "li", part: "Аудирование, часть 2", kind: "aud-hz", it, opts: o, ans: o.indexOf(it) }); });
    take(aud, 5).forEach(it => { const o = opts4(it, hsk, false); qs.push({ sec: "li", part: "Аудирование, часть 3", kind: "aud-ru", it, opts: o, ans: o.indexOf(it) }); });
    take(hsk, 5).forEach(it => { const t = tf(it); qs.push({ sec: "re", part: "Чтение, часть 1", kind: "tf-hz", it, shown: t.shown, ans: t.right ? 0 : 1, opts: ["Верно", "Неверно"] }); });
    take(hsk, 5).forEach(it => { const o = opts4(it, hsk, true); qs.push({ sec: "re", part: "Чтение, часть 2", kind: "py-hz", it, opts: o, ans: o.indexOf(it) }); });
    // предложения с пропуском: примеры слов HSK 1, где слово стоит в тексте
    const gaps = shuffle(hsk.flatMap(it => (it.ex || []).filter(([zh]) => zh.length <= 16 && segment(zh).some(x => x.t === it.h)).map(([zh, ru]) => ({ it, zh, ru }))));
    const usedZh = new Set();
    for (const g of gaps) {
      if (qs.filter(q => q.kind === "gap").length >= 10) break;
      if (usedZh.has(g.zh) || used.has(g.it.id)) continue;
      usedZh.add(g.zh); used.add(g.it.id);
      const o = optsGap(g.it, hsk);
      qs.push({ sec: "re", part: "Чтение, часть 3", kind: "gap", it: g.it, zh: g.zh, ru: g.ru, opts: o, ans: o.indexOf(g.it) });
    }
    while (qs.length < 40) { const it = take(hsk, 1)[0]; if (!it) break; const o = opts4(it, hsk, false); qs.push({ sec: "re", part: "Чтение, часть 3", kind: "hz-ru", it, opts: o, ans: o.indexOf(it) }); }
    S = { hsk: true, qs, i: 0, picks: qs.map(() => null), t0: Date.now() };
    S.after = hskAfter;
    redraw(); toTop();
  }
  function hskAfter() {
    if (!S || !S.hsk || S.finished) return;
    const q = S.qs[S.i];
    if (q && q.kind.includes("aud") && !q.played) { q.played = true; Z.say(q.it.h, q.it.p); }
  }
  function hskHTML() {
    if (S.finished) return hskResultHTML();
    const q = S.qs[S.i], n = S.qs.length, pk = S.picks[S.i];
    S.after = hskAfter;
    let body = "";
    const play = `<button type="button" class="big-play" data-say="${esc(q.it.h)}" data-py="${esc(q.it.p)}" aria-label="Послушать">${Z.ICON_SOUND}<span>Послушать</span></button>`;
    if (q.kind === "tf-aud") body = `<p class="fc-q-label">Совпадает ли перевод с тем, что прозвучало?</p>${play}<p class="fc-prompt">${esc(q.shown)}</p>`;
    else if (q.kind === "aud-hz") body = `<p class="fc-q-label">Какое слово прозвучало?</p>${play}`;
    else if (q.kind === "aud-ru") body = `<p class="fc-q-label">Что значит слово, которое прозвучало?</p>${play}`;
    else if (q.kind === "tf-hz") body = `<p class="fc-q-label">Верный ли перевод?</p><div class="fc-hz hz">${esc(q.it.h)}</div><p class="fc-prompt">${esc(q.shown)}</p>`;
    else if (q.kind === "py-hz") body = `<p class="fc-q-label">Какими иероглифами пишется?</p><p class="fc-prompt py big-py">${esc(q.it.py)}</p>`;
    else if (q.kind === "gap") body = `<p class="fc-q-label">Какое слово пропущено?</p><p class="hz big-zh">${gapHTML(q.zh, q.it.h)}</p><p class="muted">${esc(q.ru)}</p>`;
    else body = `<p class="fc-q-label">Выбери перевод</p><div class="fc-hz hz">${esc(q.it.h)}</div>`;
    const label = o => typeof o === "string" ? esc(o) : (q.kind === "aud-ru" || q.kind === "hz-ru") ? `<span class="opt-ru">${esc(o.q)}</span>` : `<span class="hz opt-hz">${esc(o.h)}</span>`;
    const opts = q.opts.map((o, k) => `<button type="button" class="opt${pk === k ? " chosen" : ""}" data-tr-hsk-pick="${k}"><kbd>${k + 1}</kbd>${label(o)}</button>`).join("");
    const mins = Math.floor((Date.now() - S.t0) / 60000);
    return `<div class="tr-session" data-mode="hsk"><p class="tr-kicker">Быстрый тест из словаря · ${esc(q.part)}${mins ? ` · <span class="nw">идёт ${mins} мин</span>` : ""}</p>` +
      `<div class="tr-top"><button type="button" class="btn" data-tr-stop>✕ Выйти</button><div class="tr-progress"><i style="width:${S.picks.filter(p => p != null).length / n * 100}%"></i></div><span class="tr-count">${S.i + 1} / ${n}</span></div>` +
      `<div class="fcard">${body}</div><div class="opts${typeof q.opts[0] !== "string" && (q.kind === "aud-ru" || q.kind === "hz-ru") ? " opts-ru" : ""}${typeof q.opts[0] === "string" ? " opts-tf" : ""}">${opts}</div>` +
      `<div class="tr-actions btn-row"><button type="button" class="btn" data-tr-hsk-prev${S.i ? "" : " disabled"}>← Назад</button>` +
      (S.i < n - 1 ? `<button type="button" class="btn-go" data-tr-hsk-next${pk == null ? "" : " data-focus"}>Дальше →</button>` : `<button type="button" class="btn-go" data-tr-hsk-finish>Закончить тест</button>`) +
      `</div><p class="tr-keys">Ответы проверяются в конце, как на экзамене. Пропущенные вопросы можно оставить пустыми.</p></div>`;
  }
  // Фраза с пропуском: скобки (　) держатся вместе с соседним иероглифом и знаком после них
  function gapHTML(zh, h) {
    const k = zh.indexOf(h);
    if (k < 0) return esc(zh);
    const pre = zh.slice(0, k), post = zh.slice(k + h.length), punct = (post.match(/^[，。？！、；：,.?!]+/) || [""])[0];
    return esc(pre.slice(0, -1)) + `<span class="nw">${esc(pre.slice(-1))}（　）${esc(punct)}</span>` + esc(post.slice(punct.length));
  }
  function hskFinish() {
    const missing = S.picks.filter(p => p == null).length;
    if (missing && !S._sure) { zAsk({ text: `Без ответа ${missing} ${Z.plural(missing, "вопрос", "вопроса", "вопросов")}. Закончить тест?`, ok: "Закончить", cancel: "Вернуться" }).then(y => { if (y && S) { S._sure = true; hskFinish(); } }); return; }
    S.finished = true; S.t1 = Date.now();
    const pts = sec => S.qs.reduce((a, q, k) => a + (q.sec === sec && S.picks[k] === q.ans ? 5 : 0), 0);
    const li = pts("li"), re = pts("re");
    S.score = { li, re, score: li + re };
    db.tests.push({ t: Date.now(), score: li + re, li, re, sec: Math.round((S.t1 - S.t0) / 1000) });
    const L = logDay(); L.n += S.qs.length; L.ok += S.qs.filter((q, k) => S.picks[k] === q.ans).length; L.sec += Math.round((S.t1 - S.t0) / 1000);
    save();
    redraw();
  }
  function hskResultHTML() {
    const { li, re, score } = S.score, pass = score >= 120;
    const wrong = S.qs.map((q, k) => ({ q, p: S.picks[k] })).filter(x => x.p !== x.q.ans);
    const ans = (q, k) => k == null ? "нет ответа" : typeof q.opts[k] === "string" ? q.opts[k] : (q.kind === "aud-ru" || q.kind === "hz-ru") ? q.opts[k].r : q.opts[k].h;
    return `<div class="tr-session tr-result"><h2 class="tr-h">Результат: ${score} из 200 — ${pass ? "зачёт" : "пока не зачёт"}</h2>` +
      `<div class="tr-summary"><div class="tr-stat"><span class="v">${li}</span><span class="t">аудирование из 100</span></div><div class="tr-stat"><span class="v">${re}</span><span class="t">чтение из 100</span></div>` +
      `<div class="tr-stat"><span class="v">${Math.max(1, Math.round((S.t1 - S.t0) / 60000))} мин</span><span class="t">заняло</span></div></div>` +
      `<p class="tr-hint">Зачёт — от 120 баллов, как на экзамене HSK 1 в формате 40 вопросов. Формат упрощён: без картинок и диалогов, только слова и фразы из словаря.</p>` +
      (wrong.length ? `<h3 class="tr-h3">Ошибки (${wrong.length})</h3><div class="tbl-wrap"><table class="rtable rtable-stack"><thead><tr><th>Задание</th><th>Слово</th><th>Твой ответ</th><th>Правильно</th></tr></thead><tbody>` +
        wrong.map(({ q, p }) => `<tr><td class="small" data-l="Задание">${esc(q.part)}</td><td data-l="Слово"><a class="lk" href="${Z.href(q.it.h)}"><span class="hz">${esc(q.it.h)}</span></a> <span class="py">${esc(q.it.py)}</span></td><td class="small" data-l="Твой ответ">${esc(ans(q, p))}</td><td class="small" data-l="Правильно">${esc(ans(q, q.ans))}</td></tr>`).join("") +
        `</tbody></table></div>` : `<p class="verdict ok">Ни одной ошибки!</p>`) +
      `<div class="btn-row tr-end"><button type="button" class="btn-go" data-tr-hsk-again>Пройти ещё раз</button><button type="button" class="btn" data-tr-stop data-focus>К тренажёру</button></div></div>`;
  }

  // ================= события =================
  // копирование: буфер обмена, а если браузер не даёт (старый Android, не https) — через скрытое поле
  function copyText(txt) {
    const old = () => new Promise((ok, bad) => {
      const ta = document.createElement("textarea");
      ta.value = txt; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;top:0;left:0;opacity:0";
      document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, txt.length);
      let done = false; try { done = document.execCommand("copy"); } catch (e) {}
      ta.remove(); done ? ok() : bad();
    });
    return navigator.clipboard && window.isSecureContext ? navigator.clipboard.writeText(txt).catch(old) : old();
  }
  function inTrainer(el) { return root && root.contains(el); }
  document.addEventListener("click", e => {
    const t = e.target.closest("[data-tr-tab],[data-tr-optv],[data-tr-deck],[data-tr-ex],[data-tr-start],[data-tr-stop],[data-tr-flip],[data-tr-grade],[data-tr-pick],[data-tr-next],[data-tr-tone],[data-tr-check],[data-tr-again],[data-tr-tile],[data-tr-untile],[data-tr-build-check],[data-tr-build-next],[data-tr-build-again],[data-tr-rt-pick],[data-tr-cy-pick],[data-tr-hsk-pick],[data-tr-hsk-prev],[data-tr-hsk-next],[data-tr-hsk-finish],[data-tr-hsk-again],[data-tr-toggle],[data-tr-export],[data-tr-share],[data-tr-reset],[data-tr-yd-in],[data-tr-yd-out],[data-tr-yd-sync],[data-tr-yd-copy],[data-tr-del],[data-tr-rename],[data-tr-unset],[data-tr-train-set],[data-tr-var]");
    if (!t || t.disabled) return;
    const d = t.dataset;
    if (d.trToggle) { toggleSet(d.trToggle, d.h, t); return; }
    if (!inTrainer(t)) return;
    if (d.trOptv) {
      const k = d.trOptv, v = d.v;
      setOpt(k, k === "size" || k === "newPerDay" ? +v : v);
      redraw();
      const b = root && root.querySelector(`[data-tr-optv="${k}"][data-v="${v}"]`); if (b) b.focus({ preventScroll: true });
      return;
    }
    if (d.trTab) {
      setOpt("tab", d.trTab); redraw();
      if ("trBk" in d) { const bk = root && root.querySelector(".tr-backup"); if (bk) bk.scrollIntoView({ block: "start" }); }  // из напоминания — сразу к переносу
    }
    else if (d.trDeck) { setOpt("deck", d.trDeck); redraw(); }
    else if (d.trEx) { setOpt("ex", d.trEx); redraw(); }
    else if (d.trVar) { setOpt("hskVar", d.trVar); redraw(); }
    else if ("trStart" in d) start();
    else if ("trStop" in d) { if (S && S.hsk && !S.finished) zAsk({ text: "Выйти из теста? Ответы не сохранятся.", ok: "Выйти", cancel: "Остаться" }).then(y => y && stop()); else stop(); }
    else if ("trFlip" in d) { cur().state.flipped = true; if (auto()) play(cur().it); redraw(); }
    else if (d.trGrade) { answer(+d.trGrade); next(); }
    else if (d.trPick) pickOpt(+d.trPick);
    else if ("trNext" in d) next();
    else if (d.trTone) { const [k, v] = d.trTone.split(":").map(Number); setTone(k, v); }
    else if ("trCheck" in d) checkTones();
    else if ("trAgain" in d) againWrong();
    else if (d.trTile) { const q = S.qs[S.i]; q.sel.push(+d.trTile); redraw(); }
    else if (d.trUntile) { const q = S.qs[S.i]; q.sel.splice(+d.trUntile, 1); redraw(); }
    else if ("trBuildCheck" in d) buildCheck();
    else if ("trBuildNext" in d) { S.i++; redraw(); }
    else if (d.trRtPick != null && S.rt) { const q = S.qs[S.i]; if (q.pick == null) { q.pick = +d.trRtPick; const ok = q.opts[q.pick] === q.sp; if (ok) S.ok++; const L = logDay(); L.n++; if (ok) L.ok++; save(); redraw(); } }
    else if (d.trCyPick != null && S.cy) { const q = S.qs[S.i]; if (q.pick == null) { q.pick = +d.trCyPick; const ok = q.opts[q.pick] === q.ans; if (ok) S.ok++; const L = logDay(); L.n++; if (ok) L.ok++; save(); redraw(); } }
    else if ("trBuildAgain" in d) { if (S.cy) startCy(); else if (S.rt) startRuleTone(S.rule); else if (S.rb) startRuleBuild(S.rule); else { const dd = S.d; startBuild(dd); } }
    else if (d.trHskPick) { S.picks[S.i] = +d.trHskPick; redraw(); }
    else if ("trHskPrev" in d) { S.i = Math.max(0, S.i - 1); redraw(); }
    else if ("trHskNext" in d) { S.i = Math.min(S.qs.length - 1, S.i + 1); redraw(); }
    else if ("trHskFinish" in d) hskFinish();
    else if ("trHskAgain" in d) startHsk();
    else if ("trExport" in d) exportProgress();
    else if ("trShare" in d) shareProgress();
    else if ("trYdIn" in d) YD.login();
    else if ("trYdOut" in d) zAsk({ text: "Отключить синхронизацию с Яндекс Диском? Прогресс в этом браузере и файл на Диске останутся.", ok: "Отключить" }).then(y => y && YD.logout());
    else if ("trYdSync" in d) { YD.sync("вручную"); redraw(); }
    else if ("trYdCopy" in d) { const txt = YD.journal().join("\n"); copyText(txt).then(() => { t.textContent = "Скопировано"; }, () => zAsk({ text: "Не получилось скопировать. Выдели журнал вручную в окне выше.", cancel: null })); }
    else if ("trReset" in d) zAsk({ text: "Стереть весь прогресс тренажёра, наборы и результаты тестов? Это нельзя отменить — сначала можно сохранить его в файл.", ok: "Стереть" }).then(y => { if (y) { db = fresh(); save(); redraw(); Z.render(); } });
    else if (d.trDel) { const s = db.sets.find(x => x.id === d.trDel); if (s) zAsk({ text: `Удалить набор «${s.name}»? Прогресс по словам останется.`, ok: "Удалить" }).then(y => { if (y) { db.sets = db.sets.filter(x => x !== s); if (opt("deck") === "set:" + s.id) setOpt("deck", "hsk1"); save(); redraw(); } }); }
    else if (d.trRename) { const s = db.sets.find(x => x.id === d.trRename); if (s) zAsk({ text: "Новое название набора", input: s.name, ok: "Сохранить" }).then(nm => { if (nm) { s.name = nm; save(); redraw(); } }); }
    else if (d.trUnset) { const s = db.sets.find(x => x.id === d.trUnset); if (s) { s.ids = s.ids.filter(id => id !== d.id); save(); redraw(); } }
    else if (d.trTrainSet) { setOpt("deck", "set:" + d.trTrainSet); setOpt("tab", "train"); redraw(); }
  });
  function toggleSet(sid, h, btn) {
    const its = words().filter(it => it.h === h);
    let s = sid === "new" ? (db.sets[0] || newSet("Мой набор")) : db.sets.find(x => x.id === sid);
    if (!s) return;
    const on = its.every(it => s.ids.includes(it.id));
    if (on) s.ids = s.ids.filter(id => !its.some(it => it.id === id));
    else its.forEach(it => { if (!s.ids.includes(it.id)) s.ids.push(it.id); });
    save();
    const sec = btn.closest(".e-sec");
    if (sec) sec.outerHTML = entryHTML(h);
  }
  document.addEventListener("change", e => {
    const t = e.target;
    if (!inTrainer(t)) return;
    if (t.dataset.trOpt) {
      const k = t.dataset.trOpt, v = t.value;
      setOpt(k, k === "size" || k === "newPerDay" ? +v : v);
      redraw();
    } else if ("trCat" in t.dataset && t.value) { setOpt("deck", t.value); redraw(); }
    else if ("trStrict" in t.dataset) setOpt("hskStrict", String(t.checked));
    else if ("trImport" in t.dataset && t.files && t.files[0]) importProgress(t.files[0]);
  });
  // перетащить файл прогресса на блок «Перенести прогресс»
  document.addEventListener("dragover", e => {
    const z = e.target.closest && e.target.closest("[data-tr-drop]");
    if (!z || !inTrainer(z)) return;
    e.preventDefault(); z.classList.add("drop-on");
  });
  document.addEventListener("dragleave", e => { const z = e.target.closest && e.target.closest("[data-tr-drop]"); if (z && !z.contains(e.relatedTarget)) z.classList.remove("drop-on"); });
  document.addEventListener("drop", e => {
    const z = e.target.closest && e.target.closest("[data-tr-drop]");
    if (!z || !inTrainer(z)) return;
    e.preventDefault(); z.classList.remove("drop-on");
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) importProgress(f);
  });
  document.addEventListener("submit", e => {
    const f = e.target;
    if (!inTrainer(f)) return;
    if ("trTypeform" in f.dataset) { e.preventDefault(); const c = cur(); if (c && c.state.res) next(); else checkType(f.querySelector("input").value); }
    else if ("trNew" in f.dataset) { e.preventDefault(); const v = f.querySelector("input").value.trim(); newSet(v || "Мой набор"); redraw(); }
    else if (f.dataset.trAdd) {
      e.preventDefault();
      const miss = addToSet(f.dataset.trAdd, f.querySelector("input").value);
      redraw();
      if (miss.length) zAsk({ text: `Нет в словаре: ${miss.join(", ")}`, cancel: null });
    }
  });
  document.addEventListener("keydown", e => {
    if (!S || !root || !root.isConnected || Z.sheetOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = (document.activeElement || {}).tagName || "";
    if (/input|textarea|select/i.test(tag)) return;
    const k = e.key;
    const click = sel => { const b = root.querySelector(sel); if (b && !b.disabled) { e.preventDefault(); b.click(); return true; } return false; };
    if (S.exam) return;
    if (S.hsk && !S.finished) {
      if (/^[1-4]$/.test(k)) click(`[data-tr-hsk-pick="${+k - 1}"]`);
      else if (k === "ArrowRight" || k === "Enter") click("[data-tr-hsk-next]") || (k === "Enter" && click("[data-tr-hsk-finish]"));
      else if (k === "ArrowLeft") click("[data-tr-hsk-prev]");
      return;
    }
    if (S.build) {
      if (S.rt && /^[1-3]$/.test(k)) { click(`[data-tr-rt-pick="${+k - 1}"]`); return; }
      if (S.cy && /^[1-4]$/.test(k)) { click(`[data-tr-cy-pick="${+k - 1}"]`); return; }
      if (k === " " || k === "Enter") click("[data-tr-build-next]") || click("[data-tr-build-check]");
      else if (k === "Backspace") { const q = S.qs[S.i]; if (q && q.checked == null && q.sel.length) { e.preventDefault(); q.sel.pop(); redraw(); } }
      return;
    }
    if (S.done) return;
    if (k === " " || k === "Enter") { if (click("[data-tr-flip]") || click("[data-tr-next]") || click("[data-tr-check]")) return; }
    if (S.mode === "flash" && /^[1-4]$/.test(k)) click(`[data-tr-grade="${k}"]`);
    else if (S.mode === "choice" && /^[1-4]$/.test(k)) click(`[data-tr-pick="${+k - 1}"]`);
    else if (S.mode === "tones" && /^[0-5]$/.test(k)) {
      const c = cur(); if (c.state.checked) return;
      const idx = c.state.tones.findIndex(t => !t);
      if (idx >= 0) { e.preventDefault(); setTone(idx, +k || 5); }
    } else if (S.mode === "tones" && k === "Backspace") {
      const c = cur(); if (c.state.checked) return;
      const idx = c.state.tones.map(Boolean).lastIndexOf(true);
      if (idx >= 0) { e.preventDefault(); c.state.tones[idx] = null; redraw(); }
    }
  });

  // ================= перенос прогресса =================
  function markBackup() { db.opt.lastBackup = Date.now(); save(); redraw(); }
  function exportProgress() {
    const f = bkFile(), a = document.createElement("a");
    a.href = URL.createObjectURL(f);
    a.download = f.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    markBackup();
  }
  async function shareProgress() {
    try {
      await navigator.share({ files: [bkFile()], title: "Прогресс Zidden", text: "Файл прогресса Zidden. Открой zidden.ru → Тренажёр → Прогресс → «Загрузить файл»." });
      markBackup();
    } catch (e) {
      if (e && e.name === "AbortError") return;  // передумал отправлять
      exportProgress();                          // «Поделиться» не сработал — просто скачаем файл
    }
  }
  // Объединение: по каждой карточке и навыку остаётся запись со свежим последним ответом.
  // Все поля проверяются и приводятся к числам — файл мог быть изменён руками.
  const num = (v, d) => (typeof v === "number" && isFinite(v) ? v : d);
  function cleanCard(s) {
    if (!s || typeof s !== "object" || !num(s.last, 0)) return null;
    const h = Array.isArray(s.h) ? s.h.filter(x => Array.isArray(x) && num(x[0], 0) && [1, 2, 3, 4].includes(x[1])).map(x => [x[0], x[1]]) : [];
    return { iv: Math.max(0, num(s.iv, 0)), ef: Math.min(3.2, Math.max(1.3, num(s.ef, 2.5))), reps: Math.max(0, Math.floor(num(s.reps, 0))),
      lapses: Math.max(0, Math.floor(num(s.lapses, 0))), due: num(s.due, Date.now()), last: s.last, h: h.slice(-30) };
  }
  function mergeProgress(x) {
    const r = { added: 0, newer: 0, same: 0 };
    for (const [id, c] of Object.entries(x.cards || {})) {
      if (!c || typeof c !== "object" || typeof id !== "string" || id.length > 200) continue;
      for (const [sk, raw] of Object.entries(c)) {
        if (!SKILLS[sk]) continue;
        const s = cleanCard(raw);
        if (!s) continue;
        const mine = db.cards[id] || (db.cards[id] = {}), m = mine[sk];
        if (!m) { mine[sk] = s; r.added++; continue; }
        const h = [...(m.h || []), ...s.h].sort((a, b) => a[0] - b[0]).filter((v, k, a) => !k || v[0] !== a[k - 1][0]).slice(-30);
        if (s.last > (m.last || 0)) { mine[sk] = Object.assign(s, { h }); r.newer++; }
        else { m.h = h; r.same++; }
      }
    }
    for (const [d, L] of Object.entries(x.log || {})) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !L || typeof L !== "object") continue;
      const m = db.log[d] || (db.log[d] = { n: 0, ok: 0, nw: 0, sec: 0 });
      // за один день на двух устройствах — берём большее, чтобы повторный перенос не удваивал счёт
      for (const k of ["n", "ok", "nw", "sec"]) m[k] = Math.max(m[k] || 0, Math.max(0, num(L[k], 0)));
    }
    for (const st of (Array.isArray(x.sets) ? x.sets : [])) {
      if (!st || typeof st.id !== "string" || !Array.isArray(st.ids)) continue;
      const ids = st.ids.filter(v => typeof v === "string");
      const m = db.sets.find(z => z.id === st.id);
      if (m) m.ids = [...new Set([...m.ids, ...ids])];
      else db.sets.push({ id: st.id, name: String(st.name || "Мой набор").slice(0, 80), ids });
    }
    for (const t of (Array.isArray(x.tests) ? x.tests : [])) {
      if (!t || !num(t.t, 0) || db.tests.some(z => z.t === t.t)) continue;
      db.tests.push({ t: t.t, score: num(t.score, 0), li: num(t.li, 0), re: num(t.re, 0), sec: num(t.sec, 0), ...(typeof t.v === "string" && /^[\w-]{1,12}$/.test(t.v) ? { v: t.v } : {}) });
    }
    db.tests.sort((a, b) => a.t - b.t);
    return r;
  }
  function importProgress(file) {
    if (file.size > 20e6) { zAsk({ text: "Файл слишком большой — это не файл прогресса Zidden.", cancel: null }); return; }
    const r = new FileReader();
    r.onload = () => {
      let x;
      try { x = JSON.parse(r.result); if (!x || x.v !== 1 || typeof x.cards !== "object") throw new Error("format"); }
      catch (err) { zAsk({ text: "Это не файл прогресса Zidden: не удалось его прочитать.", cancel: null }); return; }
      const res = mergeProgress(x);
      save(); redraw(); Z.render();
      const n = res.added + res.newer;
      zAsk({ cancel: null, text: n ? `Готово! Добавлено слов и навыков: ${res.added}, обновлено более свежими результатами: ${res.newer}.` +
        (res.same ? ` Ещё ${res.same} здесь уже были не старее, их оставили как есть.` : "")
        : "Всё из файла уже было в этом браузере — ничего нового." });
    };
    r.readAsText(file);
  }
})();
