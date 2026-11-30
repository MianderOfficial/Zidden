/* 字典 — логика словаря. Данные: data/*.js */
(function () {
  "use strict";

  // ================= пиньинь =================
  const TONES = {
    "ā": ["a", 1], "á": ["a", 2], "ǎ": ["a", 3], "à": ["a", 4],
    "ē": ["e", 1], "é": ["e", 2], "ě": ["e", 3], "è": ["e", 4],
    "ī": ["i", 1], "í": ["i", 2], "ǐ": ["i", 3], "ì": ["i", 4],
    "ō": ["o", 1], "ó": ["o", 2], "ǒ": ["o", 3], "ò": ["o", 4],
    "ū": ["u", 1], "ú": ["u", 2], "ǔ": ["u", 3], "ù": ["u", 4],
    "ǖ": ["v", 1], "ǘ": ["v", 2], "ǚ": ["v", 3], "ǜ": ["v", 4], "ü": ["v", 5]
  };
  const MARK = {
    a: "āáǎà", e: "ēéěè", i: "īíǐì", o: "ōóǒò", u: "ūúǔù", v: "ǖǘǚǜ"
  };
  function sylInfo(s) {
    let base = "", tone = 5;
    for (const c of String(s).toLowerCase()) {
      if (TONES[c]) { base += TONES[c][0]; if (TONES[c][1] !== 5) tone = TONES[c][1]; }
      else base += c;
    }
    return { base, tone };
  }
  function sylInfoStr(s) { return String(s).split(/\s+/).map(x => sylInfo(x).base).join(""); }
  function markTone(base, tone) {
    const plain = base.replace(/v/g, "ü");
    if (tone === 5) return plain;
    let idx = base.indexOf("a");
    if (idx < 0) idx = base.indexOf("e");
    if (idx < 0 && base.includes("ou")) idx = base.indexOf("o");
    if (idx < 0) { for (let k = base.length - 1; k >= 0; k--) if ("aeiouv".includes(base[k])) { idx = k; break; } }
    if (idx < 0) return plain;
    return plain.slice(0, idx) + MARK[base[idx]][tone - 1] + plain.slice(idx + 1);
  }
  function joinPy(syl, cap) {
    let out = "";
    syl.forEach((s, k) => {
      if (k > 0 && s !== "r" && /^[aeoāáǎàēéěèōóǒò]/i.test(s)) out += "'";
      out += s;
    });
    if (cap && out) out = out[0].toUpperCase() + out.slice(1);
    return out;
  }
  function pyOf(w) { return joinPy(w.syl, w.cap); }
  // Как реально произносится: изменение тонов 一 и 不 и двух третьих тонов подряд
  function spoken(w) {
    const info = w.syl.map(sylInfo);
    const chars = [...w.h];
    const tones = info.map(x => x.tone);
    const out = tones.slice();
    for (let k = 0; k < chars.length - 1; k++) {
      const next = tones[k + 1];
      if (chars[k] === "一" && tones[k] === 1 && next !== 5 && w.syl[k + 1] !== "r") {
        if (/^(一月|十一|第一)/.test(w.h.slice(k)) || chars[k - 1] === "第" || chars[k - 1] === "十") continue;
        out[k] = next === 4 ? 2 : 4;
      } else if (chars[k] === "不" && tones[k] === 4 && next === 4) {
        out[k] = 2;
      }
    }
    for (let k = 0; k < tones.length - 1; k++) {
      if (tones[k] === 3 && tones[k + 1] === 3 && out[k] === 3) out[k] = 2;
    }
    if (out.every((t, k) => t === tones[k])) return null;
    return joinPy(info.map((x, k) => markTone(x.base, out[k])), w.cap);
  }
  function cmpKey(a, b) {
    const n = Math.min(a.key.length, b.key.length);
    for (let k = 0; k < n; k++) {
      if (a.key[k].base !== b.key[k].base) return a.key[k].base < b.key[k].base ? -1 : 1;
      if (a.key[k].tone !== b.key[k].tone) return a.key[k].tone - b.key[k].tone;
    }
    if (a.key.length !== b.key.length) return a.key.length - b.key.length;
    return a.i - b.i;
  }
  const byPinyin = (a, b) => cmpKey(a, b);

  // ================= данные и индексы =================
  const CH = window.CHARS || {};
  const CATS = window.CATEGORIES || [];
  const WORDS = (window.WORDS || []).map((w, i) => {
    const syl = String(w.p || "").trim().split(/\s+/);
    return Object.assign({}, w, {
      i,
      cats: String(w.c || "").split(",").map(s => s.trim()).filter(Boolean),
      syl,
      key: syl.map(sylInfo),
      tl: syl.map(s => sylInfo(s).base).join(""),
      num: syl.map(s => { const x = sylInfo(s); return x.base + (x.tone === 5 ? "" : x.tone); }).join(""),
      lvl: w.hsk || w.hsk25 || 0
    });
  });
  const GROUPS = (window.GROUPS || []).map(g => Object.assign({}, g));
  // Проверка данных: подсказки в консоли браузера (F12), если слово добавлено с ошибкой
  WORDS.forEach(w => {
    const chars = [...w.h];
    if (chars.length !== w.syl.length) console.warn(`[字典] ${w.h}: ${chars.length} иероглиф(а), а слогов в пиньине ${w.syl.length} — пиши пиньинь через пробел, по слогу на иероглиф.`);
    chars.forEach(c => { if (!(window.CHARS || {})[c]) console.warn(`[字典] ${w.h}: иероглифа ${c} нет в data/chars.js — добавь его, чтобы работал разбор.`); });
    if (!w.cats.length) console.warn(`[字典] ${w.h}: не указана категория (поле c).`);
  });


  const byH = new Map();
  WORDS.forEach(w => { if (!byH.has(w.h)) byH.set(w.h, []); byH.get(w.h).push(w); });
  let maxLen = 1;
  WORDS.forEach(w => { if (w.h.length > maxLen) maxLen = w.h.length; });

  const subInfo = {};          // id подкатегории -> {pos, sub}
  CATS.forEach(pos => pos.subs.forEach(sub => { subInfo[sub.id] = { pos, sub }; }));

  function resolveRef(ref, home) {
    const [h, py] = ref.split(":");
    const list = byH.get(h);
    if (!list) return null;
    if (py) return list.find(w => w.tl === sylInfoStr(py)) || list[0];
    if (list.length === 1) return list[0];
    return list.find(w => w.cats.includes(home)) || list[0];
  }
  const groupsOf = new Map();  // слово -> группы
  GROUPS.forEach(g => {
    g.members = (g.words || []).map(r => resolveRef(r, g.home)).filter(Boolean);
    g.members.forEach(w => { if (!groupsOf.has(w)) groupsOf.set(w, []); groupsOf.get(w).push(g); });
  });

  // ================= иероглифы =================
  function charReading(ch, syl) {
    const rd = CH[ch];
    if (!rd) return null;
    if (syl === "r") return rd.find(r => r[0] === "r") || rd[0];
    const exact = rd.find(r => r[0] === syl);
    if (exact) return exact;
    const b = sylInfo(syl).base;
    return rd.find(r => sylInfo(r[0]).base === b) || rd[0];
  }
  const containing = new Map(); // иероглиф -> слова, где он встречается
  WORDS.forEach(w => { new Set([...w.h]).forEach(c => { if (!containing.has(c)) containing.set(c, []); containing.get(c).push(w); }); });

  // ================= утилиты =================
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const isHan = c => /[\u3400-\u9fff\uf900-\ufaff]/.test(c);
  const href = h => "#w=" + encodeURIComponent(h);
  const store = {
    get(k, d) { try { const v = localStorage.getItem("zidian." + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("zidian." + k, JSON.stringify(v)); } catch (e) { /* хранилище недоступно */ } }
  };
  const MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
  function fmtDate(d) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || "");
    return m ? `${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}` : "без даты";
  }
  function plural(n, one, few, many) {
    const a = n % 10, b = n % 100;
    if (a === 1 && b !== 11) return one;
    if (a >= 2 && a <= 4 && (b < 10 || b >= 20)) return few;
    return many;
  }
  const nWords = n => `${n} ${plural(n, "слово", "слова", "слов")}`;

  // Разметка китайского текста: каждое известное слово — ссылка
  function linkify(text, cur) {
    let out = "";
    const chars = [...text];
    for (let k = 0; k < chars.length;) {
      if (!isHan(chars[k])) { out += esc(chars[k]); k++; continue; }
      let hit = null;
      for (let L = Math.min(maxLen, chars.length - k); L >= 1; L--) {
        const s = chars.slice(k, k + L).join("");
        if (byH.has(s) || (L === 1 && CH[s])) { hit = s; break; }
      }
      if (!hit) { out += esc(chars[k]); k++; continue; }
      const c = cur && hit.includes(cur) ? " lk-cur" : "";
      out += `<a class="lk${c}" href="${href(hit)}">${esc(hit)}</a>`;
      k += [...hit].length;
    }
    return out;
  }
  function richText(text, cur) {
    return String(text).split("\n").map(line => {
      const parts = line.split("**");
      return "<p>" + parts.map((p, k) => k % 2 ? `<b>${linkify(p, cur)}</b>` : linkify(p, cur)).join("") + "</p>";
    }).join("");
  }
  function exList(ex, cur) {
    if (!ex || !ex.length) return "";
    return `<ul class="ex-list">${ex.map(([zh, ru]) =>
      `<li><div class="ex-zh">${linkify(zh, cur)}</div><div class="ex-ru">${esc(ru)}</div></li>`).join("")}</ul>`;
  }

  // ================= состояние =================
  const VIEWS = [
    { id: "pinyin", title: "По пиньиню A–Z" },
    { id: "ru", title: "По-русски А–Я" },
    { id: "cat", title: "Части речи" },
    { id: "mw", title: "Счётные слова" },
    { id: "color", title: "Цвета" },
    { id: "diff", title: "Не путать" },
    { id: "date", title: "По дате добавления" },
    { id: "hsk", title: "По уровню HSK" },
    { id: "chars", title: "Иероглифы" }
  ];
  const state = {
    view: store.get("view", "cat"),
    onlyMy: store.get("onlyMy", false),
    showParts: store.get("showParts", true),
    hsk: store.get("hsk", ""),
    q: ""
  };
  if (!VIEWS.some(v => v.id === state.view)) state.view = "cat";

  function passFilter(w) {
    if (state.onlyMy && !w.my) return false;
    if (state.hsk !== "") {
      const h = +state.hsk;
      if (h === 0) return !w.lvl;
      if (h === 4) return w.lvl >= 4;
      return w.lvl === h || w.hsk25 === h;
    }
    return true;
  }
  const visible = () => WORDS.filter(passFilter);

  // ================= строки списка =================
  function tagsHTML(w, opt) {
    let t = "";
    if (w.color) t += `<span class="swatch" style="background:${esc(w.color)}" title="${esc(w.r)}"></span>`;
    if (w.my) t += `<span class="tag my" title="Слово из моей тетради">тетрадь</span>`;
    if (w.lvl && !(opt && opt.noHsk)) t += `<span class="tag" title="Уровень HSK 3.0">HSK ${w.lvl}</span>`;
    return t ? `<span class="tags">${t}</span>` : "";
  }
  function partsHTML(w) {
    const chars = [...w.h];
    if (chars.length < 2 || !state.showParts) return "";
    return `<div class="parts">${chars.map((c, k) => {
      const rd = charReading(c, w.syl[k]);
      if (!rd) return `<span class="part"><span class="hz">${esc(c)}</span></span>`;
      return `<span class="part"><span class="hz">${esc(c)}</span> <span class="py">[${esc(rd[0])}]</span> — ${esc(rd[1])}</span>`;
    }).join("")}</div>`;
  }
  function rowHTML(w, opt) {
    opt = opt || {};
    const ru = opt.q ? highlight(w.r, opt.q) : esc(w.r);
    const ex = opt.ex && w.ex && w.ex[0]
      ? `<div class="row-ex"><span class="hz">${esc(w.ex[0][0])}</span> — ${esc(w.ex[0][1])}</div>` : "";
    return `<a class="row" href="${href(w.h)}" data-i="${w.i}">` +
      `<span class="row-main"><span class="hz">${esc(w.h)}</span> <span class="py">[${esc(pyOf(w))}]</span>` +
      `<span class="ru">${ru}</span>${tagsHTML(w, opt)}</span>` + ex + partsHTML(w) + `</a>`;
  }
  function highlight(text, q) {
    if (!q || !/[а-яё]/i.test(q)) return esc(text);
    const t = String(text), low = t.toLowerCase().replace(/ё/g, "е");
    const k = low.indexOf(q);
    if (k < 0) return esc(t);
    return esc(t.slice(0, k)) + "<mark>" + esc(t.slice(k, k + q.length)) + "</mark>" + esc(t.slice(k + q.length));
  }
  function rows(list, opt) {
    if (!list.length) return `<p class="empty">Нет слов под выбранный фильтр.</p>`;
    return list.map(w => rowHTML(w, opt)).join("");
  }

  // ================= виды =================
  function viewPinyin() {
    const list = visible().sort(byPinyin);
    let html = `<h1 class="page-title">По пиньиню A–Z</h1>`, letter = "";
    let chunk = [];
    const flush = () => { if (chunk.length) html += rows(chunk); chunk = []; };
    list.forEach(w => {
      const L = (w.key[0].base[0] || "?").toUpperCase().replace("V", "Ü");
      if (L !== letter) { flush(); letter = L; html += `<h2 class="letter" id="L-${L}">${L}</h2>`; }
      chunk.push(w);
    });
    flush();
    if (!list.length) html += rows([]);
    return html;
  }
  function ruKey(w) { return String(w.r).replace(/^[(«"]+/, "").toLowerCase().replace(/ё/g, "е"); }
  function viewRu() {
    const list = visible().sort((a, b) => ruKey(a).localeCompare(ruKey(b), "ru") || a.i - b.i);
    let html = `<h1 class="page-title">По-русски А–Я</h1>`, letter = "", chunk = [];
    const flush = () => { if (chunk.length) html += rows(chunk); chunk = []; };
    list.forEach(w => {
      const L = (ruKey(w)[0] || "?").toUpperCase();
      if (L !== letter) { flush(); letter = L; html += `<h2 class="letter">${esc(L)}</h2>`; }
      chunk.push(w);
    });
    flush();
    if (!list.length) html += rows([]);
    return html;
  }
  function groupBox(g, cur, opt) {
    opt = opt || {};
    const kind = g.kind === "diff" ? "Не путать" : "Набор";
    const members = opt.noMembers ? "" :
      `<div class="box-members"><div class="chips">${g.members.map(w =>
        `<a class="chip${cur && w === cur ? " cur" : ""}" href="${href(w.h)}"><span class="hz">${esc(w.h)}</span><span class="py">${esc(pyOf(w))}</span></a>`).join("")}</div></div>`;
    return `<section class="box ${g.kind}" id="g-${esc(g.id)}">` +
      `<p class="box-kind">${kind}</p><h3 class="box-title">${esc(g.title)}</h3>` +
      (g.text ? `<div class="box-text">${richText(g.text, cur && cur.h)}</div>` : "") +
      (g.ex ? exList(g.ex, cur && cur.h) : "") + members + `</section>`;
  }
  // слова подкатегории: сначала группы (рядом и с объяснением), потом остальные
  function subHTML(sub, opt) {
    opt = opt || {};
    const words = WORDS.filter(w => w.cats.includes(sub.id) && passFilter(w));
    const groups = GROUPS.filter(g => g.home === sub.id);
    let html = "", used = new Set();
    groups.forEach(g => {
      const ms = g.members.filter(passFilter);
      if (!ms.length) return;
      html += `<section class="box ${g.kind}" id="g-${esc(g.id)}">` +
        `<p class="box-kind">${g.kind === "diff" ? "Не путать" : "Набор"}</p><h3 class="box-title">${esc(g.title)}</h3>` +
        (g.text ? `<div class="box-text">${richText(g.text)}</div>` : "") + (g.ex ? exList(g.ex) : "") +
        `<div class="box-members">${rows(ms, opt)}</div></section>`;
      ms.forEach(w => { if (w.cats.includes(sub.id)) used.add(w); });
    });
    const rest = words.filter(w => !used.has(w));
    if (sub.order !== "file") rest.sort(byPinyin);
    html += rest.length ? rows(rest, opt) : "";
    const count = words.length;
    return { html, count };
  }
  function viewCat() {
    let toc = "", body = "";
    CATS.forEach(pos => {
      let secBody = "", secCount = 0;
      pos.subs.forEach(sub => {
        const r = subHTML(sub);
        if (!r.count) return;
        secCount += r.count;
        const own = pos.subs.length > 1 || sub.title !== pos.title;
        secBody += `<div class="sub" id="c-${sub.id.replace(".", "-")}">` +
          (own ? `<h3 class="sub-h">${esc(sub.title)} <span class="n">${r.count}</span></h3>` : "") +
          (sub.hint ? `<p class="hint">${linkify(sub.hint)}</p>` : "") + r.html + `</div>`;
      });
      if (!secCount) return;
      toc += `<a href="#c-${pos.id}" data-jump="c-${pos.id}">${esc(pos.title)}</a>`;
      body += `<section class="sec" id="c-${pos.id}"><h2 class="sec-h">${esc(pos.title)} <span class="n small muted">${secCount}</span></h2>` +
        (pos.hint ? `<p class="hint">${linkify(pos.hint)}</p>` : "") + secBody + `</section>`;
    });
    return `<h1 class="page-title">Части речи</h1><nav class="toc" aria-label="Разделы">${toc}</nav>` + (body || rows([]));
  }
  function viewMw() {
    const sub = subInfo["mw"].sub;
    const r = subHTML(sub, { ex: true });
    return `<h1 class="page-title">Счётные слова</h1><p class="page-lead">${linkify(sub.hint)}</p>` + (r.count ? r.html : rows([]));
  }
  function viewColor() {
    const list = WORDS.filter(w => w.cats.includes("color") && passFilter(w));
    const cards = list.map(w =>
      `<a class="ccard" href="${href(w.h)}"><span class="sw${w.color ? "" : " none"}" ${w.color ? `style="background:${esc(w.color)}"` : ""}></span>` +
      `<span><span class="hz">${esc(w.h)}</span> <span class="py">${esc(pyOf(w))}</span><span class="ru">${esc(w.r)}</span></span></a>`).join("");
    return `<h1 class="page-title">Цвета</h1><p class="page-lead">${linkify(subInfo["color"].sub.hint)} Оттенки: 深 — тёмный (深蓝色), 浅 — светлый (浅绿色).</p>` +
      (list.length ? `<div class="color-grid">${cards}</div>` : rows([]));
  }
  function viewDiff() {
    let html = `<h1 class="page-title">Не путать</h1><p class="page-lead">Слова с похожим смыслом, которые используются по-разному. В разделе «Части речи» они стоят рядом.</p>`;
    let toc = "", body = "";
    CATS.forEach(pos => pos.subs.forEach(sub => {
      const gs = GROUPS.filter(g => g.kind === "diff" && g.home === sub.id);
      if (!gs.length) return;
      const title = pos.subs.length > 1 ? `${pos.title}: ${sub.title.toLowerCase()}` : pos.title;
      toc += `<a href="#d-${sub.id.replace(".", "-")}" data-jump="d-${sub.id.replace(".", "-")}">${esc(title)}</a>`;
      body += `<section class="sec" id="d-${sub.id.replace(".", "-")}"><h2 class="sec-h">${esc(title)}</h2>` + gs.map(g => groupBox(g)).join("") + `</section>`;
    }));
    return html + `<nav class="toc">${toc}</nav>` + body;
  }
  function viewDate() {
    const list = visible().sort((a, b) => (b.d || "").localeCompare(a.d || "") || a.i - b.i);
    let html = `<h1 class="page-title">По дате добавления</h1><p class="page-lead">Новые сверху. Дата берётся из поля <code>d</code> в data/words.js.</p>`;
    let cur = null, chunk = [];
    const flush = () => { if (chunk.length) html += rows(chunk); chunk = []; };
    list.forEach(w => {
      if (w.d !== cur) { flush(); cur = w.d; html += `<h2 class="letter">${esc(fmtDate(cur))} <span class="small muted">${nWords(list.filter(x => x.d === cur).length)}</span></h2>`; }
      chunk.push(w);
    });
    flush();
    if (!list.length) html += rows([]);
    return html;
  }
  function viewHsk() {
    const list = visible();
    let html = `<h1 class="page-title">По уровню HSK</h1><p class="page-lead">Уровни по стандарту HSK 3.0 (2021). Если у слова в редакции 2025 года другой уровень, он указан в карточке слова.</p>`;
    [1, 2, 3, 4, 5, 6, 7, 0].forEach(L => {
      const part = list.filter(w => L === 0 ? !w.lvl : w.lvl === L).sort(byPinyin);
      if (!part.length) return;
      const t = L === 0 ? "Вне списков HSK" : L === 7 ? "HSK 7–9" : `HSK ${L}`;
      html += `<section class="sec"><h2 class="sec-h">${t} <span class="n small muted">${part.length}</span></h2>${rows(part, { noHsk: true })}</section>`;
    });
    return html;
  }
  function viewChars() {
    const list = Object.keys(CH).map(c => ({ c, n: (containing.get(c) || []).filter(passFilter).length, rd: CH[c] }))
      .filter(x => x.n > 0)
      .sort((a, b) => b.n - a.n || cmpKey({ key: [sylInfo(a.rd[0][0])], i: 0 }, { key: [sylInfo(b.rd[0][0])], i: 0 }));
    const tiles = list.map(x =>
      `<a class="ctile" href="${href(x.c)}"><span class="hz">${esc(x.c)}</span><span class="py">${esc(x.rd.map(r => r[0]).join(", "))}</span>` +
      `<span class="m">${esc(x.rd[0][1])}</span><span class="k">${nWords(x.n)}</span></a>`).join("");
    return `<h1 class="page-title">Иероглифы</h1><p class="page-lead">Все иероглифы из слов словаря: чаще всего встречающиеся — первыми. Нажми на иероглиф, чтобы увидеть все слова с ним и составить сочетания.</p>` +
      (list.length ? `<div class="char-grid">${tiles}</div>` : rows([]));
  }

  // ================= поиск =================
  function search(qRaw) {
    const q = qRaw.trim().toLowerCase().replace(/ё/g, "е");
    if (!q) return null;
    const res = [];
    if ([...q].some(isHan)) {
      WORDS.forEach(w => {
        if (w.h === q) res.push([0, w]); else if (w.h.startsWith(q)) res.push([1, w]); else if (w.h.includes(q)) res.push([2, w]);
      });
    } else if (/[а-я]/.test(q)) {
      WORDS.forEach(w => {
        const r = String(w.r).toLowerCase().replace(/ё/g, "е");
        const k = r.indexOf(q);
        if (k < 0) return;
        const start = k === 0 || /[\s,;(«—-]/.test(r[k - 1]);
        const whole = start && (k + q.length === r.length || /[\s,;)»]/.test(r[k + q.length]));
        res.push([whole ? 0 : start ? 1 : 2, w]);
      });
    } else {
      const p = q.replace(/[\s'’]/g, "").replace(/ü|u:/g, "v");
      if (!p) return [];
      const hasNum = /\d/.test(p);
      const stripped = p.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const hasMarks = stripped !== p;
      WORDS.forEach(w => {
        let target, needle = p;
        if (hasNum) target = w.num;
        else if (hasMarks) { target = w.syl.join("").replace(/'/g, ""); needle = q.replace(/[\s'’]/g, ""); }
        else target = w.tl;
        if (target === needle) res.push([0, w]);
        else if (target.startsWith(needle)) res.push([1, w]);
        else if (target.includes(needle)) res.push([3, w]);
      });
    }
    res.sort((a, b) => a[0] - b[0] || a[1].h.length - b[1].h.length || cmpKey(a[1], b[1]));
    return res.map(x => x[1]);
  }

  // ================= отрисовка =================
  const listEl = $("#list");
  function render() {
    renderViews();
    const found = search(state.q);
    let html;
    if (found) {
      const q = state.q.trim().toLowerCase().replace(/ё/g, "е");
      html = `<h1 class="page-title">Поиск: «${esc(state.q.trim())}»</h1>`;
      html += found.length
        ? `<p class="page-lead">${nWords(found.length)}. Фильтры при поиске не действуют.</p>` + rows(found, { q })
        : `<p class="empty">Ничего не нашлось. Попробуй пиньинь без тонов (<b>xuexi</b>), с цифрами тонов (<b>xue2xi2</b>), иероглиф или слово по-русски.</p>`;
    } else {
      html = ({ pinyin: viewPinyin, ru: viewRu, cat: viewCat, mw: viewMw, color: viewColor, diff: viewDiff, date: viewDate, hsk: viewHsk, chars: viewChars }[state.view] || viewCat)();
    }
    listEl.innerHTML = html;
  }
  function renderViews() {
    const vis = visible();
    const counts = {
      pinyin: vis.length, ru: vis.length, cat: vis.length, date: vis.length, hsk: vis.length,
      mw: vis.filter(w => w.cats.includes("mw")).length,
      color: vis.filter(w => w.cats.includes("color")).length,
      diff: GROUPS.filter(g => g.kind === "diff").length,
      chars: Object.keys(CH).filter(c => (containing.get(c) || []).some(passFilter)).length
    };
    $("#views").innerHTML = VIEWS.map(v =>
      `<button type="button" class="view-btn" role="tab" data-view="${v.id}" aria-selected="${!state.q && state.view === v.id}">` +
      `<span>${v.title}</span><span class="cnt">${counts[v.id]}</span></button>`).join("");
    const my = WORDS.filter(w => w.my).length;
    $("#stats").textContent = `В словаре ${nWords(WORDS.length)}, из них ${my} из тетради; ${Object.keys(CH).length} иероглифов.`;
  }

  // ================= карточка слова =================
  const sheet = $("#entry"), backdrop = $("#backdrop");
  let lastFocus = null;
  const ICON_SOUND = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>`;

  function senseHTML(w) {
    const say = spoken(w);
    const tags = w.cats.map(c => subInfo[c]
      ? `<a class="tag" href="#" data-goto-cat="${esc(c)}">${esc(subInfo[c].pos.title === subInfo[c].sub.title ? subInfo[c].pos.title : subInfo[c].pos.title + " · " + subInfo[c].sub.title.toLowerCase())}</a>` : "").join("");
    let lvl = "";
    if (w.hsk) lvl += `<span class="tag">HSK ${w.hsk}</span>`;
    if (w.hsk25 && w.hsk25 !== w.hsk) lvl += `<span class="tag" title="Уровень в редакции HSK 2025 года">HSK-2025: ${w.hsk25}</span>`;
    if (!w.hsk && !w.hsk25) lvl += `<span class="tag">вне HSK</span>`;
    return `<div class="e-sense">` +
      `<div><span class="e-py">${esc(pyOf(w))}</span>` +
      (say ? `<span class="e-say" title="Тон меняется по правилам: 一 и 不 перед 4-м тоном, два 3-х тона подряд">произносится <span class="py">${esc(say)}</span></span>` : "") + `</div>` +
      `<p class="e-ru">${w.color ? `<span class="swatch" style="background:${esc(w.color)}"></span> ` : ""}${esc(w.r)}</p>` +
      (w.n ? `<p class="e-note">${linkify(w.n, w.h)}</p>` : "") +
      `<div class="e-tags">${w.my ? `<span class="tag my">из моей тетради</span>` : ""}${tags}${lvl}` +
      `<span class="tag" title="Дата добавления">${esc(fmtDate(w.d))}</span></div>` +
      (w.ex ? `<div class="e-sec" style="margin-top:14px">${exList(w.ex, w.h)}</div>` : "") +
      `</div>`;
  }
  function breakdownHTML(h, entries) {
    const chars = [...h];
    if (chars.length < 2) return "";
    const syl = entries[0] ? entries[0].syl : [];
    return `<section class="e-sec"><h2 class="e-sec-h">По иероглифам</h2><div class="breakdown">` +
      chars.map((c, k) => {
        const rd = syl[k] ? charReading(c, syl[k]) : (CH[c] || [])[0];
        const n = (containing.get(c) || []).length;
        const other = (CH[c] || []).filter(r => r !== rd).map(r => `${r[0]} — ${r[1]}`).join("; ");
        return `<a class="bk" href="${href(c)}"><span class="hz">${esc(c)}</span>` +
          `<span><span class="py">${esc(rd ? rd[0] : "")}</span> — <span class="m">${esc(rd ? rd[1] : "нет в словаре иероглифов")}</span></span>` +
          `<span class="more">${other ? "другое чтение: " + esc(other) + ". " : ""}${n > 1 ? "Ещё " + nWords(n - 1) + " с этим иероглифом" : ""}</span></a>`;
      }).join("") + `</div></section>`;
  }
  function readingsHTML(c) {
    const rd = CH[c];
    if (!rd) return "";
    return `<section class="e-sec"><h2 class="e-sec-h">Иероглиф ${esc(c)}: ${rd.length > 1 ? "чтения и значения" : "значение"}</h2>` +
      `<ul class="readings">${rd.map(r => `<li><span class="py">${esc(r[0])}</span>${esc(r[1])}</li>`).join("")}</ul></section>`;
  }
  // Сочетания: слова, в которые входит h, в виде «часть + h + часть = слово»
  function piece(s) {
    if (!s) return "";
    const known = byH.has(s) || CH[s];
    return known ? `<a class="pc" href="${href(s)}">${esc(s)}</a>` : `<span class="pc">${esc(s)}</span>`;
  }
  function combosHTML(h) {
    const list = WORDS.filter(w => w.h !== h && w.h.includes(h));
    const seen = new Set();
    const uniq = list.filter(w => !seen.has(w.h) && seen.add(w.h));
    if (!uniq.length) return "";
    const pos = w => w.h.startsWith(h) ? 0 : w.h.endsWith(h) ? 2 : 1;
    uniq.sort((a, b) => pos(a) - pos(b) || a.h.length - b.h.length || cmpKey(a, b));
    const line = w => {
      const k = w.h.indexOf(h), pre = w.h.slice(0, k), post = w.h.slice(k + h.length);
      const parts = [];
      if (pre) parts.push(piece(pre));
      parts.push(`<span class="pc cur">${esc(h)}</span>`);
      if (post) parts.push(piece(post));
      return `<div class="combo">${parts.join(`<span class="op">+</span>`)}<span class="op">=</span>` +
        `<a class="res" href="${href(w.h)}">${esc(w.h)}</a> <span class="py">${esc(pyOf(w))}</span> <span class="ru">— ${esc(w.r)}</span></div>`;
    };
    const LIMIT = 24;
    const head = `<section class="e-sec"><h2 class="e-sec-h">Сочетания с ${esc(h)} <span class="n">${nWords(uniq.length)}</span></h2>`;
    let body = uniq.slice(0, LIMIT).map(line).join("");
    if (uniq.length > LIMIT) {
      body += `<details class="combo-more"><summary class="btn">Показать ещё ${uniq.length - LIMIT}</summary>${uniq.slice(LIMIT).map(line).join("")}</details>`;
    }
    return head + body + `</section>`;
  }
  // Для слова из нескольких иероглифов: другие слова с теми же иероглифами
  function siblingsHTML(h) {
    const chars = [...new Set([...h])];
    if (chars.length < 2) return "";
    const inside = new Set(WORDS.filter(w => w.h.includes(h)).map(w => w.h));
    let html = "";
    chars.forEach(c => {
      const ws = (containing.get(c) || []).filter(w => w.h !== h && w.h !== c && !inside.has(w.h));
      const uniq = [...new Map(ws.map(w => [w.h, w])).values()].sort((a, b) => a.h.length - b.h.length || cmpKey(a, b));
      if (!uniq.length) return;
      html += `<p class="also-h">Ещё слова с <a class="lk" href="${href(c)}">${esc(c)}</a>:</p><div class="chips">` +
        uniq.slice(0, 30).map(w => `<a class="chip" href="${href(w.h)}" title="${esc(w.r)}"><span class="hz">${esc(w.h)}</span><span class="py">${esc(pyOf(w))}</span></a>`).join("") + `</div>`;
    });
    return html ? `<section class="e-sec"><h2 class="e-sec-h">Те же иероглифы в других словах</h2>${html}</section>` : "";
  }
  function moreExamplesHTML(h, entries) {
    const own = new Set(entries.flatMap(w => (w.ex || []).map(e => e[0])));
    const out = [];
    const add = e => { if (out.length < 6 && !own.has(e[0]) && e[0].includes(h) && !out.some(x => x[0] === e[0])) out.push(e); };
    WORDS.forEach(w => (w.ex || []).forEach(add));
    GROUPS.forEach(g => (g.ex || []).forEach(add));
    if (!out.length) return "";
    return `<section class="e-sec"><h2 class="e-sec-h">Встречается в примерах</h2>${exList(out, h)}</section>`;
  }
  function openEntry(h) {
    const entries = byH.get(h) || [];
    const isChar = [...h].length === 1 && CH[h];
    if (!entries.length && !isChar) { closeEntry(); return; }
    const hzLinks = [...h].length > 1 ? [...h].map(c => `<a href="${href(c)}" title="Иероглиф ${esc(c)}">${esc(c)}</a>`).join("") : esc(h);
    const groups = [...new Set(entries.flatMap(w => groupsOf.get(w) || []))];
    let html = `<div class="sheet-bar"><button type="button" class="btn" data-close aria-label="Закрыть карточку">✕ Закрыть</button>` +
      `<span><button type="button" class="btn" data-say="${esc(h)}">${ICON_SOUND}Послушать</button></span></div>`;
    html += `<div class="e-head"><h1 class="e-hz" id="entry-title">${hzLinks}</h1></div>`;
    if (entries.length) html += entries.map(senseHTML).join("");
    else html += `<p class="e-ru muted">Отдельного слова ${esc(h)} в словаре нет — это иероглиф, который встречается в словах ниже.</p>`;
    html += breakdownHTML(h, entries);
    if (isChar) html += readingsHTML(h);
    html += groups.map(g => `<div class="e-sec">${groupBox(g, entries.find(w => g.members.includes(w)))}</div>`).join("");
    html += combosHTML(h);
    html += siblingsHTML(h);
    html += moreExamplesHTML(h, entries);
    html += `<section class="e-sec"><h2 class="e-sec-h">Порядок черт</h2><button type="button" class="btn" data-strokes="${esc(h)}">Показать, как писать</button><div class="strokes" id="strokes"></div></section>`;
    sheet.innerHTML = html;
    if (sheet.hidden) lastFocus = document.activeElement;
    sheet.hidden = false; backdrop.hidden = false;
    document.body.style.overflow = "hidden";
    sheet.scrollTop = 0;
    sheet.focus({ preventScroll: true });
    document.title = `${h} — 字典`;
  }
  function closeEntry() {
    if (sheet.hidden) return;
    sheet.hidden = true; backdrop.hidden = true; sheet.innerHTML = "";
    document.body.style.overflow = "";
    document.title = "字典 — мой китайский словарь";
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  // ================= звук и порядок черт =================
  function speak(text) {
    if (!("speechSynthesis" in window)) { alert("Браузер не умеет произносить текст."); return; }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "zh-CN"; u.rate = 0.8;
    const v = speechSynthesis.getVoices().find(v => /^zh(-|_)?(CN|Hans)?/i.test(v.lang));
    if (v) u.voice = v;
    else if (speechSynthesis.getVoices().length) {
      const b = sheet.querySelector("[data-say]");
      if (b) b.title = "В системе нет китайского голоса — установи его в настройках языка ОС.";
    }
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  }
  let writerLoading = null;
  function loadWriter() {
    if (window.HanziWriter) return Promise.resolve();
    if (writerLoading) return writerLoading;
    writerLoading = new Promise((ok, fail) => {
      const s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/hanzi-writer@3/dist/hanzi-writer.min.js";
      s.onload = ok; s.onerror = () => { writerLoading = null; fail(); };
      document.head.appendChild(s);
    });
    return writerLoading;
  }
  function showStrokes(h, btn) {
    const box = $("#strokes");
    box.innerHTML = `<span class="muted small">Загружаю…</span>`;
    loadWriter().then(() => {
      box.innerHTML = "";
      [...h].forEach(c => {
        const cell = document.createElement("div");
        cell.className = "stroke-cell"; cell.title = "Нажми, чтобы повторить";
        box.appendChild(cell);
        const wr = window.HanziWriter.create(cell, c, {
          width: 132, height: 132, padding: 8, strokeColor: "#18213d", radicalColor: "#bf3427",
          strokeAnimationSpeed: 1.1, delayBetweenStrokes: 180, showOutline: true,
          onLoadCharDataError: () => { cell.textContent = "нет данных"; }
        });
        wr.animateCharacter();
        cell.addEventListener("click", () => wr.animateCharacter());
      });
      if (btn) btn.textContent = "Повторить анимацию";
    }).catch(() => { box.innerHTML = `<span class="muted small">Не удалось загрузить анимацию: нужен интернет.</span>`; });
  }

  // ================= события =================
  function route() {
    const m = /^#w=(.+)$/.exec(location.hash);
    if (m) openEntry(decodeURIComponent(m[1])); else closeEntry();
  }
  window.addEventListener("hashchange", route);
  document.addEventListener("click", e => {
    const t = e.target.closest("[data-view],[data-close],[data-say],[data-strokes],[data-goto-cat],[data-jump]");
    if (!t) return;
    if (t.dataset.view) {
      state.view = t.dataset.view; state.q = ""; $("#q").value = "";
      store.set("view", state.view); render(); listEl.focus({ preventScroll: true }); window.scrollTo(0, 0);
    } else if (t.hasAttribute("data-close")) {
      location.hash = "";
    } else if (t.dataset.say) speak(t.dataset.say);
    else if (t.dataset.strokes) showStrokes(t.dataset.strokes, t);
    else if (t.dataset.gotoCat) {
      e.preventDefault();
      state.view = "cat"; state.q = ""; $("#q").value = ""; store.set("view", "cat");
      location.hash = ""; render();
      const el = document.getElementById("c-" + t.dataset.gotoCat.replace(".", "-"));
      if (el) el.scrollIntoView();
    } else if (t.dataset.jump) {
      e.preventDefault();
      const el = document.getElementById(t.dataset.jump);
      if (el) el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
  });
  backdrop.addEventListener("click", () => { location.hash = ""; });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && !sheet.hidden) { location.hash = ""; }
    else if (e.key === "/" && document.activeElement !== $("#q") && !/input|select|textarea/i.test(document.activeElement.tagName)) {
      e.preventDefault(); $("#q").focus();
    }
  });
  let timer = null;
  $("#q").addEventListener("input", e => {
    clearTimeout(timer);
    timer = setTimeout(() => { state.q = e.target.value; render(); }, 120);
  });
  $("#q").addEventListener("keydown", e => {
    if (e.key === "Enter") { const first = listEl.querySelector(".row"); if (first) location.hash = first.getAttribute("href"); }
  });
  const onlyMy = $("#onlyMy"), showParts = $("#showParts"), hsk = $("#hsk");
  onlyMy.checked = state.onlyMy; showParts.checked = state.showParts; hsk.value = state.hsk;
  onlyMy.addEventListener("change", () => { state.onlyMy = onlyMy.checked; store.set("onlyMy", state.onlyMy); render(); });
  showParts.addEventListener("change", () => { state.showParts = showParts.checked; store.set("showParts", state.showParts); render(); });
  hsk.addEventListener("change", () => { state.hsk = hsk.value; store.set("hsk", state.hsk); render(); });
  if ("speechSynthesis" in window) speechSynthesis.getVoices();

  render();
  route();
})();
