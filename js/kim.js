// Бланк ответов HSK (答题卡) для режима «как на экзамене»: верх настоящего бланка, на нём от руки пишется имя
// (латиницей и по-китайски), коды теста уже заполнены, пол и возраст отмечаются нажатием. Рядом — перевод имени на китайский.
(function () {
  "use strict";
  const W = 1653, H = 755, KEY = "zidden.kim";
  // координаты на картинке бланка (пиксели исходника 1653×755)
  const BX = [1062, 1112, 1161, 1210, 1259, 1308, 1358, 1407, 1455, 1504];      // кружки [0]…[9] справа
  const BXL = [275, 323, 373, 422, 471, 521, 570, 620, 668, 718];               // кружки [0]…[9] слева (номер кандидата)
  const FIX = [                                                                  // заранее заполненные коды: [x колонки, ряды y, кружки x, цифры]
    [979, [229, 260, 290, 321, 351, 382, 413], BX, "2610237"],                   // 考点代码 — код места проведения
    [979, [476, 507, 538], BX, "523"],                                             // 国籍 — гражданство
    [194, [572, 603, 634, 666, 698], BXL, "08127"],                                // 考生序号 — номер кандидата
  ];
  const AGE_Y = [601, 632];
  const NAME_BOX = { en: [232, 246, 538, 154], zh: [230, 430, 540, 95] };        // x, y, ширина, высота
  const pct = (v, of) => (v / of * 100).toFixed(3) + "%";
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  let FULL = false;   // бланк развёрнут на весь экран
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; } }
  function save(st) { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }

  function mark(x, y, cls) {   // закрашенный «карандашом 2B» кружок
    return `<span class="kim-mark${cls ? " " + cls : ""}" style="left:${pct(x - 19, W)};top:${pct(y - 8, H)};width:${pct(38, W)};height:${pct(16, H)}"></span>`;
  }
  function digit(x, y, d) {
    return `<span class="kim-digit" style="left:${pct(x - 30, W)};top:${pct(y - 14, H)};width:${pct(60, W)};height:${pct(28, H)}">${d}</span>`;
  }

  function html() {
    const st = load();
    let o = "";
    for (const [cx, rows, bx, val] of FIX) rows.forEach((y, i) => { const d = +val[i]; o += digit(cx, y, d) + mark(bx[d], y); });
    const age = st.age || "";
    AGE_Y.forEach((y, r) => {
      const cur = age[r];
      if (cur != null && cur.trim() !== "") o += digit(979, y, cur) + mark(BX[+cur], y);
      BX.forEach((x, d) => {
        o += `<button type="button" class="kim-hit${String(cur) === String(d) ? " on" : ""}" data-kim-age="${r}" data-v="${d}" aria-label="Возраст: ${r ? "единицы" : "десятки"} ${d}" style="left:${pct(x - 22, W)};top:${pct(y - 13, H)};width:${pct(44, W)};height:${pct(26, H)}"></button>`;
      });
    });
    o += `<button type="button" class="kim-sex${st.g === "m" ? " on" : ""}" data-kim-sex="m" aria-label="男 — мужской" style="left:${pct(1070, W)};top:${pct(680, H)};width:${pct(125, W)};height:${pct(34, H)}"></button>` +
         `<button type="button" class="kim-sex${st.g === "f" ? " on" : ""}" data-kim-sex="f" aria-label="女 — женский" style="left:${pct(1268, W)};top:${pct(680, H)};width:${pct(125, W)};height:${pct(34, H)}"></button>`;
    if (st.g) o += mark(st.g === "m" ? 1160 : 1355, 696);
    for (const k of ["en", "zh"]) {
      const [x, y, w, h] = NAME_BOX[k];
      o += `<div class="kim-pad" style="left:${pct(x, W)};top:${pct(y, H)};width:${pct(w, W)};height:${pct(h, H)}">` +
           `<canvas data-kim-pad="${k}" aria-label="${k === "en" ? "Имя латиницей — напиши от руки" : "Имя по-китайски — напиши от руки"}"></canvas>` +
           `<button type="button" class="kim-clear" data-kim-clear="${k}" title="Стереть">стереть</button></div>`;
    }
    return `<div class="kim-wrap${FULL ? " kim-full" : ""}">` +
      `<div class="kim-bar"><button type="button" class="btn kim-zoom" data-kim-full>${FULL ? "Свернуть бланк" : "⛶ Бланк на весь экран"}</button>` +
      (FULL ? `<span class="kim-tip">Esc — свернуть</span>` : "") + `</div>` +
      `<div class="kim" style="aspect-ratio:${W}/${H}"><img src="hsk/kim/card.webp" alt="Бланк ответов HSK 1: сведения о кандидате" draggable="false">${o}</div></div>` +
      `<div class="kim-help"><label class="kim-lab">Как пишется твоё имя по-китайски?` +
      `<input type="text" class="kim-in" data-kim-name placeholder="Например: Михаил Науменко" value="${esc(st.ru || "")}" autocomplete="off"></label>` +
      `<div class="kim-out" data-kim-out>${outHTML(st.ru || "")}</div></div>`;
  }

  // ---------- русское имя → китайское ----------
  const VOW = "аоуыэеиюяё";
  function word(w) {
    const N = window.ZNAMES || { names: {}, syl: {}, alone: {} };
    w = w.toLowerCase();
    if (N.names[w]) return { zh: N.names[w], known: true };
    let out = "";
    for (let i = 0; i < w.length; i++) {
      let c = w[i];
      if (c === "ь" || c === "ъ") continue;
      if (c === "ё") c = "е";
      if (VOW.includes(c)) {
        if (N.nas && N.nas[c] && w[i + 1] === "н" && (!w[i + 2] || !VOW.includes(w[i + 2]))) { out += N.nas[c][""]; i++; continue; }
        if (c === "и" && w[i + 1] === "й") { out += N.syl[""]["и"]; i++; continue; }   // -ий → 伊
        out += N.syl[""][c] || ""; continue;
      }
      if (c === "й") { if (!out.endsWith("伊")) out += N.alone["й"]; continue; }
      if (w[i + 1] === c) continue;                                    // удвоенная согласная читается как одна
      let n = w[i + 1]; if (n === "ё") n = "е";
      const nn = w[i + 2], after = w[i + 3];
      if (n && N.nas && N.nas[n] && nn === "н" && (!after || !VOW.includes(after)) && N.nas[n][c]) { out += N.nas[n][c]; i += 2; continue; }   // Ман-, -мен-, -ин
      if (n && VOW.includes(n) && N.syl[c]) { out += N.syl[c][n] || ""; i++; continue; }
      out += N.alone[c] || "";
    }
    return { zh: out, known: false };
  }
  function outHTML(ru) {
    const parts = ru.trim().split(/[\s\-]+/).filter(Boolean).filter(p => /^[а-яё]+$/i.test(p));
    if (!parts.length) return `<p class="muted small">Напиши имя (и фамилию) по-русски — появится китайское написание с пиньинем, его можно переписать в поле 中文姓名.</p>`;
    const N = window.ZNAMES || { py: {} };
    const res = parts.map(word), zh = res.map(r => r.zh).join("·");
    const py = res.map(r => [...r.zh].map(ch => N.py[ch] || "").map((y, i) => i && /^[aāáǎàeēéěèoōóǒò]/.test(y) ? "'" + y : y).join("")).join(" · ");
    const guess = res.some(r => !r.known);
    return `<div class="kim-res"><span class="kim-zh" lang="zh">${esc(zh)}</span><span class="kim-py">${esc(py)}</span></div>` +
      (guess ? `<p class="muted small">Слова не из списка известных имён (обычно фамилии) переведены по слогам — это примерное написание. Как пишут твою фамилию официально, лучше уточнить у преподавателя.</p>` : "");
  }

  // ---------- рисование от руки ----------
  function mount(root) {
    const st = load();
    root.querySelectorAll("canvas[data-kim-pad]").forEach(cv => {
      if (cv.dataset.on) return; cv.dataset.on = "1";
      const k = cv.dataset.kimPad, r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
      cv.width = Math.max(1, Math.round(r.width * dpr)); cv.height = Math.max(1, Math.round(r.height * dpr));
      const g = cv.getContext("2d");
      g.lineCap = g.lineJoin = "round"; g.strokeStyle = "#1d2433"; g.lineWidth = Math.max(1.6, r.height / 34) * dpr;
      if (st[k]) { const im = new Image(); im.onload = () => g.drawImage(im, 0, 0, cv.width, cv.height); im.src = st[k]; }
      let on = false, lx = 0, ly = 0;
      const xy = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) * cv.width / b.width, (e.clientY - b.top) * cv.height / b.height]; };
      cv.addEventListener("pointerdown", e => { on = true; cv.setPointerCapture(e.pointerId); [lx, ly] = xy(e); g.beginPath(); g.arc(lx, ly, g.lineWidth / 2, 0, 7); g.fillStyle = g.strokeStyle; g.fill(); e.preventDefault(); });
      cv.addEventListener("pointermove", e => {
        if (!on) return;
        const pts = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
        for (const p of pts) { const [x, y] = xy(p); g.beginPath(); g.moveTo(lx, ly); g.lineTo(x, y); g.stroke(); lx = x; ly = y; }
        e.preventDefault();
      });
      const end = () => { if (!on) return; on = false; const s = load(); s[k] = cv.toDataURL("image/png"); save(s); };
      cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
    });
  }

  document.addEventListener("click", e => {
    const t = e.target.closest("[data-kim-age],[data-kim-sex],[data-kim-clear],[data-kim-full]");
    if (!t || !t.closest(".kim-wrap")) return;
    const st = load(), root = t.closest(".kim-wrap").parentNode;
    if (t.dataset.kimClear) {
      delete st[t.dataset.kimClear]; save(st);
      const cv = root.querySelector(`canvas[data-kim-pad="${t.dataset.kimClear}"]`); cv.getContext("2d").clearRect(0, 0, cv.width, cv.height);
      return;
    }
    if ("kimFull" in t.dataset) { setFull(root, !FULL); return; }
    if (t.dataset.kimSex) st.g = st.g === t.dataset.kimSex ? "" : t.dataset.kimSex;
    else { const r = +t.dataset.kimAge, a = (st.age || "  ").padEnd(2, " ").split(""); a[r] = a[r] === t.dataset.v ? " " : t.dataset.v; st.age = a.join(""); }
    save(st);
    const wrap = root.querySelector(".kim-wrap"), tmp = document.createElement("div"); tmp.innerHTML = html();
    // перерисовать только бланк, рисунки на холстах сохранены и восстановятся
    wrap.replaceWith(tmp.querySelector(".kim-wrap")); mount(root);
  });
  function redraw(root) {
    const wrap = root.querySelector(".kim-wrap"), tmp = document.createElement("div"); tmp.innerHTML = html();
    wrap.replaceWith(tmp.querySelector(".kim-wrap")); mount(root);
  }
  function setFull(root, on) {
    FULL = on; document.documentElement.classList.toggle("kim-lock", on);
    redraw(root);
    const b = root.querySelector("[data-kim-full]"); if (b) b.focus();
  }
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape" || !FULL) return;
    const w = document.querySelector(".kim-wrap.kim-full"); if (w) { e.preventDefault(); e.stopPropagation(); setFull(w.parentNode, false); }
  }, true);
  window.addEventListener("resize", () => { const w = document.querySelector(".kim-wrap.kim-full"); if (w) redraw(w.parentNode); });
  document.addEventListener("input", e => {
    const t = e.target.closest("[data-kim-name]"); if (!t) return;
    const st = load(); st.ru = t.value; save(st);
    const out = t.closest(".kim-help").querySelector("[data-kim-out]"); if (out) out.innerHTML = outHTML(t.value);
  });

  // ---------- полный бланк с ответами для результата ----------
  // d = { f: 2|3, picks: {номер: "A".."F" | "1" | "0"}, li, re }
  function sheetHTML(d) {
    return `<div class="kim-sheet-wrap"><div class="kim-bar"><button type="button" class="btn kim-zoom" data-kim-sfull>⛶ Бланк на весь экран</button>` +
      `<button type="button" class="btn" data-kim-save>Скачать бланк</button><span class="kim-tip"></span></div>` +
      `<canvas class="kim-sheet" data-kim-sheet='${esc(JSON.stringify(d))}' role="img" aria-label="Заполненный бланк ответов: ${d.li + d.re} из 200"></canvas></div>`;
  }
  const imgCache = {};
  function img(src) {
    return imgCache[src] || (imgCache[src] = new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; }));
  }
  const HAND = '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive';
  const KAI = 'KaiTi, STKaiti, "Kaiti SC", "Kaiti TC", "AR PL UKai CN", "Noto Serif CJK SC", serif';
  async function paint(cv) {
    if (cv.dataset.done) return; cv.dataset.done = "1";
    const d = JSON.parse(cv.dataset.kimSheet), S = window.ZSHEET, st = load();
    cv.width = S.w; cv.height = S.h;
    const g = cv.getContext("2d");
    g.drawImage(await img(`hsk/kim/sheet${d.f}.webp`), 0, 0);
    const box = (x, y) => { g.fillStyle = "#1b1b1b"; g.fillRect(x - 18, y - 8, 36, 16); };
    const dig = (x, y, t) => { g.fillStyle = "#1d2433"; g.font = `600 24px ${HAND}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, x, y); };
    // шапка — как заполнил перед тестом
    for (const [cx, rows, bx, val] of FIX) rows.forEach((y, i) => { dig(cx, y, val[i]); box(bx[+val[i]], y); });
    (st.age || "").split("").forEach((c, r) => { if (c.trim() && AGE_Y[r]) { dig(979, AGE_Y[r], c); box(BX[+c], AGE_Y[r]); } });
    if (st.g) box(st.g === "m" ? 1160 : 1355, 696);
    for (const k of ["en", "zh"]) if (st[k]) { const [x, y, w, h] = NAME_BOX[k]; try { g.drawImage(await img(st[k]), x, y, w, h); } catch (e) {} }
    // ответы
    const pos = S["f" + d.f];
    for (const [n, v] of Object.entries(d.picks || {})) {
      const xs = pos[n]; if (!xs || v == null) continue;
      const i = v === "1" ? 0 : v === "0" ? 1 : v.charCodeAt(0) - 65;
      if (xs[i]) box(xs[i][0], xs[i][1]);
    }
    // баллы — красной ручкой внизу бланка
    const total = d.li + d.re, pass = total >= 120;
    // строка баллов: сначала меряем ширину, потом вписываем между чёрным квадратом и правым краем
    const line = draw => {
      let x = 0;
      const put = (t, font) => { g.font = font; if (draw) g.fillText(t, x, 0); x += g.measureText(t).width; };
      const zh = t => put(t, `58px ${KAI}`), num = t => put(t, `bold 60px ${HAND}`), sp = w => { x += w; };
      zh("听力"); sp(14); num(String(d.li)); sp(56); zh("阅读"); sp(14); num(String(d.re)); sp(56); zh("总分"); sp(44);
      const x0 = x; num(String(total)); const x1 = x; sp(44); zh("/"); sp(10); num("200"); sp(56);
      if (draw) { g.lineWidth = 3.5; g.beginPath(); g.ellipse((x0 + x1) / 2, -20, (x1 - x0) / 2 + 30, 46, -0.05, 0.25, Math.PI * 2 + 0.1); g.stroke(); }   // обвёл итог
      put(pass ? "合格" : "不合格", `bold 70px ${KAI}`);
      if (draw && pass) { g.lineWidth = 5; g.beginPath(); g.moveTo(x + 18, -24); g.lineTo(x + 38, 0); g.lineTo(x + 84, -58); g.stroke(); }   // галочка
      return x + (pass ? 90 : 0);
    };
    const L0 = 175, R0 = 1500, wd = line(false), k = Math.min(1, (R0 - L0) / wd);
    g.save(); g.translate(Math.max(L0, (L0 + R0 - wd * k) / 2), S.score[1]); g.rotate(-0.018); g.scale(k, k);
    g.fillStyle = g.strokeStyle = "#c4161c"; g.textAlign = "left"; g.textBaseline = "alphabetic";
    line(true);
    g.restore();
  }
  new MutationObserver(() => document.querySelectorAll("canvas[data-kim-sheet]:not([data-done])").forEach(paint))
    .observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener("click", e => {
    const t = e.target.closest("[data-kim-sfull],[data-kim-save]"); if (!t) return;
    const wrap = t.closest(".kim-sheet-wrap"), cv = wrap.querySelector("canvas");
    if ("kimSfull" in t.dataset) {
      const on = !wrap.classList.contains("kim-full");
      wrap.classList.toggle("kim-full", on); document.documentElement.classList.toggle("kim-lock", on);
      t.textContent = on ? "Свернуть бланк" : "⛶ Бланк на весь экран"; wrap.querySelector(".kim-tip").textContent = on ? "Esc — свернуть" : "";
      if (on) wrap.scrollTop = 0;
    } else {
      cv.toBlob(b => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "HSK1-答题卡.png"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, "image/png");
    }
  });
  document.addEventListener("keydown", e => {
    const w = document.querySelector(".kim-sheet-wrap.kim-full"); if (e.key !== "Escape" || !w) return;
    e.preventDefault(); e.stopPropagation(); w.querySelector("[data-kim-sfull]").click();
  }, true);

  function reset() { FULL = false; document.documentElement.classList.remove("kim-lock"); }
  window.ZKIM = { reset, sheetHTML, html, mount, translit: s => outHTML(s) };
})();
