/* Zidden (字典) — логика словаря. Данные: data/*.js */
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
  function pyOf(w) { return w.cy ? w.syl.join(" ") : joinPy(w.syl, w.cap); }   // чэнъюи — по слогам, так их легче читать
  // Как реально произносится: изменение тонов 一 и 不 и двух третьих тонов подряд
  function sandhi(w) {
    const info = w.syl.map(sylInfo);
    const chars = [...w.h];
    const tones = info.map(x => x.tone);
    const out = tones.slice();
    const rules = [];
    for (let k = 0; k < chars.length - 1; k++) {
      const next = tones[k + 1];
      if (chars[k] === "一" && tones[k] === 1 && next !== 5 && w.syl[k + 1] !== "r") {
        if (/^(一月|十一|第一)/.test(w.h.slice(k)) || chars[k - 1] === "第" || chars[k - 1] === "十") continue;
        out[k] = next === 4 ? 2 : 4; rules.push("tone-yi");
      } else if (chars[k] === "不" && tones[k] === 4 && next === 4) {
        out[k] = 2; rules.push("tone-bu");
      }
    }
    for (let k = 0; k < tones.length - 1; k++) {
      if (tones[k] === 3 && tones[k + 1] === 3 && out[k] === 3) { out[k] = 2; rules.push("tone-33"); }
    }
    return { info, tones, out, rules };
  }
  function spoken(w) {
    const { info, tones, out, rules } = sandhi(w);
    if (out.every((t, k) => t === tones[k])) return null;
    return { py: joinPy(info.map((x, k) => markTone(x.base, out[k])), w.cap), rule: rules[0] };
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
      lvl: w.hsk || 0
    });
  });
  const GROUPS = (window.GROUPS || []).map(g => Object.assign({}, g));
  // Проверка данных: подсказки в консоли браузера (F12), если слово добавлено с ошибкой
  WORDS.forEach(w => {
    const chars = [...w.h];
    if (chars.length !== w.syl.length) console.warn(`[Zidden] ${w.h}: ${chars.length} иероглиф(а), а слогов в пиньине ${w.syl.length} — пиши пиньинь через пробел, по слогу на иероглиф.`);
    chars.forEach(c => { if (!(window.CHARS || {})[c]) console.warn(`[Zidden] ${w.h}: иероглифа ${c} нет в data/chars.js — добавь его, чтобы работал разбор.`); });
    if (!w.cats.length) console.warn(`[Zidden] ${w.h}: не указана категория (поле c).`);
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

  // ================= правила =================
  const RULES = (window.RULES || []).map(r => Object.assign({}, r));
  const RSECS = window.RULE_SECTIONS || [];
  const ruleById = new Map(RULES.map(r => [r.id, r]));
  const rulesOfH = new Map();   // иероглифы слова -> правила
  RULES.forEach(r => {
    r.members = (r.words || []).map(ref => resolveRef(ref, "")).filter(Boolean);
    new Set((r.words || []).map(ref => ref.split(":")[0])).forEach(h => {
      if (!rulesOfH.has(h)) rulesOfH.set(h, []);
      rulesOfH.get(h).push(r);
    });
  });
  const secTitle = id => (RSECS.find(x => x.id === id) || {}).title || "";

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

  // ================= ключи =================
  const RADS = window.RADICALS || [];
  const radByN = new Map(RADS.map(r => [r.n, r]));
  const CHAR_RAD = window.CHAR_RAD || {}, CHAR_PARTS = window.CHAR_PARTS || {};
  const STROKE_SET = new Set([...(window.STROKES || "")]);
  const formRad = new Map();   // любая форма ключа (氵, 水, 亻…) → ключ
  RADS.forEach(r => [r.r, ...r.v].forEach(f => { if (!formRad.has(f)) formRad.set(f, r); }));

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
      if (chars[k] === "×") {   // «×неправильно» показываем зачёркнутым, без крестика
        let j = k + 1;
        while (j < chars.length && !/[\s,.;:→)»]/.test(chars[j])) j++;
        if (j > k + 1) { out += `<s class="wrong" title="Так неправильно"><span class="sr">неправильно: </span>${linkify(chars.slice(k + 1, j).join(""), cur)}</s>`; k = j; continue; }
      }
      if (!isHan(chars[k])) { out += esc(chars[k]); k++; continue; }
      let hit = null;
      for (let L = Math.min(maxLen, chars.length - k); L >= 1; L--) {
        const s = chars.slice(k, k + L).join("");
        if (byH.has(s) || (L === 1 && CH[s])) { hit = s; break; }
      }
      if (!hit) { out += `<span class="hzi">${esc(chars[k])}</span>`; k++; continue; }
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
    { id: "home", title: "Главная", home: true },
    { id: "pinyin", title: "По пиньиню A–Z" },
    { id: "ru", title: "По-русски А–Я" },
    { id: "cat", title: "Части речи" },
    { id: "mw", title: "Счётные слова" },
    { id: "color", title: "Цвета" },
    { id: "date", title: "По дате добавления" },
    { id: "hsk", title: "По уровню HSK" },
    { id: "chars", title: "Иероглифы" },
    { id: "train", title: "Тренажёр", learn: true },
    { id: "rules", title: "Правила", ref: true },
    { id: "diff", title: "Не путать", ref: true },
    { id: "radicals", title: "Ключи", ref: true },
    { id: "chengyu", title: "Чэнъюй", ref: true },
    { id: "sounds", title: "Звуки и Палладий", ref: true }
  ];
  const state = {
    // при входе на сайт открывается главная; статические страницы разделов (/rules/, /chengyu/…) сразу открывают свой раздел
    view: (window.ZPAGE && window.ZPAGE.view) || "home",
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
      return w.lvl === h;
    }
    return true;
  }
  const visible = () => WORDS.filter(passFilter);

  // ================= строки списка =================
  function tagsHTML(w, opt) {
    let t = "";
    if (w.color) t += swatch(w, "swatch", ` title="${esc(w.r)}"`);
    if (w.my) t += `<span class="tag my" title="Слово из моей тетради">тетрадь</span>`;
    if (w.lvl && !(opt && opt.noHsk)) t += w.hskMy ? `<span class="tag" title="В официальном списке HSK нет; уровень — по моему курсу">HSK ${w.lvl} по курсу</span>` : `<span class="tag" title="Уровень HSK 3.0">HSK ${w.lvl === 7 ? "7–9" : w.lvl}</span>`;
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
    // --p: сколько строк под основной (разбор по иероглифам, пример) — по нему CSS прикидывает высоту строки,
    // пока браузер её ещё не нарисовал (content-visibility)
    const p = ([...w.h].length >= 2 && state.showParts ? [...w.h].length : 0) + (ex ? 1 : 0);
    return `<a class="row" href="${href(w.h)}" data-i="${w.i}"${p ? ` style="--p:${p}"` : ""}>` +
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
      html += `<section class="box ${g.kind}" id="g-${esc(g.id)}"><div class="box-head">` +
        `<p class="box-kind">${g.kind === "diff" ? "Не путать" : "Набор"}</p><h3 class="box-title">${esc(g.title)}</h3>` +
        (g.text ? `<div class="box-text">${richText(g.text)}</div>` : "") + (g.ex ? exList(g.ex) : "") +
        `</div><div class="box-members">${rows(ms, opt)}</div></section>`;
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
        const sid = sub.id.replace(".", "-");
        // если подраздел один и называется так же, как раздел, id уже стоит на разделе — не дублируем
        secBody += `<div class="sub"${sid === pos.id ? "" : ` id="c-${sid}"`}>` +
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
    return `<h1 class="page-title">Счётные слова</h1><p class="page-lead">${linkify(sub.hint)}</p>` +
      `<div class="mw-find"><label class="mw-find-l" for="mwq">Для какого слова нужно счётное слово?</label>` +
      `<input id="mwq" class="mw-q" type="search" placeholder="например: тетрадь, кошка, 电脑" autocomplete="off" enterkeyhint="search" value="${esc(mwQuery)}">` +
      `<div class="mw-res" id="mwres" aria-live="polite">${mwQuery ? mwFindHTML(mwQuery) : ""}</div></div>` +
      (r.count ? r.html : rows([]));
  }
  // ---------- поиск счётного слова по существительному ----------
  // Ищем существительные по переводу (или по иероглифам), затем счётные слова: в описании которых есть это слово
  // («счётное слово для книг, тетрадей») или в примерах которых оно стоит сразу после счётного (一本书).
  let mwQuery = "";
  const ruStem = w => { w = w.toLowerCase().replace(/ё/g, "е"); return w.length <= 4 ? w : w.slice(0, Math.max(4, w.length - 2)); };
  function mwFind(q) {
    q = q.trim(); if (!q) return null;
    const MW = WORDS.filter(w => w.cats.includes("mw"));
    const zh = /[\u4e00-\u9fff]/.test(q);
    const stems = zh ? [] : q.split(/[\s,]+/).filter(x => x.length >= 3).map(ruStem);
    const nouns = WORDS.filter(w => !w.cats.includes("mw") && (zh ? w.h === q || (q.length > 1 && w.h.includes(q))
      : stems.length && stems.every(st => w.r.toLowerCase().replace(/ё/g, "е").split(/[;；(]/)[0].split(/[^а-яa-z]+/).some(x => x.startsWith(st)))));
    const allEx = WORDS.flatMap(w => (w.ex || []).map(e => e[0]));
    const res = [];
    for (const m of MW) {
      let why = null;
      const desc = m.r.toLowerCase().replace(/ё/g, "е");
      for (const n of nouns) {
        const ex = (m.ex || []).find(e => e[0].includes(m.h + n.h)) || allEx.filter(z => z.includes(m.h + n.h)).map(z => [z, ""])[0];
        if (ex) { why = { n, ex }; break; }
      }
      if (!why && stems.length && stems.every(st => desc.split(/[^а-яa-z]+/).some(x => x.startsWith(st)))) why = { n: nouns[0] || null, ex: null, desc: true };
      if (why && m.h !== "个") res.push({ m, ...why });
    }
    return { nouns, res };
  }
  function mwFindHTML(q) {
    const f = mwFind(q);
    if (!f) return "";
    const ge = WORDS.find(w => w.h === "个");
    const geLine = ge ? `<p class="muted small">Если не знаешь точно — подойдёт универсальное <a href="${href("个")}" class="hz">个</a> gè: его поймут с любым словом.</p>` : "";
    if (!f.res.length) {
      const nn = f.nouns.slice(0, 3).map(n => `<a href="${href(n.h)}"><span class="hz">${esc(n.h)}</span> — ${esc(n.r)}</a>`).join("; ");
      return `<p>${nn ? `Нашлось: ${nn}. ` : ""}Особого счётного слова в словаре для этого нет.</p>` + geLine;
    }
    return f.res.map(x => {
      const noun = x.n ? `<a href="${href(x.n.h)}" class="hz">${esc(x.n.h)}</a> ${esc(x.n.r.split(/[;；]/)[0])}` : "";
      const ex = x.ex ? `<span class="hz">${esc(x.ex[0])}</span>${x.ex[1] ? ` — ${esc(x.ex[1])}` : ""}` : "";
      return `<div class="mw-hit"><a class="mw-hz hz" href="${href(x.m.h)}">${esc(x.m.h)}</a><span class="py">${esc(pyOf(x.m))}</span>` +
        `<div class="mw-why">${esc(x.m.r)}${noun ? `<br>${noun}` : ""}${ex ? `<br>${ex}` : ""}</div></div>`;
    }).join("") + geLine;
  }
  document.addEventListener("input", e => {
    if (e.target.id === "palq") { store.set("palQ", e.target.value); const box = $("#pal-list"); if (box) box.innerHTML = palHTML(e.target.value); return; }
    if (e.target.id !== "mwq") return;
    mwQuery = e.target.value;
    const box = $("#mwres"); if (box) box.innerHTML = mwFindHTML(mwQuery);
  });
  function viewColor() {
    const list = WORDS.filter(w => w.cats.includes("color") && passFilter(w));
    const cards = list.map(w =>
      `<a class="ccard" href="${href(w.h)}">${w.color ? swatch(w, "sw") : `<span class="sw none"></span>`}` +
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
    let html = `<h1 class="page-title">По уровню HSK</h1><p class="page-lead">Уровни по новому HSK 3.0 (редакция 2026). HSK 1 здесь целиком, все 300 слов; с остальных уровней — только слова, которые есть в словаре. Многозначные иероглифы могут стоять на разных уровнях в разных чтениях: 还 hái — HSK 1, 还 huán — HSK 3.</p>`;
    let toc = "", body = "";
    // чэнъюи — не слова словаря: в уровни HSK их не кладём, все они идут отдельным блоком в «Вне списков HSK»
    const isCy = w => w.c === "idiom" || w.cy;
    const cys = list.filter(isCy).sort(byPinyin);
    [1, 2, 3, 4, 5, 6, 7, 0].forEach(L => {
      const part = list.filter(w => !isCy(w) && (L === 0 ? !w.lvl : w.lvl === L)).sort(byPinyin);
      const extra = L === 0 ? cys.length : 0;
      if (!part.length && !extra) return;
      const t = L === 0 ? "Вне списков HSK" : L === 7 ? "HSK 7–9" : `HSK ${L}`;
      const n = part.length + extra;
      toc += `<a href="#h-${L}" data-jump="h-${L}">${t} <span class="n">${n}</span></a>`;
      if (extra) toc += `<a href="#h-cy" data-jump="h-cy">Чэнъюи <span class="n">${extra}</span></a>`;
      body += `<section class="sec" id="h-${L}"><h2 class="sec-h">${t} <span class="n small muted">${n}</span></h2>${part.length ? rows(part, { noHsk: true }) : ""}` +
        (extra ? `<div class="sub" id="h-cy"><h3 class="sub-h">Чэнъюи <span class="n">${extra}</span></h3>` +
          `<p class="hint">Устойчивые выражения из четырёх иероглифов. В официальный словарь слов HSK они не входят, поэтому собраны здесь; подробнее — в разделе <button type="button" class="lk" data-view="chengyu">Чэнъюй</button>.</p>${rows(cys, { noHsk: true })}</div>` : "") +
        `</section>`;
    });
    return html + (toc ? `<nav class="toc" aria-label="Уровни HSK">${toc}</nav>` : "") + body;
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

  function radTile(r) {
    const n = r.ch.length;
    return `<a class="rtile${n ? "" : " unused"}" href="#k=${r.n}" title="Ключ № ${r.n}">` +
      `<span class="rt-glyph"><span class="hz">${esc(r.r)}</span>${r.v.length ? `<span class="rt-v hz">${esc(r.v.join(" "))}</span>` : ""}</span>` +
      `<span class="rt-text"><span class="m">${esc(r.m.split(/[;(]/)[0].trim())}</span>` +
      (r.nm ? `<span class="rt-nm"><span class="hz">${esc(r.nm)}</span> <span class="py">${esc(r.np)}</span></span>` : `<span class="rt-nm"><span class="py">${esc(r.p)}</span></span>`) +
      `<span class="k">${n ? `${n} ${plural(n, "иероглиф", "иероглифа", "иероглифов")}` : "нет в словаре"}</span></span></a>`;
  }
  // ================= главная =================
  const GITHUB = "https://github.com/MianderOfficial/Zidden";
  // Статус словаря: сколько слов каждого уровня HSK уже есть (HSK_STAT считает build.py по списку HSK 3.0, ред. 2026)
  function homeStatus() {
    const S = window.HSK_STAT;
    if (!S) return "";
    const rows = Object.keys(S).map(k => {
      const [have, all] = S[k], pct = all ? Math.round(100 * have / all) : 0, full = have >= all;
      return `<div class="st-row${full ? " st-full" : ""}"><span class="st-l">HSK ${k === "7" ? "7–9" : k}</span>` +
        `<span class="st-bar" role="img" aria-label="${have} из ${all}"><span style="width:${Math.max(pct, have ? 1 : 0)}%"></span></span>` +
        `<span class="st-n">${full ? "полностью" : `${have} из ${all}`}</span></div>`;
    }).join("");
    return `<section class="home-status" aria-labelledby="st-h"><h2 class="home-h" id="st-h">Что уже есть в словаре</h2>` +
      `<p>Сейчас полностью собран <b>HSK 1</b>, а из остальных уровней — понемногу: слова, которые попались на занятиях. Словарь пополняется по мере того, как я сам прохожу новые иероглифы, следующим целиком будет HSK 2. Уровни — по новому стандарту HSK 3.0 (редакция 2026).</p>` +
      `<div class="st-rows">${rows}</div>` +
      `<button type="button" class="lk small st-go" data-view="hsk">Смотреть слова по уровням HSK</button></section>`;
  }
  function viewHome() {
    // слово дня: одно и то же весь день, из тетради и с живой записью
    const pool = WORDS.filter(w => w.my && AW.has(w.h));
    const d = new Date(), day = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5) + d.getFullYear() * 400;
    const w = pool.length ? pool[(day * 7919) % pool.length] : WORDS[0];
    const n = id => VIEWS.find(v => v.id === id);
    const tiles = [
      ["pinyin", "词", "Словарь", `${nWords(WORDS.length)}: весь HSK 1 и слова из тетради. По пиньиню, по-русски, по частям речи и по уровню HSK.`],
      ["train", "练", "Тренажёр", "Карточки с интервальным повторением, тоны, пиньинь, прописи, «Собери фразу» и пробный тест HSK 1."],
      ["rules", "法", "Правила", `${RULES.length} ${plural(RULES.length, "правило", "правила", "правил")} грамматики и произношения с формулами, примерами и частыми ошибками.`],
      ["diff", "辨", "Не путать", `${GROUPS.filter(g => g.kind === "diff").length} групп похожих слов, разобранных рядом: 喜欢 и 爱, 会, 能 и 可以…`],
      ["chars", "字", "Иероглифы", `${Object.keys(CH).length} иероглифов: значение, порядок черт, прописи и все слова с ними.`],
      ["radicals", "部", "Ключи", `Все ${RADS.length} ключей: как называются по-китайски, что значат и в каких иероглифах встречаются.`],
      ["sounds", "声", "Звуки и Палладий", `Как произносить инициали и финали, и таблица Палладия: как китайские слоги пишут русскими буквами. Каждый слог можно послушать.`],
      ["chengyu", "成", "Чэнъюй", `${CY.length} ${plural(CY.length, "чэнъюй", "чэнъюя", "чэнъюев")}: дословный перевод, разбор по иероглифам и история, откуда каждое выражение взялось.`]
    ];
    return `<h1 class="page-title"><span class="home-brand">Zidden</span> — китайский словарь</h1>` +
      `<p class="page-lead home-lead">Словарь китайского, который вырос из моей тетради с занятий. Здесь всё связано между собой: открываешь слово и сразу видишь, из каких иероглифов оно состоит, как звучит у носителя, как пишется по чертам, с чем его не стоит путать и какие правила к нему относятся.</p>` +
      `<section class="home-wod" aria-labelledby="wod-h">` +
        `<h2 class="home-h" id="wod-h">Слово дня</h2>` +
        `<div class="wod-card"><a class="wod-hz hz" style="--n:${[...w.h].length}" href="${href(w.h)}" lang="zh-Hans">${esc(w.h)}</a>` +
        `<div class="wod-body"><p class="wod-py"><span class="py">${esc(pyOf(w))}</span> ${sayBtn(w.h, w.p, w.h)}</p>` +
        `<p class="wod-r">${esc(w.r)}</p><a class="lk small" href="${href(w.h)}">Открыть карточку слова</a></div></div>` +
      `</section>` +
      homeStatus() +
      `<section aria-labelledby="start-h"><h2 class="home-h" id="start-h">С чего начать</h2>` +
        `<div class="home-tiles">${tiles.map(([id, ch, t, d]) => n(id) ? `<button type="button" class="home-tile" data-view="${id}"><span class="ht-seal hz" aria-hidden="true">${ch}</span><span class="ht-t">${t}</span><span class="ht-d">${esc(d)}</span></button>` : "").join("")}</div>` +
        `<p class="home-search">Искать можно сразу, в поле наверху: иероглифом, пиньинем <span class="py">(xuexi, xuéxí, xue2xi2)</span> или по-русски<span class="kbd-hint">. Быстро перейти в поиск — клавиша <kbd>/</kbd></span>.</p>` +
      `</section>` +
      `<section class="home-open" aria-labelledby="open-h">` +
        `<h2 class="home-h" id="open-h">Открытый и бесплатный проект</h2>` +
        `<p>Zidden — некоммерческий проект с открытым кодом для всех, кто учит китайский. Без рекламы и регистрации: прогресс тренажёра хранится только в твоём браузере и никуда не отправляется. Чтобы заниматься на телефоне и на компьютере, его переносят файлом — кнопки в «Тренажёр → Прогресс». Код, слова и правила лежат на GitHub: можно посмотреть, как всё устроено, предложить исправление или сделать на его основе свой словарь.</p>` +
        `<a class="btn-go home-gh" href="${GITHUB}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 7 3 12l5 5M16 7l5 5-5 5M14 4l-4 16"/></svg>Открыть на GitHub</a>` +
        `<p class="small muted">Голос — записи носителя Yue Tan (CC BY-SA), порядок черт — Make Me a Hanzi и Hanzi Writer. Все источники и лицензии — в README на GitHub.</p>` +
      `</section>`;
  }

  function viewRadicals() {
    const mode = store.get("radMode", "used");
    const list = RADS.filter(r => mode === "all" || (mode === "top" ? r.top : r.ch.length));
    const used = RADS.filter(r => r.ch.length).length, top = RADS.filter(r => r.top).length;
    const modes = [["used", `В моих иероглифах · ${used}`], ["top", `Главные · ${top}`], ["all", `Все · ${RADS.length}`]];
    let html = `<h1 class="page-title">Ключи</h1><p class="page-lead">Ключ (部首 bùshǒu) — часть иероглифа, по которой его ищут в словаре. Он часто подсказывает смысл: ` +
      `<a class="lk" href="#k=85">氵</a> — вода (<a class="lk" href="${href("洗")}">洗</a>, <a class="lk" href="${href("汤")}">汤</a>), <a class="lk" href="#k=149">讠</a> — речь (<a class="lk" href="${href("说")}">说</a>, <a class="lk" href="${href("话")}">话</a>). ` +
      `Здесь все 214 классических ключей, сгруппированные по числу черт; в карточке ключа — его название, порядок черт и иероглифы словаря с ним.</p>` +
      `<div class="seg" role="radiogroup" aria-label="Какие ключи показать">${modes.map(([id, t]) =>
        `<button type="button" class="seg-btn" role="radio" aria-checked="${mode === id}" data-rad-mode="${id}">${t}</button>`).join("")}</div>`;
    const byS = new Map();
    list.forEach(r => { const s = r.s || 0; if (!byS.has(s)) byS.set(s, []); byS.get(s).push(r); });
    [...byS.keys()].sort((a, b) => a - b).forEach(s => {
      html += `<section class="sec"><h2 class="sec-h">${s ? `${s} ${plural(s, "черта", "черты", "черт")}` : "Без данных"} <span class="n small muted">${byS.get(s).length}</span></h2>` +
        `<div class="rad-grid">${byS.get(s).map(radTile).join("")}</div></section>`;
    });
    return html;
  }

  // ================= правила: разметка =================
  // заметка к слову; пункты через « ;; » показываются списком (например, несколько значений 请)
  function noteHTML(n, h) {
    const parts = String(n).split(/\s*;;\s*/);
    if (parts.length < 2) return `<p class="e-note">${inline(n, h)}</p>`;
    const [head, ...items] = parts;
    return `<div class="e-note"><p>${inline(head, h)}</p><ol class="e-note-list">${items.map(x => `<li>${inline(x, h)}</li>`).join("")}</ol></div>`;
  }
  function inline(text, cur) {
    return String(text).split("**").map((p, k) => k % 2 ? `<b>${linkify(p, cur)}</b>` : linkify(p, cur)).join("");
  }
  function formulaHTML(src, cur) {
    const toks = src.split(/\s+(\+|→|=)\s+/);
    return `<div class="formula">` + toks.map((t, k) => {
      if (k % 2) return `<span class="f-op">${esc(t)}</span>`;
      const tt = t.trim(), opt = /^\(.*\)$/.test(tt);
      return `<span class="f-part${opt ? " opt" : ""}"${opt ? ' title="можно опустить"' : ""}>${inline(opt ? tt.slice(1, -1) : tt, cur)}</span>`;
    }).join("") + `</div>`;
  }
  function splitEx(line) {
    let k = line.indexOf(" = ");
    if (k < 0) k = line.indexOf("=");
    if (k < 0) return [line.trim(), ""];
    return [line.slice(0, k).trim(), line.slice(k).replace(/^\s*=\s*/, "").trim()];
  }
  function ruleBodyHTML(body, cur) {
    const lines = String(body).split("\n");
    let html = "", k = 0;
    const take = (pred) => { const out = []; while (k < lines.length && pred(lines[k])) out.push(lines[k++]); return out; };
    while (k < lines.length) {
      const l = lines[k];
      if (!l.trim()) { k++; continue; }
      if (l.startsWith("|")) {
        const rows = take(x => x.startsWith("|")).map(x => x.trim().replace(/^\||\|$/g, "").split("|").map(c => c.trim()));
        const cell = (c, tag) => `<${tag}${c === "—" || c === "" ? ' class="nil"' : ""}>${inline(c, cur)}</${tag}>`;
        html += `<div class="tbl-wrap"><table class="rtable"><thead><tr>${rows[0].map(c => cell(c, "th")).join("")}</tr></thead><tbody>` +
          rows.slice(1).map(r => `<tr>${r.map(c => cell(c, "td")).join("")}</tr>`).join("") + `</tbody></table></div>`;
      } else if (l.startsWith("ex:")) {
        const exs = take(x => x.startsWith("ex:")).map(x => splitEx(x.slice(3)));
        html += exList(exs, cur);
      } else if (l.startsWith("tl:")) {
        // временная линия: tl: позиция (-2…2) | частица | пример | перевод
        const pts = take(x => x.startsWith("tl:")).map(x => x.slice(3).split("|").map(c => c.trim())).sort((a, b) => a[0] - b[0]);
        const LBL = { "-2": "когда-то", "-1": "вчера", "0": "сейчас", "1": "скоро", "2": "завтра" };
        html += `<div class="tl" role="list"><div class="tl-axis" aria-hidden="true"><span>прошлое</span><span>будущее</span></div>` + pts.map(([pos, mk, zh, ru]) =>
          `<div class="tl-pt${+pos === 0 ? " now" : +pos < 0 ? " past" : " fut"}" role="listitem"><span class="tl-when">${LBL[pos] || ""}</span><span class="tl-dot" aria-hidden="true"></span>` +
          `<span class="tl-mk hz">${linkify(mk, cur)}</span><div class="tl-zh">${linkify(zh, cur)}</div><div class="tl-ru">${esc(ru)}</div></div>`).join("") + `</div>`;
      } else if (l.startsWith("tone:")) {
        const ts = take(x => x.startsWith("tone:")).map(x => x.slice(5).split("|").map(c => c.trim()));
        html += `<div class="tones">` + ts.map(([h, a, b]) =>
          `<div class="tone-row"><span class="hz">${linkify(h, cur)}</span><span class="py">${esc(a)}</span>` +
          `<span class="arr" aria-label="произносится">→ произносится</span><span class="py say">${esc(b)}</span></div>`).join("") + `</div>`;
      } else if (l.startsWith("x:")) {
        const [zh, note] = splitEx(l.slice(2)); k++;
        html += `<p class="x-line"><span class="sr">Неправильно: </span><span class="hz" title="Так неправильно">${esc(zh)}</span>${note ? ` <span class="muted">— ${esc(note)}</span>` : ""}</p>`;
      } else if (l.startsWith("= ")) {
        html += formulaHTML(l.slice(2), cur); k++;
      } else if (l.startsWith("- ")) {
        html += `<ul class="r-list">${take(x => x.startsWith("- ")).map(x => `<li>${inline(x.slice(2), cur)}</li>`).join("")}</ul>`;
      } else if (l.startsWith("> ")) {
        html += `<p class="tip">${inline(l.slice(2), cur)}</p>`; k++;
      } else if (l.startsWith("! ")) {
        html += `<p class="trap"><span class="trap-h">Внимание</span>${inline(l.slice(2), cur)}</p>`; k++;
      } else if (l.startsWith("## ")) {
        html += `<h4 class="rule-sub">${inline(l.slice(3), cur)}</h4>`; k++;
      } else {
        html += `<p>${inline(l, cur)}</p>`; k++;
      }
    }
    return html;
  }
  function ruleHTML(r, opt) {
    opt = opt || {};
    const tags = (r.my ? `<span class="tag my">из тетради</span>` : "") + (opt.sec ? `<span class="tag">${esc(secTitle(r.sec))}</span>` : "");
    const words = r.members.length ? `<div class="rule-words"><span class="rw-h">Слова к правилу</span><div class="chips">${
      [...new Map(r.members.map(w => [w.h, w])).values()].map(w =>
        `<a class="chip${opt.cur && w.h === opt.cur ? " cur" : ""}" href="${href(w.h)}" title="${esc(w.r)}"><span class="hz">${esc(w.h)}</span><span class="py">${esc(pyOf(w))}</span></a>`).join("")}</div></div>` : "";
    const T = opt.h1 ? "h1" : "h3";
    return `<article class="rule" id="${opt.h1 ? "" : "r-" + esc(r.id)}">` +
      `<header class="rule-head"><${T} class="rule-title"${opt.h1 ? ' id="entry-title"' : ""}>${inline(r.title)}</${T}>${tags ? `<span class="tags">${tags}</span>` : ""}</header>` +
      `<p class="rule-lead">${inline(r.lead)}</p><div class="rule-body">${ruleBodyHTML(r.body)}</div>${words}${opt.h1 ? "" : ruleTrainBtn(r)}</article>`;
  }
  // в списке правил — та же тренировка, что в карточке правила, компактной кнопкой
  function ruleTrainBtn(r) {
    const n = window.ZTRAIN && window.ZTRAIN.ruleCount ? window.ZTRAIN.ruleCount(r.id) : 0;
    return n >= 2 ? `<div class="rule-train"><button type="button" class="btn" data-rule-train="${esc(r.id)}">Потренировать</button><span class="muted small">${window.ZTRAIN.ruleIsTone(r.id) ? `как звучат ${n} ${plural(n, "слово", "слова", "слов")}` : `собрать ${n} ${plural(n, "фразу", "фразы", "фраз")} из примеров`}</span></div>` : "";
  }
  const visibleRules = () => RULES.filter(r => !state.onlyMy || r.my);
  function viewRules() {
    const list = visibleRules();
    let toc = "", body = "";
    RSECS.forEach(sec => {
      const rs = list.filter(r => r.sec === sec.id);
      if (!rs.length) return;
      toc += `<div class="rt-sec"><a class="rt-h" href="#rs-${sec.id}" data-jump="rs-${sec.id}">${esc(sec.title)}</a><ul>` +
        rs.map(r => `<li><a href="#r-${r.id}" data-jump="r-${r.id}">${noLinks(inline(r.title))}</a></li>`).join("") + `</ul></div>`;
      body += `<section class="sec" id="rs-${sec.id}"><h2 class="sec-h">${esc(sec.title)}</h2>` +
        (sec.hint ? `<p class="hint">${linkify(sec.hint)}</p>` : "") + rs.map(r => ruleHTML(r)).join("") + `</section>`;
    });
    const my = RULES.filter(r => r.my).length;
    return `<h1 class="page-title">Правила</h1><p class="page-lead">Грамматика и произношение: ${my} ${plural(my, "правило", "правила", "правил")} из тетради и ${RULES.length - my} основных правил HSK 1–2. ` +
      `Ссылки на правила есть и в карточках слов.</p>` +
      (list.length ? `<nav class="rule-toc" aria-label="Оглавление правил">${toc}</nav>${body}` : `<p class="empty">Нет правил под выбранный фильтр.</p>`);
  }
  // Ссылка внутри ссылки ломает разметку (браузер закрывает внешнюю), поэтому в заголовке-ссылке иероглифы без ссылок
  const noLinks = html => html.replace(/<a\b[^>]*>([\s\S]*?)<\/a>/g, '<span class="hzi">$1</span>');
  function ruleLinksHTML(rs) {
    return `<div class="rule-links">${rs.map(r =>
      `<a class="rule-link" href="#r=${esc(r.id)}"><span class="rl-t">${noLinks(inline(r.title))}</span><span class="rl-l">${esc(r.lead)}</span></a>`).join("")}</div>`;
  }
  function searchRules(qRaw) {
    const q = qRaw.trim().toLowerCase().replace(/ё/g, "е");
    if (!q) return [];
    if ([...q].some(isHan)) return RULES.filter(r => (rulesOfH.get(q) || []).includes(r) || r.title.includes(q));
    if (/[а-я]/.test(q)) return RULES.filter(r => (r.title + " " + r.lead).toLowerCase().replace(/ё/g, "е").includes(q));
    return [];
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
  // Длинную страницу показываем в два шага: сначала верх (быстро, сразу виден), следующим заходом — целиком.
  // previewCut обрезает готовый HTML после закрывающего тега примерно на limit-м символе и закрывает открытые теги.
  const VOID = new Set(["br", "img", "input", "hr", "wbr", "source", "meta", "link", "col", "area", "embed", "track"]);
  function previewCut(html, limit) {
    if (html.length < limit * 2) return null;
    const re = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b[^>]*?(\/?)>/g, stack = [];
    let m;
    while ((m = re.exec(html))) {
      const t = m[2].toLowerCase();
      if (m[1]) {
        if (stack.pop() !== t) return null;
        if (re.lastIndex >= limit && /^(a|div|section|article)$/.test(t)) {
          return html.slice(0, re.lastIndex) + stack.reverse().map(x => `</${x}>`).join("");
        }
      } else if (!m[3] && !VOID.has(t)) stack.push(t);
    }
    return null;
  }
  // Иероглиф раздела: водяной знак в углу листа и печать у заголовка
  const SEC_CH = { home: "典", pinyin: "音", ru: "译", cat: "词", mw: "量", color: "色", date: "日", hsk: "级", chars: "字", train: "练", rules: "法", diff: "辨", radicals: "部", chengyu: "成", sounds: "声", search: "找" };
  let renderSeq = 0;
  // Готовая разметка больших списков запоминается: при повторном заходе в раздел её не нужно строить заново
  // (на телефоне сборка списка в 1000+ слов занимает заметную долю секунды). Содержимое этих разделов
  // зависит только от данных словаря и фильтров — фильтры входят в ключ.
  const STATIC_VIEWS = new Set(["pinyin", "ru", "cat", "mw", "color", "diff", "date", "hsk", "chars", "rules"]);
  const viewCache = new Map();
  function render(opt) {
    const seq = ++renderSeq;
    listEl.style.setProperty("--sec-ch", `"${SEC_CH[state.q.trim() ? "search" : state.view] || "字"}"`);
    renderViews();
    const found = search(state.q);
    let html;
    if (found) {
      const q = state.q.trim().toLowerCase().replace(/ё/g, "е");
      const rs = searchRules(state.q);
      html = `<h1 class="page-title">Поиск: «${esc(state.q.trim())}»</h1>`;
      if (!found.length && !rs.length) {
        html += `<p class="empty">Ничего не нашлось. Попробуй пиньинь без тонов (<b class="py">xuexi</b>), со знаками тонов (<b class="py">xuéxí</b>) или с цифрами тонов после слогов (<b class="py">xue2xi2</b>), иероглиф или слово по-русски.</p>`;
      } else {
        html += `<p class="page-lead">${nWords(found.length)}${rs.length ? ` и ${rs.length} ${plural(rs.length, "правило", "правила", "правил")}` : ""}. Фильтры при поиске не действуют.</p>`;
        if (rs.length) html += `<h2 class="letter">Правила</h2>` + ruleLinksHTML(rs) + (found.length ? `<h2 class="letter">Слова</h2>` : "");
        html += found.length ? rows(found, { q }) : "";
      }
    } else {
      const train = () => window.ZTRAIN ? window.ZTRAIN.view() : `<p class="empty">Тренажёр не загрузился: проверь, что рядом лежит файл js/trainer.js.</p>`;
      const vkey = STATIC_VIEWS.has(state.view) ? [state.view, state.onlyMy, state.showParts, state.hsk].join("|") : "";
      if (vkey && viewCache.has(vkey)) html = viewCache.get(vkey);
      else {
        html = ({ home: viewHome, pinyin: viewPinyin, ru: viewRu, cat: viewCat, mw: viewMw, color: viewColor, diff: viewDiff, date: viewDate, hsk: viewHsk, chars: viewChars, rules: viewRules, radicals: viewRadicals, chengyu: viewChengyu, sounds: viewSounds, train }[state.view] || viewCat)();
        if (vkey) viewCache.set(vkey, html);
      }
    }
    // Тренажёр рисует себя в тот же контейнер, что и остальные разделы. Пока открыт другой раздел, он должен
    // отпустить контейнер — иначе синхронизация с Диском или таймер теста перерисуют его поверх чужой страницы.
    const isTrain = !found && state.view === "train" && window.ZTRAIN;
    if (window.ZTRAIN && window.ZTRAIN.unmount) window.ZTRAIN.unmount();
    chunkStop();
    if (!isTrain && html.length > 60000) { mountChunked(html); return; }
    const pre = opt && opt.quick ? previewCut(html, 20000) : null;
    if (pre) {
      listEl.innerHTML = pre;
      requestAnimationFrame(() => setTimeout(() => { if (seq === renderSeq) { listEl.innerHTML = html; if (isTrain) window.ZTRAIN.mount(listEl); } }, 0));
      return;
    }
    listEl.innerHTML = html;
    if (isTrain) window.ZTRAIN.mount(listEl);
  }
  // Длинный список (1000+ строк) не вставляется целиком. Сразу рисуются первые ~2 экрана, а дальше строки
  // добавляются по мере прокрутки — когда до конца нарисованного остаётся пара экранов. Раньше весь список
  // (≈13 000 элементов) вставлялся сразу или фоном, и на слабом телефоне браузер секундами был занят:
  // тап по кнопке меню срабатывал через 1–3 секунды. Теперь на странице всегда немного строк, и тап не ждёт.
  let chunk = null;
  const tplCache = new Map();   // разобранная разметка списков: при повторном заходе не разбирать заново
  function chunkStop() {
    if (!chunk) return;
    if (chunk.io) chunk.io.disconnect();
    cancelAnimationFrame(chunk.raf);
    if (chunk.sentinel) chunk.sentinel.remove();
    chunk = null;
  }
  // добавить следующие n узлов (n = Infinity — всё)
  function chunkStep(n) {
    const c = chunk; if (!c) return;
    let left = n;
    while (c.i < c.q.length && left > 0) {
      const [node, parent] = c.q[c.i++];
      const put = x => parent === listEl ? listEl.insertBefore(x, c.sentinel) : parent.appendChild(x);
      // большой контейнер (раздел со списком строк) — вставить пустым, а детей поставить в очередь сразу за ним
      // (в т. ч. раздел с подгруппами: делим, пока внутри больше ~20 строк)
      const rows = node.nodeType === 1 ? (node.classList.contains("row") ? 1 : node.getElementsByClassName("row").length) : 0;
      if (rows > 20 && node.childNodes.length > 1) {
        const shell = node.cloneNode(false); put(shell);
        c.q.splice(c.i, 0, ...Array.from(node.childNodes, ch => [ch, shell]));
      } else { put(node.cloneNode(true)); left -= Math.max(rows, node.nodeType === 1 ? 1 : 0); }
    }
    if (c.i >= c.q.length) chunkStop();
  }
  // пока «маячок» в конце нарисованного близко к экрану — дорисовывать порциями, по одной за кадр
  function chunkPump() {
    const c = chunk; if (!c) return;
    const r = c.sentinel.getBoundingClientRect();
    if (r.top > innerHeight * 3) return;
    chunkStep(40);
    if (chunk) chunk.raf = requestAnimationFrame(chunkPump);
  }
  function mountChunked(html) {
    let tpl = tplCache.get(html);
    if (!tpl) {
      tpl = document.createElement("template"); tpl.innerHTML = html;
      tplCache.set(html, tpl); if (tplCache.size > 6) tplCache.delete(tplCache.keys().next().value);
    }
    listEl.textContent = "";
    const sentinel = document.createElement("div"); sentinel.className = "list-more"; sentinel.setAttribute("aria-hidden", "true");
    listEl.appendChild(sentinel);
    chunk = { q: Array.from(tpl.content.childNodes, n => [n, listEl]), i: 0, sentinel, raf: 0, io: null };
    chunkStep(60);   // первые экраны — сразу, чтобы не было пустоты
    if (!chunk) return;
    chunk.io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) chunkPump(); }, { rootMargin: "0px 0px 200% 0px" });
    chunk.io.observe(sentinel);
  }
  // дорисовать всё сразу (нужно перед переходом к якорю ниже по странице)
  function chunkFlush() { if (chunk) chunkStep(Infinity); }
  function renderViews() {
    const vis = visible();
    const counts = {
      pinyin: vis.length, ru: vis.length, cat: vis.length, date: vis.length, hsk: vis.length,
      mw: vis.filter(w => w.cats.includes("mw")).length,
      color: vis.filter(w => w.cats.includes("color")).length,
      diff: GROUPS.filter(g => g.kind === "diff").length,
      rules: visibleRules().length,
      chars: Object.keys(CH).filter(c => (containing.get(c) || []).some(passFilter)).length,
      radicals: RADS.length,
      chengyu: CY.length,
      sounds: SND ? SND.n : 0,
      train: window.ZTRAIN ? window.ZTRAIN.dueCount() : ""
    };
    const btn = v => `<button type="button" class="view-btn" role="tab" data-view="${v.id}" aria-selected="${!state.q && state.view === v.id}">` +
      `<span>${v.title}</span><span class="cnt">${counts[v.id]}</span></button>`;
    $("#views0").innerHTML = VIEWS.filter(v => v.home).map(v => `<button type="button" class="view-btn" data-view="home" aria-current="${!state.q && state.view === "home" ? "page" : "false"}"><span>${v.title}</span></button>`).join("");
    $("#views").innerHTML = VIEWS.filter(v => !v.ref && !v.learn && !v.home).map(btn).join("");
    $("#views2").innerHTML = VIEWS.filter(v => v.ref).map(btn).join("");
    $("#views3").innerHTML = VIEWS.filter(v => v.learn).map(btn).join("");
    const my = WORDS.filter(w => w.my).length;
    $("#stats").textContent = `В словаре ${nWords(WORDS.length)}, из них ${my} из тетради; ${Object.keys(CH).length} иероглифов; ${RULES.length} ${plural(RULES.length, "правило", "правила", "правил")}.`;
  }

  // ================= карточка слова =================
  const sheet = $("#entry"), backdrop = $("#backdrop");
  let lastFocus = null;
  // цвета для Hanzi Writer берём из CSS-переменных, чтобы прописи были видны и в тёмной теме
  const cssv = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const ICON_SOUND = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>`;

  // Плашка цвета; "rainbow" — радуга для 彩色
  function swatch(w, cls, attrs) {
    if (!w.color) return "";
    const a = attrs || "";
    return w.color === "rainbow" ? `<span class="${cls} rainbow"${a}></span>` : `<span class="${cls}" style="background:${esc(w.color)}"${a}></span>`;
  }
  function sayBtn(h, py, label) {
    return `<button type="button" class="say-mini" data-say="${esc(h)}" data-py="${esc(py)}" aria-label="Послушать: ${esc(label || h)}" title="Послушать">${ICON_SOUND}</button>`;
  }
  function senseHTML(w, idx, all) {
    const say = spoken(w);
    const tags = w.cats.map(c => subInfo[c]
      ? `<a class="tag" href="#" data-goto-cat="${esc(c)}">${esc(subInfo[c].pos.title === subInfo[c].sub.title ? subInfo[c].pos.title : subInfo[c].pos.title + " · " + subInfo[c].sub.title.toLowerCase())}</a>` : "").join("");
    const cyMy = CYBY.has(w.h) && CYBY.get(w.h).hskMy ? CYBY.get(w.h) : null;   // чэнъюй из тетради: уровень по курсу — только в карточке и в разделе «Чэнъюй»
    const lvl = cyMy ? `<span class="tag" title="В официальном списке HSK нет; уровень — по моему курсу">HSK ${cyMy.hsk} по курсу</span>` : w.hskMy ? `<span class="tag" title="В официальном списке HSK нет; уровень — по моему курсу">HSK ${w.hsk} по курсу</span>` : w.hsk ? `<span class="tag">HSK ${w.hsk === 7 ? "7–9" : w.hsk}</span>` : `<span class="tag">вне HSK</span>`;
    return `<div class="e-sense">` +
      `<div><span class="e-py">${esc(pyOf(w))}</span>${all && all.length > 1 ? sayBtn(w.h, w.p, `${w.h} ${pyOf(w)}`) : ""}` +
      (say ? ` <span class="e-say">произносится <a class="py" href="#r=${say.rule}" title="Почему: ${esc((ruleById.get(say.rule) || {}).title || "")}">${esc(say.py)}</a></span>` : "") + `</div>` +
      `<p class="e-ru">${w.color ? swatch(w, "swatch") + " " : ""}${esc(w.r)}</p>` +
      (w.n ? noteHTML(w.n, w.h) : "") +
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
        return `<div class="bk-cell"><a class="bk" href="${href(c)}"><span class="hz">${esc(c)}</span>` +
          `<span><span class="py">${esc(rd ? rd[0] : "")}</span> — <span class="m">${esc(rd ? rd[1] : "нет в словаре иероглифов")}</span></span>` +
          `<span class="more">${radByN.get(CHAR_RAD[c]) ? `ключ ${esc(radByN.get(CHAR_RAD[c]).r)}. ` : ""}${other ? "другое чтение: " + esc(other) + ". " : ""}${n > 1 ? "Ещё " + nWords(n - 1) + " с этим иероглифом" : ""}</span></a>` +
          (rd ? sayBtn(c, rd[0], `${c} ${rd[0]}`) : "") + `</div>`;
      }).join("") + `</div></section>`;
  }
  // ================= чэнъюи =================
  const CY = window.CHENGYU || [];
  const CYBY = new Map(CY.map(c => [c.h, c]));
  const CY_GROUPS = [["story", "С историей", "Выражения из древних книг: за каждым — притча, случай или строка поэта."],
    ["num", "С числами", "Числа в чэнъюях обычно значат не счёт, а «много», «полностью» или «вразнобой»."],
    ["daily", "На каждый день", "Чэнъюи, которые часто слышны в обычном разговоре."]];
  const OLD_TIP = "Древнекитайское значение: в современной речи иероглиф так почти не используют";
  function chengyuHTML(c) {
    const syl = c.p.split(" ");
    let k = 0;
    const cells = c.parts.map(pt => {
      const n = [...pt.h].length, py = syl.slice(k, k + n).join(" "); k += n;
      const now = [...pt.h].length === 1 && CH[pt.h] ? CH[pt.h].map(r => r[1]).join("; ") : "";
      return `<div class="cy-part${pt.old ? " old" : ""}"><a class="hz cy-ph" href="${href(pt.h)}">${esc(pt.h)}</a><span class="py">${esc(py)}</span>` +
        `<span class="cy-pm">${inline(pt.r)}</span>${pt.old ? `<span class="cy-old" title="${OLD_TIP}">др.-кит.</span>` : ""}` +
        `${pt.old && now ? `<span class="cy-now">сейчас: ${esc(now)}</span>` : ""}</div>`;
    }).join("");
    // если иероглиф повторяется (十全十美), разбор показывает его один раз — допишем слоги по порядку
    return `<section class="e-sec cy-sec"><h2 class="e-sec-h">Чэнъюй: разбор</h2>` +
      (c.lit ? `<p class="cy-lit"><span class="muted">Дословно:</span> ${esc(c.lit)}</p>` : "") +
      (AW.has(c.h) ? "" : `<p class="muted small">Живой записи этого чэнъюя пока нет, а склейка из отдельных слогов звучит неестественно, поэтому кнопки «Послушать» здесь нет.</p>`) +
      `<div class="cy-parts">${cells}</div>` +
      (c.parts.some(p => p.old) ? `<p class="muted small">Пометка <span class="cy-old">др.-кит.</span> — значение из вэньяня, древнего письменного языка. В современной речи иероглиф так почти не используют.</p>` : "") +
      `</section><section class="e-sec"><h2 class="e-sec-h">Откуда взялось</h2>` +
      (c.src ? `<p class="cy-src">${inline(c.src)}</p>` : "") + `<p class="cy-story">${inline(c.story || "")}</p>` +
      (c.use ? `<p class="tip"><b>Когда говорят:</b> ${esc(c.use)}</p>` : "") + `</section>`;
  }
  function viewChengyu() {
    const by = store.get("cyBy", "topic");
    const lvl = c => !c.hsk ? "" : c.hskMy ? `<span class="tag" title="В официальном списке HSK этого чэнъюя нет; уровень — по моему курсу">HSK ${c.hsk} по курсу</span>` : `<span class="tag" title="Уровень по официальному списку HSK 3.0 (2025)">${c.hsk === 7 ? "HSK 7–9" : "HSK " + c.hsk}</span>`;
    const card = c => {
      const w = (byH.get(c.h) || [])[0];
      return `<div class="cy-card"><a class="cy-hz hz" href="${href(c.h)}" lang="zh-Hans">${esc(c.h)}</a>` +
        `<div class="cy-body"><p class="cy-py"><span class="py">${esc(c.p)}</span>${w && AW.has(c.h) ? sayBtn(c.h, w.p, c.h) : ""}</p><p class="cy-r">${esc(c.r)}</p>` +
        (c.lit ? `<p class="cy-litm muted small">${esc(c.lit)}</p>` : "") +
        `<p class="cy-tags">${c.my ? `<span class="tag my">из тетради</span>` : ""}${lvl(c)}</p></div></div>`;
    };
    const n = window.ZTRAIN && window.ZTRAIN.cyCount ? window.ZTRAIN.cyCount() : 0;
    return `<h1 class="page-title">Чэнъюй <span class="hz">成语</span></h1>` +
      `<p class="page-lead">Чэнъюй — устойчивое выражение, обычно из четырёх иероглифов. Китайцы очень любят их и в речи, и на письме: четырьмя слогами можно сказать то, на что по-русски нужна целая фраза. Почти все чэнъюи пришли из вэньяня — древнего письменного языка, поэтому в них встречаются слова, которых в современной речи нет. У многих есть своя история: притча, случай из летописи или строка поэта. Чэнъюям уделяют много внимания и в HSK следующих уровней.</p>` +
      `<div class="cy-how"><h2 class="home-h">Как они устроены</h2><ul class="r-list">` +
      `<li><b>Четыре слога</b> — ритм два + два: 画蛇 · 添足.</li>` +
      `<li><b>Повтор по схеме</b>: 不…不… (不知不觉), 自…自… (自言自语), 各…各… (各式各样).</li>` +
      `<li><b>Числа</b> — не счёт, а «много» или «вразнобой»: 七嘴八舌, 千方百计.</li>` +
      `<li><b>Следы древнего языка</b>: 之 вместо 的, 而 «и, а», 其 «его», 莫 «никто не». В разборе такие иероглифы помечены <span class="cy-old">др.-кит.</span></li></ul>` +
      (n ? `<div class="rule-train"><button type="button" class="btn-go" data-cy-train>Потренировать чэнъюи</button><span class="muted small">значение, пропущенный иероглиф, чэнъюй по переводу</span></div>` : "") + `</div>` +
      `<div class="seg cy-seg" role="radiogroup" aria-label="Как сгруппировать">${[["topic", "По темам"], ["hsk", "По уровню HSK"]].map(([id, t]) =>
        `<button type="button" class="seg-btn" role="radio" aria-checked="${by === id}" data-cy-by="${id}">${t}</button>`).join("")}</div>` +
      (by === "hsk"
        ? `<p class="muted small">Уровни — по официальному списку слов HSK 3.0 (программа экзамена, ноябрь 2025). Почти все чэнъюи там на продвинутом уровне 7–9.</p>` + [1, 2, 3, 4, 5, 6, 7, 0].map(L => {
            const list = CY.filter(c => (c.hsk || 0) === L);
            if (!list.length) return "";
            const t = L === 0 ? "Вне списков HSK" : L === 7 ? "HSK 7–9" : L === 1 && list.every(c => c.hskMy) ? "HSK 1 по моему курсу" : `HSK ${L}`;
            const d = L === 1 ? "Чэнъюи из моей тетради: мы проходим их на первом уровне курса. В официальном списке HSK их нет." : L === 0 ? "Этих выражений нет в официальном списке HSK 3.0, но в речи они встречаются часто." : "";
            return `<section class="cy-group"><h2 class="home-h">${t} <span class="n">${list.length}</span></h2>${d ? `<p class="muted small">${d}</p>` : ""}<div class="cy-grid">${list.map(card).join("")}</div></section>`;
          }).join("")
        : CY_GROUPS.map(([g, t, d]) => { const list = CY.filter(c => c.g === g); return list.length ? `<section class="cy-group"><h2 class="home-h">${t} <span class="n">${list.length}</span></h2><p class="muted small">${d}</p><div class="cy-grid">${list.map(card).join("")}</div></section>` : ""; }).join(""));
  }
  // ================= звуки: инициали, финали, Палладий =================
  const SND = window.SOUNDS || null;
  // какой записанный слог сыграть для слога без тона: сначала 1-й тон, потом остальные; синтез не берём
  let ASTTS = null;
  function sylKey(b) {
    if (!ASTTS) ASTTS = new Set(AUD.stts || []);
    // лучшая запись слога подобрана при сборке (tools/sounds.py): живая запись дикторши, без обрезков из начала слов
    const best = SND && SND.best && SND.best[b.replace(/v/g, "ü")];
    if (best && AS.has(best)) return best;
    b = b.replace(/ü/g, "v");
    for (const t of "12345") if (AS.has(b + t) && !ASTTS.has(b + t)) return b + t;
    return null;
  }
  function sylChip(b) {
    const k = sylKey(b), shown = k ? markTone(k.slice(0, -1), +k.slice(-1)) : b;
    return k ? `<button type="button" class="syl-chip" data-syl="${k}" title="Послушать ${esc(shown)}"><span class="py">${esc(shown)}</span>${ICON_SOUND}</button>`
      : `<span class="syl-chip off" title="Записи этого слога нет"><span class="py">${esc(b)}</span></span>`;
  }
  function viewSounds() {
    if (!SND) return `<h1 class="page-title">Звуки</h1><p class="page-lead">Данные не загрузились.</p>`;
    const tab = store.get("sndTab", "init");
    const tabs = [["init", "Инициали"], ["fin", "Финали"], ["pal", "Таблица Палладия"]];
    let html = `<h1 class="page-title">Звуки и Палладий</h1>` +
      `<p class="page-lead">Китайский слог состоит из трёх частей: <b>инициаль</b> (声母 shēngmǔ) — начальный согласный, <b>финаль</b> (韵母 yùnmǔ) — всё, что после него, и <b>тон</b>. В слоге <span class="py">hǎo</span> инициаль h, финаль ao, тон 3-й. Инициали бывает и нет: в <span class="py">ài</span> её нет. Нажми на слог, чтобы послушать.</p>` +
      `<div class="seg" role="radiogroup" aria-label="Раздел">${tabs.map(([id, t]) => `<button type="button" class="seg-btn" role="radio" aria-checked="${tab === id}" data-snd-tab="${id}">${t}</button>`).join("")}</div>`;
    if (tab === "init") {
      html += `<p class="muted small">21 инициаль. Многие идут парами: <b>без придыхания</b> (b, d, g, j, zh, z) и <b>с придыханием</b> (p, t, k, q, ch, c) — с сильным выдохом, как будто задуваешь свечу. Звонких согласных, как русские «б», «д», «г», в китайском нет: b, d, g — глухие, но мягкие. Буквы y и w — не инициали: так пишут слоги, которые начинаются с i, u, ü.</p>`;
      SND.initials.forEach(([g, d, list]) => {
        html += `<section class="snd-group"><h2 class="home-h">${esc(g)}</h2><p class="muted small">${esc(d)}</p><div class="tbl-wrap"><table class="snd-tbl"><thead><tr><th>Звук</th><th>Как произносится</th><th>Похоже на</th><th>Послушать</th></tr></thead><tbody>` +
          list.map(([b, desc, ex, ru]) => `<tr><td class="snd-k py">${esc(b)}</td><td>${inline(desc)}</td><td class="snd-ru">${esc(ru)}</td><td class="snd-ex">${ex.map(sylChip).join("")}</td></tr>`).join("") +
          `</tbody></table></div></section>`;
      });
    } else if (tab === "fin") {
      html += `<p class="muted small">Финаль — гласная часть слога, иногда с -n или -ng на конце. Если инициали нет, финаль пишут по особым правилам: i → yi, u → wu, ü → yu, ie → ye и т. д. Это только запись — звучит так же.</p>`;
      SND.finals.forEach(([g, d, list]) => {
        html += `<section class="snd-group"><h2 class="home-h">${esc(g)}</h2><p class="muted small">${esc(d)}</p><div class="tbl-wrap"><table class="snd-tbl"><thead><tr><th>Финаль</th><th>Как произносится</th><th>Как пишется</th><th>Послушать</th></tr></thead><tbody>` +
          list.map(([f, desc, sp, ex]) => `<tr><td class="snd-k py">${esc(f)}</td><td>${inline(desc)}</td><td class="snd-sp">${esc(sp)}</td><td class="snd-ex">${ex.map(sylChip).join("")}</td></tr>`).join("") +
          `</tbody></table></div></section>`;
      });
      html += `<p class="tip"><b>-n или -ng?</b> Это разные слоги: 安 ān и 昂 áng, 金 jīn и 京 jīng. При -n кончик языка в конце касается бугорка за зубами, при -ng язык оттянут назад, а звук уходит в нос.</p>`;
    } else {
      const q = store.get("palQ", "");
      html += `<div class="pal-about"><p><b>Система Палладия</b> — принятый в России способ записывать китайские слоги русскими буквами. Её в XIX веке составил синолог архимандрит Палладий (Пётр Кафаров), долго живший в Пекине, а закрепил вышедший в 1888 году китайско-русский словарь, который он готовил вместе с П. С. Поповым. По Палладию пишут китайские имена и названия в русских книгах, на картах и в новостях: 毛泽东 Máo Zédōng — Мао Цзэдун, 青岛 Qīngdǎo — Циндао, 习 Xí — Си.</p>` +
        `<p>Это способ записи, а не подсказка к произношению: x — это «с» только на письме, а звучит мягкое «сь» с шипением. Произношение — во вкладках «Инициали» и «Финали».</p>` +
        `<ul class="r-list"><li>j и z → цз, q и c → ц, x и s → с, zh → чж, r → ж.</li><li>-n → нь, -ng → н: 安 an — ань, 昂 ang — ан.</li><li>i после z, c, s → ы (四 si — сы), после zh, ch, sh, r → и (是 shi — ши).</li><li>yi → и, you → ю, ye → е; hui → хуэй, но dui → дуй, gui → гуй.</li>` +
        `<li>Некоторые названия пишут по традиции, а не по Палладию: 北京 Běijīng — Пекин (по системе было бы Бэйцзин), 广州 — Гуанчжоу, но Кантон в старых книгах.</li></ul></div>` +
        `<input class="pal-q" id="palq" type="search" value="${esc(q)}" placeholder="Найти слог: zhong или чжун" autocomplete="off" spellcheck="false">` +
        `<div id="pal-list">${palHTML(q)}</div>`;
    }
    return html;
  }
  function palHTML(q) {
    q = String(q || "").trim().toLowerCase().replace(/v/g, "ü");
    const hit = ([p, r]) => !q || p.startsWith(q) || r.startsWith(q);
    const out = SND.pall.map(([g, list]) => {
      const l = list.filter(hit);
      if (!l.length) return "";
      return `<section class="pal-g"><h3 class="pal-h">${g}</h3><div class="pal-grid">${l.map(([p, r]) => {
        const k = sylKey(p);
        return `<${k ? `button type="button" data-syl="${k}" title="Послушать"` : "span"} class="pal-c${k ? "" : " off"}"><span class="py">${esc(p)}</span><span class="pal-d">—</span><span class="pal-r">${esc(r)}</span></${k ? "button" : "span"}>`;
      }).join("")}</div></section>`;
    }).join("");
    return out || `<p class="muted">Такого слога нет. Пиши латиницей (zhong) или по-русски (чжун).</p>`;
  }
  function playSyl(k, btn) {
    stopSound();
    const token = sayToken, clips = [{ src: `audio/s/${k}.mp3` }];
    if (btn) btn.classList.add("playing");
    playBuffers(clips, token).then(sec => new Promise(ok => setTimeout(ok, sec * 1000)))
      .catch(() => playElements(clips, token)).catch(() => {}).then(() => btn && btn.classList.remove("playing"));
  }
  function readingsHTML(c) {
    const rd = CH[c];
    if (!rd) return "";
    return `<section class="e-sec"><h2 class="e-sec-h">Иероглиф ${esc(c)}: ${rd.length > 1 ? "чтения и значения" : "значение"}</h2>` +
      `<ul class="readings">${rd.map(r => `<li>${sayBtn(c, r[0], `${c} ${r[0]}`)}<span class="py">${esc(r[0])}</span> — ${esc(r[1])}</li>`).join("")}</ul></section>`;
  }
  // Сочетания: слова, в которые входит h, в виде «часть + h + часть = слово»
  function piece(s) {
    if (!s) return "";
    const known = byH.has(s) || CH[s];
    return known ? `<a class="pc" href="${href(s)}">${esc(s)}</a>` : `<span class="pc">${esc(s)}</span>`;
  }
  // Общая и полная форма глагола: 吃 ↔ 吃饭, 看 ↔ 看见 (данные из src/forms.txt)
  function formsHTML(h, entries) {
    const T = { vo: "глагол + «дежурное» дополнение", res: "глагол + результат" };
    const lk = x => `<a href="${href(x)}">${esc(x)}</a>`;
    const rule = ` <a class="lk" href="#r=verb-forms">Правило</a>`;
    const me = entries.find(w => w.fb);
    if (me) return `<p class="e-form"><span class="e-form-k">Общий глагол</span> ${lk(me.fb)} · полная форма: ${T[me.ft] || ""}.${rule}</p>`;
    const fulls = [...new Set(WORDS.filter(w => w.fb === h).map(w => w.h))];
    if (!fulls.length) return "";
    return `<p class="e-form"><span class="e-form-k">Полная форма</span> ${fulls.map(lk).join(", ")} — так глагол обычно звучит без своего дополнения.${rule}</p>`;
  }
  function combosHTML(h) {
    const list = WORDS.filter(w => w.h !== h && w.h.includes(h));
    const seen = new Set();
    const uniq = list.filter(w => !seen.has(w.h) && seen.add(w.h));
    if (!uniq.length) return "";
    const pos = w => w.h.startsWith(h) ? 0 : w.h.endsWith(h) ? 2 : 1;
    const full = w => w.fb === h ? 0 : 1;   // полная форма глагола (吃 → 吃饭) — первой и выделена
    uniq.sort((a, b) => full(a) - full(b) || pos(a) - pos(b) || a.h.length - b.h.length || cmpKey(a, b));
    const line = w => {
      const k = w.h.indexOf(h), pre = w.h.slice(0, k), post = w.h.slice(k + h.length);
      const parts = [];
      if (pre) parts.push(piece(pre));
      parts.push(`<span class="pc cur">${esc(h)}</span>`);
      if (post) parts.push(piece(post));
      return `<div class="combo${w.fb === h ? " combo-main" : ""}">${parts.join(`<span class="op">+</span>`)}<span class="op">=</span>` +
        `<a class="res" href="${href(w.h)}">${esc(w.h)}</a> <span class="py">${esc(pyOf(w))}</span> <span class="ru">— ${esc(w.r)}</span>` +
        (w.fb === h ? ` <a class="combo-tag" href="#r=verb-forms" title="Правило «Глагол и его полная форма»">полная форма</a>` : "") + `</div>`;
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
    RULES.forEach(r => String(r.body).split("\n").filter(l => l.startsWith("ex:")).forEach(l => add(splitEx(l.slice(3)))));
    if (!out.length) return "";
    return `<section class="e-sec"><h2 class="e-sec-h">Встречается в примерах</h2>${exList(out, h)}</section>`;
  }
  function openEntry(h) {
    const entries = byH.get(h) || [];
    const isChar = [...h].length === 1 && CH[h];
    if (!entries.length && !isChar) { closeEntry(); return; }
    const hzLinks = [...h].length > 1 ? [...h].map(c => `<a href="${href(c)}" title="Иероглиф ${esc(c)}">${esc(c)}</a>`).join("") : esc(h);
    const groups = [...new Set(entries.flatMap(w => groupsOf.get(w) || []))];
    const noRec = CYBY.has(h) && !AW.has(h);
    let html = `<div class="sheet-bar"><span class="sheet-nav"><button type="button" class="btn" data-close aria-label="Закрыть карточку">✕ Закрыть</button>${backBtn()}</span>` +
      `<span${noRec ? " hidden" : ""}><button type="button" class="btn" data-say="${esc(h)}" data-py="${esc(entries[0] ? entries[0].p : (CH[h] || [[""]])[0][0])}"` +
      ` title="${ATTS.has(h) ? "Синтез речи: тоны взяты из словаря" : AST.has(h) ? "Собрано из записей носителя языка (слоги и части слова)" : "Запись носителя языка"}">${ICON_SOUND}Послушать</button></span></div>`;
    html += `<div class="e-head"><h1 class="e-hz" id="entry-title">${hzLinks}</h1></div>`;
    if (entries.length) html += entries.map(senseHTML).join("");
    else html += `<p class="e-ru muted">Отдельного слова ${esc(h)} в словаре нет — это иероглиф, который встречается в словах ниже.</p>`;
    html += formsHTML(h, entries);
    html += CYBY.has(h) ? chengyuHTML(CYBY.get(h)) : breakdownHTML(h, entries);
    if (isChar) html += readingsHTML(h) + charRadHTML(h);
    const rs = rulesOfH.get(h) || [];
    if (rs.length) html += `<section class="e-sec"><h2 class="e-sec-h">Правила</h2>${ruleLinksHTML(rs)}</section>`;
    html += groups.map(g => `<div class="e-sec">${groupBox(g, entries.find(w => g.members.includes(w)))}</div>`).join("");
    html += combosHTML(h);
    html += siblingsHTML(h);
    html += moreExamplesHTML(h, entries);
    html += `<section class="e-sec"><h2 class="e-sec-h">Порядок черт</h2><div class="btn-row"><button type="button" class="btn" data-strokes="${esc(h)}">Показать, как писать</button>` +
      `<button type="button" class="btn" data-practice="${esc(h)}">Написать самому</button></div><div class="strokes" id="strokes"></div></section>`;
    if (window.ZTRAIN) html += window.ZTRAIN.entryHTML(h, entries);
    sheet.innerHTML = html;
    if (sheet.hidden) lastFocus = document.activeElement;
    sheet.hidden = false; backdrop.hidden = false;
    document.body.style.overflow = "hidden";
    sheet.scrollTop = 0;
    sheet.focus({ preventScroll: true });
    document.title = `${h} — Zidden`;
  }
  function charTiles(list) {
    return `<div class="mini-grid">${list.map(c => {
      const rd = (CH[c] || [])[0];
      return `<a class="mtile" href="${href(c)}"><span class="hz">${esc(c)}</span><span class="py">${esc(rd ? rd[0] : "")}</span><span class="m">${esc(rd ? rd[1].split(/[;,(]/)[0] : "")}</span></a>`;
    }).join("")}</div>`;
  }
  function radLink(r, form) {
    return `<a class="rad-chip" href="#k=${r.n}" title="Ключ № ${r.n}: ${esc(r.m)}"><span class="hz">${esc(form || r.r)}</span>` +
      `<span>${r.nm ? `<span class="hz">${esc(r.nm)}</span> ` : ""}<span class="m">${esc(r.m.split(/[;(]/)[0].trim())}</span></span></a>`;
  }
  function partLink(p) {
    if (CH[p]) return `<a class="pc" href="${href(p)}">${esc(p)}</a>`;
    const r = formRad.get(p);
    if (r) return `<a class="pc" href="#k=${r.n}" title="Ключ: ${esc(r.m)}">${esc(p)}</a>`;
    return `<span class="pc">${esc(p)}</span>`;
  }
  // Ключ у иероглифа один — по нему иероглиф ищут в словаре. А частей обычно несколько, и многие из них
  // тоже входят в 214 ключей. Поэтому показываем состав вглубь: 蓝 = 艹 + 监, 监 = 皿 + черты — до ключей.
  function partNode(p) {
    if (p === "？") return `<span class="pc pc-unk" title="Кусок из нескольких черт: отдельным иероглифом или ключом он не бывает, поэтому названия у него нет"><span class="unk-box" aria-hidden="true"></span><small>черты</small></span>`;
    const r = formRad.get(p);
    if (r) return `<a class="pc pc-rad" href="#k=${r.n}" title="Ключ № ${r.n}: ${esc(r.m)}"><span class="hz">${esc(p)}</span><small>${esc(r.m.split(/[;(,]/)[0].trim())}</small></a>`;
    return partLink(p);
  }
  function charRadHTML(c) {
    const r = radByN.get(CHAR_RAD[c]);
    const top = CHAR_PARTS[c] || [];
    if (!r && !top.length) return "";
    const form = r && [r.r, ...r.v].find(f => top.includes(f));
    // строки разбора: сам иероглиф, потом каждая составная часть, которая сама делится и не является ключом
    const lines = [], seen = new Set([c]), inside = new Map();
    let hasUnk = false;
    const walk = (x, depth) => {
      let ps = CHAR_PARTS[x] || [];
      if (!ps.length || (depth && formRad.has(x))) return;
      if (ps.length === 1) ps = [...ps, "？"];  // одна известная часть — значит, другую база не разобрала
      if (ps.filter(p => p !== "？").length < 1) return;
      if (ps.includes("？")) hasUnk = true;
      lines.push(`<div class="combo parts-of${depth ? " sub" : ""}"><span class="pc pc-main hz">${esc(x)}</span><span class="op">=</span>${ps.map(partNode).join(`<span class="op">+</span>`)}</div>`);
      for (const p of ps) {
        const pr = formRad.get(p);
        if (pr && !(r && pr.n === r.n)) inside.set(pr.n, [pr, p]);
        if (!seen.has(p) && depth < 3) { seen.add(p); walk(p, depth + 1); }
      }
    };
    walk(c, 0);
    const others = [...inside.values()];
    return `<section class="e-sec"><h2 class="e-sec-h">Ключ и состав</h2>` +
      `<div class="rad-line">${r ? `<span class="muted small">Главный ключ</span>${radLink(r, form)}` : ""}</div>` +
      (lines.length ? `<div class="rad-tree"><span class="muted small">Из чего состоит</span>${lines.join("")}</div>` : "") +
      (others.length ? `<div class="rad-line rad-others"><span class="muted small">Другие ключи внутри</span>${others.map(([o, f]) => radLink(o, f)).join("")}</div>` : "") +
      `<p class="muted small rad-note">Главный ключ у иероглифа всегда один — по нему иероглиф ищут в словаре. Остальные части тоже часто бывают ключами: они подписаны значением.${hasUnk ? " Пунктирная клетка «черты» — кусок из нескольких черт без собственного названия: сам по себе он не встречается." : ""}</p>` +
      `</section>`;
  }
  function openRadical(n) {
    const r = radByN.get(+n);
    if (!r) { closeEntry(); return; }
    const forms = [r.r, ...r.v];
    const syl = sylInfo(r.p), canSay = AS.has(syl.base + syl.tone);
    let html = `<div class="sheet-bar"><span class="sheet-nav"><button type="button" class="btn" data-close aria-label="Закрыть ключ">✕ Закрыть</button>${backBtn()}</span>` +
      `<button type="button" class="btn" data-view="radicals" data-close>Все ключи</button></div>` +
      `<p class="e-kicker">Ключ № ${r.n} из 214</p>` +
      `<div class="e-head"><h1 class="e-hz" id="entry-title">${esc(r.r)}</h1>${r.v.length ? `<span class="rad-alt hz" title="Другие формы">${esc(r.v.join(" "))}</span>` : ""}</div>` +
      `<div class="e-sense"><div><span class="e-py">${esc(r.p)}</span>${canSay ? sayBtn(r.r, r.p, `${r.r} ${r.p}`) : ""}</div>` +
      `<p class="e-ru">${esc(r.m)}</p>` +
      (r.nm ? `<p class="rad-name">Как называют: <span class="hz">${esc(r.nm)}</span> <span class="py">${esc(r.np)}</span> — «${esc(r.nr)}»</p>` : "") +
      `<div class="e-tags"><span class="tag">${r.s} ${plural(r.s, "черта", "черты", "черт")}</span>${r.top ? `<span class="tag my">стоит выучить первым</span>` : ""}</div></div>`;
    html += `<section class="e-sec"><h2 class="e-sec-h">Как писать</h2><p class="muted small" style="margin:0 0 8px">Нажми на клетку, чтобы повторить анимацию.</p><div class="strokes" data-autostrokes="${esc(forms.filter(f => STROKE_SET.has(f)).join(""))}"></div></section>`;
    if (r.ch.length) html += `<section class="e-sec"><h2 class="e-sec-h">Иероглифы с этим ключом <span class="n">${r.ch.length}</span></h2>${charTiles(r.ch)}</section>`;
    if (r.part.length) html += `<section class="e-sec"><h2 class="e-sec-h">Входит как часть <span class="n">${r.part.length}</span></h2><p class="muted small" style="margin:0 0 8px">Ключ у этих иероглифов другой, но ${esc(r.r)} в них есть.</p>${charTiles(r.part)}</section>`;
    if (!r.ch.length && !r.part.length) html += `<p class="muted" style="margin-top:20px">В иероглифах словаря этот ключ пока не встречается.</p>`;
    sheet.innerHTML = html;
    if (sheet.hidden) lastFocus = document.activeElement;
    sheet.hidden = false; backdrop.hidden = false;
    document.body.style.overflow = "hidden";
    sheet.scrollTop = 0;
    sheet.focus({ preventScroll: true });
    document.title = `Ключ ${r.r} — Zidden`;
    const box = sheet.querySelector("[data-autostrokes]");
    if (box && box.dataset.autostrokes) showStrokes(box.dataset.autostrokes, null, box, { caption: f => {
      const s = f === r.r ? r.s : r.vs[r.v.indexOf(f)];
      return s ? `${s} ${plural(s, "черта", "черты", "черт")}` : "";
    } });
  }
  // упражнение по правилу: собрать фразы из его примеров (тренажёр)
  function ruleTrainHTML(r) {
    const n = window.ZTRAIN && window.ZTRAIN.ruleCount ? window.ZTRAIN.ruleCount(r.id) : 0;
    const tone = n && window.ZTRAIN.ruleIsTone(r.id);
    return n >= 2 ? `<section class="e-sec"><h2 class="e-sec-h">Потренировать</h2><p class="muted small">${tone ? `Угадай, как на самом деле звучат ${n} ${plural(n, "слово", "слова", "слов")} из этого правила.` : `Собери по переводу ${n} ${plural(n, "фразу", "фразы", "фраз")} из примеров этого правила.`}</p>` +
      `<button type="button" class="btn-go" data-rule-train="${esc(r.id)}">${tone ? "Проверить себя" : "Собрать фразы"}</button></section>` : "";
  }
  function openRule(id) {
    const r = ruleById.get(id);
    if (!r) { closeEntry(); return; }
    sheet.innerHTML = `<div class="sheet-bar"><span class="sheet-nav"><button type="button" class="btn" data-close aria-label="Закрыть правило">✕ Закрыть</button>${backBtn()}</span>` +
      `<button type="button" class="btn" data-goto-rule="${esc(r.id)}">Все правила</button></div>` +
      `<p class="e-kicker">Правило · ${esc(secTitle(r.sec))}</p>` + ruleHTML(r, { h1: true }) + ruleTrainHTML(r);
    if (sheet.hidden) lastFocus = document.activeElement;
    sheet.hidden = false; backdrop.hidden = false;
    document.body.style.overflow = "hidden";
    sheet.scrollTop = 0;
    sheet.focus({ preventScroll: true });
    document.title = `${r.title.replace(/\*\*/g, "")} — Zidden`;
  }
  function closeEntry() {
    if (sheet.hidden) return;
    sheet.hidden = true; backdrop.hidden = true; sheet.innerHTML = "";
    document.body.style.overflow = "";
    document.title = "Zidden — китайский словарь с тренажёром: HSK 1, иероглифы, произношение";
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  // ================= звук и порядок черт =================
  // Каждое слово озвучено целиком: запись носителя, собранное из её же записей слов и слогов
  // или синтез с тонами из словаря; отдельные иероглифы — записи слогов. Если записи нет — слово собирается из слогов, а если нет
  // и их — читает голос браузера.
  const AUD = window.AUDIO || { s: [], w: [] };
  const AS = new Set(AUD.s), AW = new Set(AUD.w), ATTS = new Set(AUD.tts || []), AST = new Set(AUD.st || []);
  const wid = h => [...h].map(c => c.codePointAt(0).toString(16)).join("-");
  function sylClip(base, tone, prev, last) {
    if (base === "r") return AS.has("r5") ? { src: "audio/s/r5.mp3", gain: 0.7 } : null;
    if (tone === 5) {
      if (AS.has(base + "5")) return { src: `audio/s/${base}5.mp3`, gain: 0.8 };
      // лёгкий тон: коротко и тише; после 3-го тона он выше, после остальных — ниже
      const t = prev === 3 || prev === undefined ? 1 : 3;
      return AS.has(base + t) ? { src: `audio/s/${base}${t}.mp3`, cut: t === 3 ? 0.45 : 0.55, gain: 0.7 } : null;
    }
    if (!AS.has(base + tone)) return null;
    // 3-й тон не в конце слова звучит «половинкой»: только низкая часть
    return { src: `audio/s/${base}${tone}.mp3`, cut: tone === 3 && !last ? 0.6 : 0 };
  }
  function planSay(h, py) {
    const syl = String(py || "").trim().split(/\s+/).filter(Boolean);
    if ([...h].length > 1 && AW.has(h)) return [{ src: `audio/w/${wid(h)}.mp3` }];
    if (CYBY.has(h)) return null;   // чэнъюй без живой записи: склейку по слогам не играем
    if (!syl.length || syl.length !== [...h].length) return null;
    if (syl.length === 1) {
      const x = sylInfo(syl[0]), k = x.base + x.tone;
      return AS.has(k) ? [{ src: `audio/s/${k}.mp3` }] : null;
    }
    // запасной путь (если для слова нет записи): по слогам с паузами между ними
    const { info, out } = sandhi({ h, syl });
    const clips = info.map((x, k) => sylClip(x.base, out[k], out[k - 1], k === info.length - 1 || info[k + 1].base === "r"));
    return clips.every(Boolean) ? clips : null;
  }
  let actx = null, live = [], liveEl = null, sayToken = 0;
  function audioCtx() {
    if (!actx) { const C = window.AudioContext || window.webkitAudioContext; if (C) actx = new C(); }
    return actx;
  }
  const bufs = new Map();
  function loadBuf(src) {
    if (!bufs.has(src)) {
      const p = fetch(src).then(r => { if (!r.ok) throw new Error(src); return r.arrayBuffer(); })
        .then(b => new Promise((ok, no) => audioCtx().decodeAudioData(b, ok, no)));
      p.catch(() => bufs.delete(src));
      bufs.set(src, p);
    }
    return bufs.get(src);
  }
  function stopSound() {
    sayToken++;
    live.forEach(n => { try { n.stop(); } catch (e) { /* уже остановлен */ } });
    live = [];
    if (liveEl) { liveEl.pause(); liveEl = null; }
    if ("speechSynthesis" in window) speechSynthesis.cancel();
  }
  async function playBuffers(clips, token) {
    // открыт как файл: fetch к локальным файлам запрещён, сразу идём через <audio>
    if (location.protocol === "file:") throw new Error("file://");
    const c = audioCtx();
    if (!c) throw new Error("no WebAudio");
    if (c.state === "suspended") await c.resume();
    const list = await Promise.all(clips.map(k => loadBuf(k.src)));
    if (token !== sayToken) return 0;
    let t = c.currentTime + 0.03;
    const t0 = t;
    list.forEach((buf, k) => {
      const cl = clips[k], dur = buf.duration * (cl.cut || 1), g0 = cl.gain || 1;
      const src = c.createBufferSource(), g = c.createGain();
      src.buffer = buf;
      g.gain.setValueAtTime(g0, t);
      if (cl.cut) { g.gain.setValueAtTime(g0, Math.max(t, t + dur - 0.05)); g.gain.linearRampToValueAtTime(0, t + dur); }
      src.connect(g); g.connect(c.destination);
      src.start(t, 0, dur);
      live.push(src);
      if (clips[k + 1]) t += dur + 0.07; else t += dur;
    });
    return t - t0;
  }
  // Запасной путь без Web Audio (например, сайт открыт как файл): по очереди через <audio>
  function playElements(clips, token) {
    return new Promise((ok, no) => {
      let k = 0;
      const next = () => {
        if (token !== sayToken) return ok();
        if (k >= clips.length) return ok();
        const cl = clips[k++], a = new Audio(cl.src);
        let done = false;
        const fin = () => { if (done) return; done = true; a.pause(); next(); };
        a.volume = Math.min(1, cl.gain || 1);
        a.onended = fin;
        a.onerror = () => { if (!done) { done = true; no(new Error(cl.src)); } };
        if (cl.cut) a.onloadedmetadata = () => setTimeout(fin, a.duration * cl.cut * 1000);
        liveEl = a;
        a.play().catch(e => { if (!done) { done = true; no(e); } });
      };
      next();
    });
  }
  function zhVoice() {
    const vs = speechSynthesis.getVoices().filter(v => /^(zh|cmn)/i.test(v.lang) && !/HK|TW|yue/i.test(v.lang + v.name));
    const pref = [/Xiaoxiao/i, /Yunxi|Xiaoyi|Yunjian|Yunyang/i, /Natural|Online/i, /Google/i, /Tingting|婷婷|Lili|Yu-shu/i];
    for (const re of pref) { const v = vs.find(v => re.test(v.name)); if (v) return v; }
    return vs[0] || null;
  }
  function ttsSay(text) {
    if (!("speechSynthesis" in window)) return false;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "zh-CN"; u.rate = 0.85;
    const v = zhVoice();
    if (v) u.voice = v;
    speechSynthesis.speak(u);
    return true;
  }
  function say(h, py, btn) {
    stopSound();
    const token = sayToken;
    const clips = planSay(h, py);
    const mark = on => { if (btn) btn.classList.toggle("playing", on); };
    const fallback = () => { if (token === sayToken && !ttsSay(h) && btn) btn.title = "Не удалось воспроизвести звук"; };
    if (!clips) { if (!CYBY.has(h)) fallback(); return; }
    mark(true);
    playBuffers(clips, token)
      .then(sec => new Promise(ok => setTimeout(ok, sec * 1000)))
      .catch(() => playElements(clips, token))
      .catch(fallback)
      .then(() => mark(false));
  }
  // Порядок черт: библиотека Hanzi Writer и контуры черт лежат в самом сайте (js/vendor, strokes/);
  // для иероглифов, которых там нет, данные берутся из интернета.
  let writerLoading = null;
  function loadWriter() {
    if (window.HanziWriter) return Promise.resolve();
    if (writerLoading) return writerLoading;
    writerLoading = new Promise((ok, fail) => {
      const s = document.createElement("script");
      s.src = "js/vendor/hanzi-writer.min.js";
      s.onload = ok; s.onerror = () => { writerLoading = null; fail(); };
      document.head.appendChild(s);
    });
    return writerLoading;
  }
  function charData(c, ok, fail) {
    const get = u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.json(); });
    const cdn = () => get(`https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0/${encodeURIComponent(c)}.json`);
    (STROKE_SET.has(c) && location.protocol !== "file:" ? get(`strokes/${wid(c)}.json`).catch(cdn) : cdn()).then(ok, fail);
  }
  // Анимация порядка черт — свой проигрыватель: пауза, шаг назад / вперёд, с начала.
  // Черта «прорисовывается» толстой линией по её средней линии, обрезанной по контуру черты (как в Hanzi Writer).
  function showStrokes(h, btn, box, opt) {
    box = box || $("#strokes"); opt = opt || {};
    if (box._player) box._player.stop();
    box.innerHTML = `<span class="muted small">Загружаю…</span>`;
    const chars = [...h];
    Promise.all(chars.map(c => new Promise(ok => charData(c, ok, () => ok(null))))).then(datas => {
      box.innerHTML = "";
      const all = [];   // все черты слова подряд: {el, len, dur}
      const NS = "http://www.w3.org/2000/svg";
      const mk = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
      chars.forEach((c, ci) => {
        const fig = document.createElement("figure"); fig.className = "stroke-fig";
        const cell = document.createElement("div"); cell.className = "stroke-cell"; cell.title = "Нажми — пауза / продолжить";
        fig.appendChild(cell);
        const cap = opt.caption && opt.caption(c);
        if (cap) { const fc = document.createElement("figcaption"); fc.textContent = cap; fig.appendChild(fc); }
        box.appendChild(fig);
        const d = datas[ci];
        if (!d) { cell.textContent = "нет данных"; return; }
        const svg = mk("svg", { viewBox: "0 0 1024 1024", class: "stroke-svg", "aria-label": `Порядок черт: ${c}`, role: "img" }, cell);
        const g = mk("g", { transform: "translate(0, 900) scale(1, -1)" }, svg);
        const rad = new Set(d.radStrokes || []);
        d.strokes.forEach((path, i) => {
          mk("path", { d: path, class: "st-outline" }, g);
          const id = `st-${Math.random().toString(36).slice(2)}`;
          const cp = mk("clipPath", { id }, g); mk("path", { d: path }, cp);
          const pts = d.medians[i];
          const line = mk("path", { d: "M " + pts.map(p => p.join(" ")).join(" L "), class: "st-ink" + (rad.has(i) ? " rad" : ""), "clip-path": `url(#${id})` }, g);
          let len = 0; for (let k = 1; k < pts.length; k++) len += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
          len += 200;   // запас под толщину: линия должна закрыть и концы черты
          line.style.strokeDasharray = `${len} ${len}`;
          line.style.strokeDashoffset = len;
          all.push({ el: line, len, dur: Math.max(280, Math.min(900, len * 0.9)) });
        });
        cell.addEventListener("click", () => P.toggle());
      });
      if (!all.length) return;
      // кнопки управления
      const bar = document.createElement("div");
      bar.className = "stroke-ctl";
      const ic = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
      const I = {
        back: ic('<path d="M6 5v14"/><path d="M18 6l-8 6 8 6z" class="f"/>'),
        play: ic('<path d="M8 5.5v13l11-6.5z" class="f"/>'),
        pause: ic('<path d="M8.5 5.5v13M15.5 5.5v13"/>'),
        fwd: ic('<path d="M18 5v14"/><path d="M6 6l8 6-8 6z" class="f"/>'),
        again: ICON_REDRAW
      };
      bar.innerHTML = `<button type="button" class="st-b" data-st="back" aria-label="Шаг назад" title="Шаг назад">${I.back}</button>` +
        `<button type="button" class="st-b st-play" data-st="toggle" aria-label="Пауза">${I.pause}</button>` +
        `<button type="button" class="st-b" data-st="fwd" aria-label="Следующая черта" title="Следующая черта">${I.fwd}</button>` +
        `<button type="button" class="st-b" data-st="again" aria-label="Сначала" title="Сначала">${I.again}</button>` +
        `<span class="st-count muted small" aria-live="polite"></span>`;
      box.appendChild(bar);
      const playBtn = bar.querySelector(".st-play"), count = bar.querySelector(".st-count");
      let k = 0, playing = false, timer = 0, run = 0, raf = 0;
      const set = (i, on) => {
        const st = all[i];
        st.el.style.transition = "none";
        st.el.style.strokeDashoffset = on ? 0 : st.len;
        st.el.classList.remove("now");
      };
      // плавная прорисовка черты: dir = 1 — пишем (от начала к концу), -1 — стираем обратно к началу
      const animate = (i, dir, slow, done) => {
        // отсчёт — с первого кадра: если браузер занят (строит карточку), анимация не «проскакивает» целиком
        const st = all[i], dur = st.dur * (slow ? 1.8 : 1);
        let t0 = null;
        const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        st.el.style.transition = "none"; st.el.classList.add("now");
        let el = 0;
        const frame = () => {
          // время копится по кадрам, и один кадр — не больше 50 мс: если телефон «задумался»
          // (строит карточку, грузит звук), черта не проскакивает целиком, а продолжает с того же места
          const now = performance.now();
          if (t0 !== null) el += Math.min(50, now - t0);
          t0 = now;
          const t = Math.min(1, el / dur), p = dir > 0 ? ease(t) : 1 - ease(t);
          st.el.style.strokeDashoffset = st.len * (1 - p);
          if (t < 1) raf = requestAnimationFrame(frame);
          else { st.el.classList.remove("now"); if (dir < 0) st.el.style.strokeDashoffset = st.len; done(); }
        };
        raf = requestAnimationFrame(frame);
      };
      const ui = () => {
        playBtn.innerHTML = playing ? I.pause : I.play; playBtn.setAttribute("aria-label", playing ? "Пауза" : "Смотреть дальше"); playBtn.classList.toggle("on", playing);
        count.textContent = `черта ${Math.min(k, all.length)} из ${all.length}`;
        bar.querySelector('[data-st="back"]').disabled = k === 0;
        bar.querySelector('[data-st="fwd"]').disabled = k >= all.length;
      };
      // одна черта; по окончании — следующая, если идёт просмотр
      const step = (id, slow) => {
        if (k >= all.length) { playing = false; ui(); return; }
        animate(k, 1, slow, () => {
          if (id !== run) return;
          k++; ui();
          if (playing && k < all.length) timer = setTimeout(() => id === run && step(id), 180);
          else { playing = false; ui(); }
        });
      };
      const cancel = () => {   // остановить; недорисованная черта убирается — видно ровно k готовых черт
        run++; clearTimeout(timer); cancelAnimationFrame(raf);
        all.forEach((st, i) => { if (i >= k) set(i, false); else set(i, true); });
      };
      const P = box._player = {
        play() { if (k >= all.length) { all.forEach((_, i) => set(i, false)); k = 0; } playing = true; ui(); step(++run); },
        pause() { playing = false; cancel(); ui(); },
        toggle() { playing ? P.pause() : P.play(); },
        fwd() { playing = false; cancel(); if (k < all.length) { ui(); step(++run, true); } },   // шагом — медленнее, чтобы было видно направление
        back() {
          playing = false; cancel();
          if (k > 0) { k--; ui(); const id = ++run; animate(k, -1, true, () => { if (id === run) ui(); }); }
          else ui();
        },
        again() { cancel(); all.forEach((_, i) => set(i, false)); k = 0; P.play(); },
        stop() { playing = false; run++; clearTimeout(timer); cancelAnimationFrame(raf); }
      };
      bar.addEventListener("click", e => { const b = e.target.closest("[data-st]"); if (b && !b.disabled) P[b.dataset.st](); });
      ui();
      requestAnimationFrame(() => P.play());
    }).catch(() => { box.innerHTML = `<span class="muted small">Не удалось загрузить анимацию.</span>`; });
  }
  // Прописи: пишешь сам, Hanzi Writer проверяет каждую черту
  // ---------- проверка черт в прописях ----------
  // Встроенная проверка Hanzi Writer требует, чтобы начало и конец черты почти совпали с образцом,
  // поэтому короткая, но верная черта не засчитывается. Мягкая проверка смотрит на суть: черта лежит
  // близко к образцу, идёт в ту же сторону и покрывает заметную его часть. Если черта больше похожа
  // на другую, ещё не написанную, — это ошибка порядка, и она не засчитывается.
  const WCHECK = {
    soft: { t: "мягкая", leniency: 1.3, own: true },
    normal: { t: "обычная", leniency: 1, own: false },
    strict: { t: "строгая", leniency: 0.7, own: false }
  };
  const writeCheckId = () => WCHECK[store.get("writeCheck", "soft")] ? store.get("writeCheck", "soft") : "soft";
  /*STROKEFIT*/
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function resample(ps, n) {
    const cum = [0];
    for (let i = 1; i < ps.length; i++) cum.push(cum[i - 1] + dist(ps[i], ps[i - 1]));
    const L = cum[cum.length - 1], out = [];
    if (!L) return ps.slice(0, 1);
    for (let k = 0, j = 1; k < n; k++) {
      const d = L * k / (n - 1);
      while (j < ps.length - 1 && cum[j] < d) j++;
      const seg = cum[j] - cum[j - 1] || 1, t = Math.min(1, Math.max(0, (d - cum[j - 1]) / seg));
      out.push({ x: ps[j - 1].x + (ps[j].x - ps[j - 1].x) * t, y: ps[j - 1].y + (ps[j].y - ps[j - 1].y) * t });
    }
    return out;
  }
  // насколько нарисованная черта похожа на черту-образец (её среднюю линию)
  function strokeFit(user, median) {
    const line = median.map(p => Array.isArray(p) ? { x: p[0], y: p[1] } : p);
    const cum = [0];
    for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + dist(line[i], line[i - 1]));
    const total = cum[cum.length - 1] || 1;
    const u = resample(user, 24);
    const near = u.map(pt => {
      let best = { d: Infinity, s: 0 };
      for (let i = 1; i < line.length; i++) {
        const a = line[i - 1], b = line[i], dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy;
        const t = L2 ? Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / L2)) : 0;
        const d = Math.hypot(pt.x - a.x - t * dx, pt.y - a.y - t * dy);
        if (d < best.d) best = { d, s: (cum[i - 1] + t * Math.sqrt(L2)) / total };
      }
      return best;
    });
    let fwd = 0;
    for (let i = 1; i < near.length; i++) if (near[i].s >= near[i - 1].s - 0.03) fwd++;
    const ulen = u.reduce((a, p, i) => i ? a + dist(p, u[i - 1]) : 0, 0);
    return {
      mean: near.reduce((a, x) => a + x.d, 0) / near.length, max: Math.max(...near.map(x => x.d)),
      cover: near[near.length - 1].s - near[0].s, fwd: fwd / Math.max(1, near.length - 1), ulen, total
    };
  }
  function fitOk(f) {
    const short = f.total < 220;                    // точки и короткие черты: положение важнее длины
    return f.mean <= 85 && f.max <= 180 && f.fwd >= 0.75 &&
      f.cover >= (short ? 0.2 : 0.3) && f.ulen >= Math.min(f.total * 0.3, 60) && f.ulen <= f.total * 2.2 + 150;
  }
  // засчитать черту num: похожа на неё и не больше похожа на одну из следующих
  function strokeOk(points, medians, num) {
    if (!points || points.length < 2 || !medians || !medians[num]) return false;
    const f = strokeFit(points, medians[num]);
    if (!fitOk(f)) return false;
    for (let k = num + 1; k < medians.length; k++) {
      const g = strokeFit(points, medians[k]);
      if (fitOk(g) && g.mean < f.mean * 0.7) return false;
    }
    return true;
  }
  /*STROKEFIT-END*/
  // Значок повтора: круговая стрелка, внутри мазок кисти (точка-черта 丶) цветом печати
  const ICON_REDRAW = `<svg class="i-redraw" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5.5A7.5 7.5 0 1 1 6.7 7.7"/><path class="f" d="M8.9 5.5l3.6-2.6v5.2z"/><path class="brush" d="M10.4 9.8c2.6.5 4.3 2.3 4.5 4.9-1 .6-2.2.2-2.8-.7-.8-1.2-1.3-2.6-1.7-4.2z"/></svg>`;
  function practice(h, box, opt) {
    opt = opt || {};
    box.innerHTML = `<span class="muted small">Загружаю…</span>`;
    return loadWriter().then(() => new Promise(done => {
      box.innerHTML = "";
      const chars = [...h].filter(isHan);
      let k = 0, mistakes = 0, hints = 0;
      // «Не помню» (прописи по памяти): номера забытых иероглифов — их показываем и даём обвести по контуру
      const learn = new Set();
      const wrap = document.createElement("div"); wrap.className = "practice";
      box.appendChild(wrap);
      let timer = 0;
      const finish = () => { const r = { mistakes, hints, forgot: [...learn].sort((a, b) => a - b).map(i => chars[i]) }; if (opt.onDone) opt.onDone(r); done(r); };
      const next = () => {
        clearTimeout(timer);
        if (k >= chars.length) { finish(); return; }
        const c = chars[k], learning = learn.has(k), outline = opt.outline !== false || learning;
        const ck = writeCheckId(), chk = WCHECK[ck];
        wrap.innerHTML = `<div class="practice-stage"><div class="practice-cell" data-pc></div>` +
          `<button type="button" class="practice-again" data-wagain title="Стереть и написать заново" aria-label="Написать заново">${ICON_REDRAW}</button></div>` +
          `<p class="practice-note muted small">${chars.length > 1 ? `Иероглиф ${k + 1} из ${chars.length}. ` : ""}` +
          `${learning ? "Смотри, как он пишется, и обведи по контуру." : outline ? "Обводи по контуру." : "Пиши по памяти."} После трёх ошибок подряд появится подсказка.</p>` +
          (opt.forgetBtn && !learning ? `<button type="button" class="btn practice-forget" data-wforget>Не помню ${chars.length > 1 ? "этот иероглиф" : "иероглиф"}</button>` : "") +
          `<div class="seg seg-sm wcheck" role="group" aria-label="Проверка черт"><span class="muted small">Проверка:</span>` +
          Object.keys(WCHECK).map(id => `<button type="button" class="seg-btn" data-wcheck="${id}" aria-pressed="${id === ck}">${WCHECK[id].t}</button>`).join("") + `</div>`;
        const cell = wrap.querySelector("[data-pc]");
        const size = Math.min(280, Math.max(200, box.clientWidth - 8 || 260), Math.max(170, innerHeight - 150));  // на повёрнутом телефоне — по высоте экрана
        cell.style.width = cell.style.height = size + "px";
        let data = null;
        const wr = window.HanziWriter.create(cell, c, {
          width: size, height: size, padding: 14, showCharacter: false, showOutline: outline,
          strokeColor: cssv("--ink"), outlineColor: cssv("--rule"), drawingColor: cssv("--pen"), highlightColor: cssv("--seal"),
          drawingWidth: 26, showHintAfterMisses: 3, highlightOnComplete: true, leniency: chk.leniency,
          strokeAnimationSpeed: 1.8, delayBetweenStrokes: 150,
          charDataLoader: (ch, ok, fail) => charData(ch, d => { data = d; ok(d); }, fail),
          onLoadCharDataError: () => { cell.textContent = "нет данных о чертах"; k++; timer = setTimeout(next, 600); }
        });
        cur = wr;
        const quiz = () => wr.quiz({
          onMistake: s => {
            // мягкая проверка: черта по сути верная — засчитываем её вместо ошибки
            if (chk.own && data && strokeOk(s.drawnPath && s.drawnPath.points, data.medians, s.strokeNum)) { wr.skipQuizStroke(); return; }
            if (learning) return;   // забытый иероглиф сейчас учим — ошибки при обводке не считаем
            mistakes++; if (s.mistakesOnStroke === 3) hints++;
          },
          onComplete: () => { k++; timer = setTimeout(next, 700); }
        });
        // забытый иероглиф: сначала показать, как он пишется (по чертам), потом дать обвести
        if (learning) wr.animateCharacter({ onComplete: () => { if (cur !== wr) return; timer = setTimeout(() => { if (cur !== wr) return; wr.hideCharacter(); quiz(); }, 500); } });
        else quiz();
      };
      let cur = null;
      // смена строгости: начать текущий иероглиф заново, а если всё уже написано — всё слово с начала
      wrap.addEventListener("click", e => {
        if (e.target.closest("[data-wagain]")) {   // повтор: стереть и начать слово с первого иероглифа
          if (cur) cur.cancelQuiz();
          k = 0; mistakes = 0; hints = 0; if (opt.onRestart) opt.onRestart();
          next(); return;
        }
        if (e.target.closest("[data-wforget]")) {   // «Не помню»: этот иероглиф показать и дать обвести
          if (cur) cur.cancelQuiz();
          learn.add(k); next(); return;
        }
        const b = e.target.closest("[data-wcheck]");
        if (!b) return;
        store.set("writeCheck", b.dataset.wcheck);
        if (cur) cur.cancelQuiz();
        if (k >= chars.length) { k = 0; mistakes = 0; hints = 0; if (opt.onRestart) opt.onRestart(); }
        next();
      });
      next();
    }));
  }

  // ================= события =================
  // Цепочка открытых подряд карточек (слово → иероглиф → ключ…), чтобы вернуться на шаг назад, не закрывая.
  // Ссылки внутри карточки меняют #адрес, поэтому «Назад» — это history.back(), как кнопка браузера.
  // Номер шага и начало цепочки храним в history.state: так «вперёд» на уже открытую раньше карточку
  // (слово → ключ → то же слово) не путается с возвратом назад.
  let routed = null, back = false;
  const isSheetHash = h => /^#(w|r|k)=/.test(h || "");
  function backBtn() {
    return back ? `<button type="button" class="btn" data-back aria-label="Назад к предыдущей карточке">← Назад</button>` : "";
  }
  function route() {
    if (location.pathname !== "/" && decodeURIComponent(location.hash) !== ((window.ZPAGE && window.ZPAGE.hash) || "")) leaveStatic();
    if (location.hash === routed) return;
    let st = history.state;
    if (!st || typeof st.z !== "number") {   // новый шаг истории
      const prev = window.__zst || { z: 0, c: 0 };
      const z = prev.z + 1, c = isSheetHash(routed) && !sheet.hidden ? prev.c : z;
      st = { z, c };
      try { history.replaceState(st, ""); } catch (e) {}
    }
    window.__zst = st;
    back = isSheetHash(location.hash) && st.z > st.c;
    routed = location.hash;
    const m = /^#w=(.+)$/.exec(location.hash), r = /^#r=(.+)$/.exec(location.hash), k = /^#k=(\d+)$/.exec(location.hash);
    if (m) openEntry(decodeURIComponent(m[1]));
    else if (r) openRule(decodeURIComponent(r[1]));
    else if (k) openRadical(k[1]);
    else closeEntry();
  }
  window.addEventListener("hashchange", route);
  // якорь внутри страницы (#rs-tones, #h-3…): если длинный список ещё дорисовывается порциями — дорисовать до перехода
  document.addEventListener("click", e => {
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    if (a && chunk && !/^#[a-z]+=/.test(a.getAttribute("href"))) chunkFlush();
  }, true);
  // На статических страницах (/w/…/, /r/…/) стоит <base href="/">, и ссылка «#w=…» вела бы на главную с перезагрузкой.
  // Перехватываем такие ссылки и меняем только хеш — карточка открывается тут же, как на главной.
  if (document.querySelector("base")) document.addEventListener("click", e => {
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || a.getAttribute("href") === "#" || a.hasAttribute("data-goto-cat") || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    location.hash = a.getAttribute("href");
  }, true);
  window.addEventListener("popstate", route);
  // ================= телефон: шапка с поиском и шторка с разделами =================
  const topEl = $(".top"), side = $("#side"), menuBtn = $("#menuBtn"), navBackdrop = $("#navBackdrop");
  const mobile = matchMedia("(max-width: 900px), (max-height: 520px) and (orientation: landscape) and (pointer: coarse)");
  // повёрнутый телефон: экран низкий, поэтому шапка прячется при прокрутке вниз и появляется при прокрутке вверх
  const landscape = matchMedia("(max-height: 520px) and (orientation: landscape) and (pointer: coarse)");
  let lastY = scrollY;
  window.addEventListener("scroll", () => {
    const y = scrollY, dy = y - lastY;
    if (!landscape.matches || topEl.classList.contains("search-open")) { topEl.classList.remove("top-hide"); lastY = y; return; }
    if (y < 60 || dy < -6) topEl.classList.remove("top-hide");
    else if (dy > 6) topEl.classList.add("top-hide");
    if (Math.abs(dy) > 6) lastY = y;
  }, { passive: true });
  const navOpen = () => side.classList.contains("is-open");
  let navT = 0;   // время последнего открытия/закрытия: второй быстрый тап (пока шторка ещё едет) не должен её тут же закрыть
  const jumpEl = () => document.querySelector(".jump");
  function openNav() {
    if (!mobile.matches || navOpen()) return;
    navT = performance.now();
    side.classList.add("is-open");
    navBackdrop.hidden = false; menuBtn.setAttribute("aria-expanded", "true");
    const j = jumpEl(); if (j) j.classList.add("nav-hide");
    const cur = side.querySelector('[aria-selected="true"]') || side.querySelector("button");
    if (cur) setTimeout(() => cur.focus({ preventScroll: true }), 260);   // фокус — после анимации, чтобы не дёргать её
  }
  function closeNav(back) {
    if (!navOpen()) return;
    navT = performance.now();
    side.classList.remove("is-open");
    navBackdrop.hidden = true; menuBtn.setAttribute("aria-expanded", "false");
    const j = jumpEl(); if (j) j.classList.remove("nav-hide");
    if (back) menuBtn.focus({ preventScroll: true });
  }
  menuBtn.addEventListener("click", () => {
    if (navOpen() && performance.now() - navT < 350) return;   // двойной тап по кнопке — не «открыть и сразу закрыть»
    navOpen() ? closeNav(true) : openNav();
  });
  navBackdrop.addEventListener("click", () => closeNav(true));
  side.addEventListener("click", e => { if (e.target.closest("[data-nav-close]")) closeNav(true); });
  mobile.addEventListener("change", () => closeNav(false));
  // смахнуть шторку вправо — закрыть
  let swipe = null;
  side.addEventListener("touchstart", e => { swipe = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }, { passive: true });
  side.addEventListener("touchend", e => {
    if (!swipe) return;
    const dx = e.changedTouches[0].clientX - swipe.x, dy = Math.abs(e.changedTouches[0].clientY - swipe.y);
    swipe = null;
    if (dx > 70 && dx > dy * 1.5) closeNav(true);
  }, { passive: true });
  // поиск на телефоне раскрывается на месте названия
  $("#searchBtn").addEventListener("click", () => { topEl.classList.add("search-open"); $("#q").focus(); });
  $("#searchClose").addEventListener("click", () => {
    $("#q").value = ""; state.q = ""; render();
    topEl.classList.remove("search-open"); $("#searchBtn").focus();
  });
  $("#q").addEventListener("blur", () => { if (!$("#q").value) setTimeout(() => { if (document.activeElement !== $("#q") && !$("#q").value) topEl.classList.remove("search-open"); }, 150); });

  // Закрыть карточку, убрав #w=… из адреса. Через location.hash = "" нельзя:
  // браузер тогда прокручивает страницу в самый верх.
  // Статическая страница (/w/…/, /rules/ …) — только вход с поиска. Как только человек уходит с неё внутри сайта
  // (другая карточка, другой раздел, «Закрыть»), адрес становится обычным zidden.ru/#…, без чужого префикса.
  // Ушли со статической страницы (/rules/, /w/…/): адрес — на главный "/", заголовок вкладки — общий.
  // Проверяем по самому адресу, а не по ZPAGE: так «/rules/» не останется в строке ни при каком пути сюда.
  function leaveStatic() {
    window.ZPAGE = null;
    if (location.pathname === "/") return;
    try { history.replaceState(history.state, "", "/" + location.search + location.hash); } catch (e) { location.replace("/" + location.search + location.hash); return; }
    if (!sheet || sheet.hidden) document.title = "Zidden — китайский словарь с тренажёром: HSK 1, иероглифы, произношение";
  }
  function clearHash() {
    leaveStatic();
    if (location.hash) history.pushState(null, "", location.pathname + location.search);
    route();
  }
  document.addEventListener("click", e => {
    if (e.target.closest("[data-back]")) { history.back(); return; }
    if (e.target.closest("[data-cy-train]")) {
      clearHash();
      state.view = "train"; state.q = ""; $("#q").value = ""; store.set("view", "train");
      render();
      window.ZTRAIN.startCy();
      return;
    }
    const rt = e.target.closest("[data-rule-train]");
    if (rt) {
      clearHash();
      state.view = "train"; state.q = ""; $("#q").value = ""; store.set("view", "train");
      render();
      window.ZTRAIN.startRule(rt.dataset.ruleTrain);
      return;
    }
    const t = e.target.closest("[data-view],[data-close],[data-say],[data-strokes],[data-practice],[data-goto-cat],[data-goto-rule],[data-jump],[data-rad-mode],[data-cy-by],[data-snd-tab],[data-syl]");
    if (!t) return;
    if (t.dataset.view) {
      if (t.tagName === "A") e.preventDefault();  // логотип: без лишнего «#» в адресе
      const fromNav = navOpen();
      closeNav(false);
      if (t.hasAttribute("data-close")) clearHash();
      leaveStatic(); state.view = t.dataset.view; state.q = ""; $("#q").value = "";
      store.set("view", state.view);
      const go = () => { window.scrollTo(0, 0); render({ quick: true }); listEl.focus({ preventScroll: true }); };
      // из шторки: сначала дать ей уехать (анимация идёт отдельно от страницы), потом строить список
      if (fromNav) requestAnimationFrame(() => setTimeout(go, 0)); else go();
    } else if (t.dataset.sndTab) {
      store.set("sndTab", t.dataset.sndTab); render();
    } else if (t.dataset.syl) {
      playSyl(t.dataset.syl, t);
    } else if (t.dataset.cyBy) {
      store.set("cyBy", t.dataset.cyBy); render();
    } else if (t.dataset.radMode) {
      store.set("radMode", t.dataset.radMode); render();
    } else if (t.dataset.practice) {
      const box = $("#strokes");
      const clearDone = () => box.querySelectorAll(".practice-done").forEach(x => x.remove());
      // onDone срабатывает после каждого прохода — и после перезапуска со сменой строгости
      if (box) practice(t.dataset.practice, box, { outline: true, onRestart: clearDone, onDone: r => {
        clearDone();
        box.insertAdjacentHTML("beforeend", `<p class="practice-done">Готово! Ошибок: ${r.mistakes}${r.hints ? `, подсказок: ${r.hints}` : ""}.</p>`);
      } });
    } else if (t.hasAttribute("data-close")) {
      clearHash();
    } else if (t.dataset.say) say(t.dataset.say, t.dataset.py, t);
    else if (t.dataset.strokes) showStrokes(t.dataset.strokes, t);
    else if (t.dataset.gotoCat) {
      e.preventDefault();
      state.view = "cat"; state.q = ""; $("#q").value = ""; store.set("view", "cat");
      clearHash(); render();
      chunkFlush();
      const el = document.getElementById("c-" + t.dataset.gotoCat.replace(".", "-"));
      if (el) el.scrollIntoView();
    } else if (t.dataset.gotoRule) {
      state.view = "rules"; state.q = ""; $("#q").value = ""; store.set("view", "rules");
      if (state.onlyMy && !(ruleById.get(t.dataset.gotoRule) || {}).my) { state.onlyMy = false; onlyMy.checked = false; store.set("onlyMy", false); }
      clearHash(); render();
      chunkFlush();
      const el = document.getElementById("r-" + t.dataset.gotoRule);
      if (el) el.scrollIntoView();
    } else if (t.dataset.jump) {
      e.preventDefault();
      chunkFlush();
      const el = document.getElementById(t.dataset.jump);
      // без плавной прокрутки: она прогоняет через экран тысячи строк и на слабом телефоне тормозит,
      // а ещё промахивается — строки по пути дорисовываются и меняют высоту
      if (el) el.scrollIntoView();
    }
  });
  backdrop.addEventListener("click", clearHash);
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && navOpen()) closeNav(true);
    else if (e.key === "Escape" && !sheet.hidden) clearHash();
    else if (e.key === "Escape" && document.activeElement === $("#q") && !$("#q").value) { topEl.classList.remove("search-open"); $("#searchBtn").focus(); }
    // «/» — к поиску; e.code: на русской раскладке та же клавиша даёт «.», а код у неё всё равно Slash
    else if ((e.key === "/" || e.code === "Slash" && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) && document.activeElement !== $("#q") && !/input|select|textarea/i.test(document.activeElement.tagName)) {
      e.preventDefault(); topEl.classList.add("search-open"); $("#q").focus();
    }
  });
  let timer = null;
  // Поиск ждёт паузу в наборе и не дёргается, пока китайская раскладка ещё собирает иероглиф.
  const runSearch = () => { clearTimeout(timer); timer = setTimeout(() => { if (state.q !== $("#q").value) { state.q = $("#q").value; render({ quick: true }); } }, 180); };
  $("#q").addEventListener("input", e => { if (!e.isComposing) { leaveStatic(); runSearch(); } });
  $("#q").addEventListener("compositionend", runSearch);
  $("#q").addEventListener("keydown", e => {
    if (e.key === "Enter") { chunkFlush(); const first = listEl.querySelector(".row"); if (first) location.hash = first.getAttribute("href"); }
  });
  const onlyMy = $("#onlyMy"), showParts = $("#showParts"), hsk = $("#hsk");
  onlyMy.checked = state.onlyMy; showParts.checked = state.showParts; hsk.value = state.hsk;
  onlyMy.addEventListener("change", () => { state.onlyMy = onlyMy.checked; store.set("onlyMy", state.onlyMy); render(); });
  showParts.addEventListener("change", () => { state.showParts = showParts.checked; store.set("showParts", state.showParts); render(); });
  hsk.addEventListener("change", () => { state.hsk = hsk.value; store.set("hsk", state.hsk); render(); });
  if ("speechSynthesis" in window) speechSynthesis.getVoices();

  // ================= для тренажёра (js/trainer.js) =================
  window.ZIDIAN = {
    WORDS, CH, CATS, subInfo, RADS, radByN, CHAR_RAD, byH, maxLen,
    pyOf, sylInfo, markTone, joinPy, sandhi, esc, href, store, plural, nWords, isHan, fmtDate, swatch,
    say, stopSound, hasAudio: (h, p) => !!planSay(h, p), ttsSay,
    loadWriter, charData, practice, render: () => render(), cssv,
    sheetOpen: () => !sheet.hidden, ICON_SOUND,
    topOffset: () => mobile.matches ? topEl.offsetHeight : 0
  };
  if (window.ZTRAIN) window.ZTRAIN.init(window.ZIDIAN);

  // ================= свои окна вместо confirm / alert / prompt =================
  // Встроенные окна браузера во многих приложениях (браузер внутри мессенджера) молча не показываются,
  // и кнопка «ничего не делает». Это окно — часть страницы, работает везде.
  window.zAsk = function (o) {
    o = typeof o === "string" ? { text: o } : o;
    return new Promise(done => {
      const prev = document.activeElement;
      const w = document.createElement("div");
      w.className = "zask-wrap";
      w.innerHTML = `<div class="zask" role="dialog" aria-modal="true"><p class="zask-t"></p>` +
        (o.input != null ? `<input class="zask-in" type="text" maxlength="40">` : "") +
        `<div class="zask-b">${o.cancel === null ? "" : `<button type="button" class="btn" data-z="0"></button>`}<button type="button" class="btn-go" data-z="1"></button></div></div>`;
      w.querySelector(".zask-t").textContent = o.text;
      w.querySelector('[data-z="1"]').textContent = o.ok || (o.cancel === null ? "Понятно" : "Да");
      const cb = w.querySelector('[data-z="0"]'); if (cb) cb.textContent = o.cancel || "Отмена";
      const inp = w.querySelector(".zask-in"); if (inp) inp.value = o.input;
      document.body.appendChild(w);
      const close = v => { w.remove(); document.removeEventListener("keydown", key, true); if (prev && prev.focus) prev.focus({ preventScroll: true }); done(v); };
      const key = e => { if (e.key === "Escape") { e.preventDefault(); close(inp ? null : false); } else if (e.key === "Enter" && inp) { e.preventDefault(); close(inp.value.trim() || null); } };
      document.addEventListener("keydown", key, true);
      w.addEventListener("click", e => {
        const b = e.target.closest("[data-z]");
        if (b) close(b.dataset.z === "1" ? (inp ? inp.value.trim() || null : true) : (inp ? null : false));
        else if (e.target === w) close(inp ? null : false);
      });
      (inp || w.querySelector('[data-z="1"]')).focus();
      if (inp) inp.select();
    });
  };

  // ================= кнопки «наверх» и «в самый низ» на длинных страницах =================
  // Работают для страницы или для открытой карточки (у неё своя прокрутка).
  const jumpUp = $("#jumpUp"), jumpDown = $("#jumpDown");
  function scroller() { return sheet.hidden ? null : sheet; }
  function jumpState() {
    const el = scroller();
    const top = el ? el.scrollTop : scrollY, view = el ? el.clientHeight : innerHeight, full = el ? el.scrollHeight : document.documentElement.scrollHeight;
    const long = full > view * 2.2;
    const up = !(long && top > view * 1.2), down = !(long && full - top - view > view * 1.2);
    // менять атрибут только когда нужно: иначе наблюдатель ниже видит изменение и запускает проверку снова, по кругу
    if (jumpUp.hidden !== up) jumpUp.hidden = up;
    if (jumpDown.hidden !== down) jumpDown.hidden = down;
  }
  let jumpRaf = 0;
  const jumpLater = () => { if (!jumpRaf) jumpRaf = requestAnimationFrame(() => { jumpRaf = 0; jumpState(); }); };
  window.addEventListener("scroll", jumpLater, { passive: true });
  window.addEventListener("resize", jumpLater);
  sheet.addEventListener("scroll", jumpLater, { passive: true });
  // содержимое страницы и карточки перерисовалось — длина могла измениться
  const jumpObs = new MutationObserver(jumpLater);
  jumpObs.observe(document.querySelector("main") || document.body, { childList: true });
  jumpObs.observe(sheet, { childList: true, attributes: true, attributeFilter: ["hidden"] });

  // плавная прокрутка своей анимацией: одинаково мягко и на короткой, и на очень длинной странице
  let jumpAnim = 0;
  function jumpTo(down) {
    if (down) chunkFlush();   // «в самый низ» — значит дорисовать список до конца
    const el = scroller(), reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const getY = () => el ? el.scrollTop : scrollY;
    const maxY = () => (el ? el.scrollHeight - el.clientHeight : document.documentElement.scrollHeight - innerHeight);
    const set = y => el ? (el.scrollTop = y) : window.scrollTo(0, y);
    cancelAnimationFrame(jumpAnim);
    const from = getY(), dist = Math.abs((down ? maxY() : 0) - from);
    if (reduce) { set(down ? maxY() : 0); return; }
    const dur = Math.min(900, 380 + Math.sqrt(dist) * 3);
    let t0 = null;
    const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const step = now => {
      if (t0 === null) t0 = now;
      const k = Math.min(1, (now - t0) / dur), to = down ? maxY() : 0;  // список мог дорисоваться — цель пересчитывается
      set(from + (to - from) * ease(k));
      if (k < 1) jumpAnim = requestAnimationFrame(step);
    };
    jumpAnim = requestAnimationFrame(step);
  }
  // палец или колёсико во время анимации — остановить её
  ["wheel", "touchstart"].forEach(ev => window.addEventListener(ev, () => cancelAnimationFrame(jumpAnim), { passive: true }));
  jumpUp.addEventListener("click", () => jumpTo(false));
  jumpDown.addEventListener("click", () => jumpTo(true));
  jumpState();

  // ================= тема: светлая / тёмная =================
  const themeBtn = $("#themeBtn"), themeMeta = document.querySelector('meta[name="theme-color"]');
  const sysDark = matchMedia("(prefers-color-scheme: dark)");
  function applyTheme(t, redraw) {
    document.documentElement.dataset.theme = t;
    const dark = t === "dark";
    themeBtn.setAttribute("aria-pressed", String(dark));
    themeBtn.title = dark ? "Светлая тема" : "Тёмная тема"; themeBtn.setAttribute("aria-label", themeBtn.title);
    if (themeMeta) themeMeta.content = cssv("--desk");
    if (redraw) { render(); route(); }  // прописи и графики перерисуются в новых цветах
  }
  themeBtn.addEventListener("click", () => {
    const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    store.set("theme", t); applyTheme(t, true);
  });
  // пока тему не выбрали вручную, она следует за настройкой системы
  sysDark.addEventListener("change", e => { if (!store.get("theme", null)) applyTheme(e.matches ? "dark" : "light", true); });
  applyTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light", false);

  // Иероглифы на столе: бледные, повёрнутые, из слов тетради; каждый раз немного разные
  (function deskHanzi() {
    const pool = [...new Set(WORDS.filter(w => w.my).flatMap(w => [...w.h]).filter(c => /\p{Script=Han}/u.test(c)))];
    if (!pool.length) return;
    const layer = document.createElement("div");
    layer.className = "desk-hz"; layer.setAttribute("aria-hidden", "true");
    const N = 30, cols = 6, rows = 5;
    let html = "";
    for (let k = 0; k < N; k++) {
      // по ячейкам сетки 6×5 со сдвигом — чтобы иероглифы не сбивались в кучу
      const x = ((k % cols) + 0.15 + Math.random() * 0.7) / cols * 100, y = ((Math.floor(k / cols) % rows) + 0.1 + Math.random() * 0.8) / rows * 100;
      const size = Math.round(44 + Math.random() * 110), rot = Math.round((Math.random() - 0.5) * 36);
      html += `<span style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;font-size:${size}px;transform:translate(-50%,-50%) rotate(${rot}deg)">${esc(pool[Math.floor(Math.random() * pool.length)])}</span>`;
    }
    layer.innerHTML = html;
    document.body.prepend(layer);
  })();

  // при первом открытии — тоже по-быстрому; при перезагрузке и «назад» — сразу целиком, чтобы браузер вернул прокрутку
  const nav = (performance.getEntriesByType && performance.getEntriesByType("navigation")[0]) || {};
  render({ quick: nav.type === "navigate" && !location.hash });
  route();
})();
