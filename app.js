/* Кофейное лото — логика экрана ведущего */
(function () {
  "use strict";

  // ─── Данные ───────────────────────────────────────────────
  const CATS = [
    { key: "continent", ru: "Континент", en: "Continent", cls: "c4", items: [
      [1, "Африка", "Africa"], [2, "Южная Америка", "South America"], [3, "Центральная Америка", "Central America"], [4, "Азия", "Asia"]] },
    { key: "country", ru: "Страна", en: "Country", cls: "c10", items: [
      [5, "Эфиопия", "Ethiopia"], [6, "Кения", "Kenya"], [7, "Бразилия", "Brazil"], [8, "Колумбия", "Colombia"], [9, "Руанда", "Rwanda"],
      [10, "Гватемала", "Guatemala"], [11, "Коста-Рика", "Costa Rica"], [12, "Индонезия", "Indonesia"], [13, "Сальвадор", "El Salvador"], [14, "Перу", "Peru"]] },
    { key: "processing", ru: "Обработка", en: "Processing", cls: "c5", items: [
      [15, "Мытый", "Washed"], [16, "Натуральный", "Natural"], [17, "Хани", "Honey"], [18, "Анаэробный", "Anaerobic"], [19, "Экспериментальный", "Experimental"]] },
    { key: "altitude", ru: "Высота", en: "Altitude", cls: "c5", items: [
      [20, "Ниже 1200 м", "Below 1200 m"], [21, "1200–1500 м", "1200–1500 m"], [22, "1500–1800 м", "1500–1800 m"], [23, "1800–2100 м", "1800–2100 m"], [24, "Выше 2100 м", "Above 2100 m"]] },
    { key: "varietal", ru: "Разновидность", en: "Varietal", cls: "c6", items: [
      [25, "Бурбон", "Bourbon"], [26, "Типика", "Typica"], [27, "Катурра / Катуаи", "Caturra / Catuai"], [28, "SL-28 / SL-34", "SL-28 / SL-34"], [29, "Эфиопское наследие", "Heirloom"], [30, "Гейша", "Geisha"]] },
  ];
  const PARAM = {};
  CATS.forEach((c, ci) => c.items.forEach(([id, ru, en]) => { PARAM[id] = { id, ru, en, cat: ci }; }));

  // Усложнения раундов
  const TWISTS = {
    blind:    { title: "Слепой старт", desc: "Ставки делаются молча, до общего обсуждения." },
    proc2:    { title: "Дубль на обработку", desc: "Угаданный метод обработки приносит ×2 фишек (+2 вместо +1)." },
    swap:     { title: "Обмен жетоном", desc: "Перед вскрытием можно передвинуть одну фишку или поменяться с соседом." },
    risk:     { title: "Высокий риск", desc: "Угадали высоту: +3 фишки; ошиблись: −2 фишки." },
    whisper:  { title: "Командный шёпот", desc: "1 минута на обсуждение за столом перед ставками.", timer: true },
    final2:   { title: "Финал ×2", desc: "Все угаданные параметры последнего лота удваивают выигрыш." },
    none:     { title: "Обычный раунд", desc: "Без усложнения — обычный подсчёт фишек." },
  };
  const TWIST_KEYS = ["blind", "proc2", "swap", "risk", "whisper", "final2", "none"];
  const CLASSIC = ["blind", "proc2", "swap", "risk", "whisper", "final2"];

  const MIN_N = 1, MAX_N = 12, DEF_N = 6;
  // Усложнение по умолчанию для лота i (с нуля) при N лотах
  function defaultTwist(i, n) {
    if (n >= 2 && i === n - 1) return "final2";
    if (i < 5) return CLASSIC[i];
    return "none";
  }

  // Стандартные лоты: [континент, страна, обработка, высота, разновидность]
  const DEFAULT_LOTS = [
    { name: "Эфиопия, Иргачеффе", answers: [1, 5, 15, 23, 29] },
    { name: "Кения, Ньери", answers: [1, 6, 15, 23, 28] },
    { name: "Бразилия, Серрадо", answers: [2, 7, 16, 21, 27] },
    { name: "Колумбия, Уила", answers: [2, 8, 17, 22, 27] },
    { name: "Руанда", answers: [1, 9, 15, 22, 25] },
    { name: "Гейша, анаэробная ферментация", answers: [3, 11, 18, 23, 30] },
    { name: "Гватемала, Антигуа", answers: [3, 10, 15, 22, 25] },
    { name: "Индонезия, Суматра", answers: [4, 12, 16, 21, 26] },
    { name: "Сальвадор", answers: [3, 13, 17, 22, 25] },
    { name: "Перу", answers: [2, 14, 15, 22, 26] },
    { name: "Колумбия, анаэробная", answers: [2, 8, 18, 23, 27] },
    { name: "Кения, натуральная", answers: [1, 6, 16, 23, 28] },
  ];
  const defaultLot = (i) => ({ name: DEFAULT_LOTS[i].name, answers: DEFAULT_LOTS[i].answers.slice(), twist: null, twistAuto: true, on: true });

  const LS_KEY = "coffee-lotto-v2";
  const LS_OLD = "norma-coffee-lotto-v1"; // сохранение прошлой версии — переносим настройки лотов

  // ─── Состояние ────────────────────────────────────────────
  // lots — все лоты (до MAX_N); используются первые n. round — индекс лота (не номер на экране).
  const fresh = () => ({
    n: DEF_N,
    lots: Array.from({ length: MAX_N }, (_, i) => defaultLot(i)),
    round: 0,
    revealed: Array.from({ length: MAX_N }, () => [false, false, false, false, false]),
    manual: Array.from({ length: MAX_N }, () => []),
    sound: true,
    history: true,
  });

  const validAnswers = (a) => Array.isArray(a) && a.length === 5 && a.every((x, ci) => PARAM[x] && PARAM[x].cat === ci);

  function load() {
    const s = fresh();
    try {
      let raw = JSON.parse(localStorage.getItem(LS_KEY) || "null");
      let legacy = false;
      if (!raw) { raw = JSON.parse(localStorage.getItem(LS_OLD) || "null"); legacy = !!raw; }
      if (raw && typeof raw === "object") {
        if (!legacy && Number.isInteger(raw.n) && raw.n >= MIN_N && raw.n <= MAX_N) s.n = raw.n;
        if (Array.isArray(raw.lots)) {
          raw.lots.slice(0, MAX_N).forEach((l, i) => {
            if (!l || typeof l !== "object") return;
            if (typeof l.name === "string") s.lots[i].name = l.name;
            if (validAnswers(l.answers)) s.lots[i].answers = l.answers.map(Number);
            if (!legacy) {
              if (TWIST_KEYS.includes(l.twist)) { s.lots[i].twist = l.twist; s.lots[i].twistAuto = l.twistAuto === true; }
              if (typeof l.on === "boolean") s.lots[i].on = l.on;
            }
          });
        }
        if (Number.isInteger(raw.round) && raw.round >= 0 && raw.round < MAX_N) s.round = raw.round;
        if (Array.isArray(raw.revealed)) raw.revealed.slice(0, MAX_N).forEach((r, i) => { if (Array.isArray(r)) s.revealed[i] = r.slice(0, 5).map(Boolean); });
        if (Array.isArray(raw.manual)) raw.manual.slice(0, MAX_N).forEach((m, i) => { if (Array.isArray(m)) s.manual[i] = m.filter(x => PARAM[x]).map(Number); });
        if (typeof raw.sound === "boolean") s.sound = raw.sound;
        if (typeof raw.history === "boolean") s.history = raw.history;
      }
    } catch (e) { /* повреждённое хранилище — начинаем со стандартных настроек */ }
    normalize(s);
    return s;
  }

  // Совместимость со страницей прошлой версии (если браузер взял старый index.html из кэша)
  function upgradeMarkup(id) {
    const mk = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; };
    if (id === "roundTotal") {
      const rt = document.querySelector(".rp-total"); if (rt) { rt.id = "roundTotal"; return rt; }
      const rn = document.getElementById("roundNum"); if (!rn) return null;
      const el = mk('<span id="roundTotal"></span>'); rn.after(el); return el;
    }
    if (["cntVal","cntMinus","cntPlus","quickPicks","playSummary"].includes(id)) {
      const wrap = document.querySelector("#lotsModal .lots-table-wrap"); if (!wrap) return null;
      const bar = mk('<div class="count-bar">' +
      '<div class="count-label"><div class="count-title">Количество раундов (лотов)</div><div class="count-sub">От 1 до 12 · каждый раунд — одно кофейное зерно</div></div>' +
      '<div class="stepper"><button class="step-btn" id="cntMinus" aria-label="Меньше раундов">−</button><output class="step-val" id="cntVal">6</output><button class="step-btn" id="cntPlus" aria-label="Больше раундов">+</button></div>' +
      '<div class="quick-picks" id="quickPicks"><span class="qp-label">Быстрый выбор</span><button class="qp" data-n="4">4</button><button class="qp" data-n="6">6</button><button class="qp" data-n="8">8</button><button class="qp" data-n="10">10</button></div>' +
      '<div class="play-summary" id="playSummary">В игре: 6 раундов</div></div>');
      wrap.before(bar); return document.getElementById(id);
    }
    if (["rulesSub","rulesIntro","rulesEnd"].includes(id)) {
      const m = document.getElementById("rulesModal"); if (!m) return null;
      if (id === "rulesSub") { const h = m.querySelector(".modal-head p"); const el = mk('<p class="private-note" id="rulesSub"></p>'); if (h) h.replaceWith(el); else m.querySelector(".modal-head").appendChild(el); return el; }
      if (id === "rulesIntro") { const p = m.querySelector(".rules-body p"); const el = mk('<p id="rulesIntro"></p>'); if (p) p.replaceWith(el); else m.appendChild(el); return el; }
      const blocks = m.querySelectorAll(".rules-body .rule-block"); const last = blocks[blocks.length - 1];
      const ex = last && [...last.querySelectorAll("p")].find(p => p.textContent.trim().startsWith("После"));
      if (ex) { ex.id = "rulesEnd"; return ex; }
      const el = mk('<p id="rulesEnd"></p>'); (last || m.querySelector(".rules-body")).appendChild(el); return el;
    }
    return null;
  }
  // Страница прошлой версии: дописываем недостающие заголовки колонок и стили новых элементов
  function upgradeLegacyPage() {
    const head = document.querySelector("#lotsModal .lots-table thead tr");
    if (head && head.children.length < 9) head.innerHTML = "<th>Лот</th><th>В игре</th><th>Название / заметка</th><th>Континент</th><th>Страна</th><th>Обработка</th><th>Высота</th><th>Разновидность</th><th>Усложнение раунда</th>";
    const probe = document.createElement("div"); probe.className = "count-bar"; probe.style.display = "none"; document.body.appendChild(probe);
    const styled = getComputedStyle(probe).display === "flex" || getComputedStyle(probe).borderTopWidth !== "0px";
    probe.remove();
    if (styled || document.getElementById("legacyCompatCss")) return;
    const css = document.createElement("style"); css.id = "legacyCompatCss";
    css.textContent = [
      ".count-bar{display:grid;grid-template-columns:1fr auto auto;align-items:center;gap:10px 26px;margin:4px 0 14px;padding:12px 18px;border-radius:14px;background:linear-gradient(135deg,rgba(107,31,46,.55),rgba(58,32,24,.6));border:1px solid rgba(214,174,104,.28)}",
      ".count-title{font-family:'Cormorant Garamond',serif;font-size:22px;font-weight:700;color:#f0d9a8}",
      ".count-sub{font-size:12px;color:#cdb79e}",
      ".stepper{display:flex;align-items:center;gap:8px}",
      ".step-btn{width:36px;height:36px;border-radius:50%;border:1px solid #b08d57;background:#3a261e;color:#f0d9a8;font-size:22px;line-height:1;cursor:pointer}",
      ".step-btn:disabled{opacity:.35;cursor:default}",
      ".step-val{min-width:44px;text-align:center;font-family:'Cormorant Garamond',serif;font-size:32px;font-weight:700;color:#f6ead6}",
      ".quick-picks{display:flex;align-items:center;gap:6px}",
      ".qp-label{font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#cdb79e;margin-right:4px}",
      ".qp{min-width:34px;height:32px;border-radius:9px;border:1px solid rgba(214,174,104,.45);background:rgba(58,38,30,.7);color:#f6ead6;font-weight:700;cursor:pointer}",
      ".qp.active{background:#f0d9a8;color:#3a2016;border-color:#f0d9a8}",
      ".play-summary{grid-column:1/-1;font-size:13px;font-weight:700;color:#f0d9a8}",
      ".ingame{position:relative;display:inline-flex;align-items:center;gap:7px;cursor:pointer;user-select:none;font-size:11.5px;font-weight:700;color:#e8d6bf}",
      ".ingame input{position:absolute;opacity:0;pointer-events:none}",
      ".ingame .track{width:34px;height:19px;border-radius:999px;background:#3a261e;border:1px solid #8a6d43;position:relative;flex:none}",
      ".ingame .track::after{content:'';position:absolute;top:2px;left:2px;width:13px;height:13px;border-radius:50%;background:#cdb79e;transition:transform .2s}",
      ".ingame input:checked + .track{background:#6b1f2e;border-color:#d6ae68}",
      ".ingame input:checked + .track::after{transform:translateX(15px);background:#f0d9a8}",
      ".ingame.locked{cursor:not-allowed;opacity:.7}",
      ".lots-table tr.off td{opacity:.45}",
      ".lots-table select[data-twist]{border-color:rgba(214,174,104,.5)}",
      ".lots-table th:nth-child(1),.lots-table td:nth-child(1){width:46px}",
      ".lots-table th:nth-child(2),.lots-table td:nth-child(2){width:86px}",
      ".lots-table th:nth-child(3),.lots-table td:nth-child(3){width:16%}",
      ".lots-table th:nth-child(4),.lots-table td:nth-child(4){width:14.5%}",
      ".lots-table th:nth-child(5),.lots-table td:nth-child(5){width:9.5%}",
      ".lots-table th:nth-child(6),.lots-table td:nth-child(6){width:14%}",
      ".lots-table th:nth-child(7),.lots-table td:nth-child(7){width:10.5%}",
      ".lots-table th:nth-child(8),.lots-table td:nth-child(8){width:15%}",
      ".lots-table th:nth-child(9),.lots-table td:nth-child(9){width:15%}",
      ".lots-table td{padding:0 3px}",
      ".lots-table select{font-size:12px;padding-left:6px;padding-right:14px}",
      ".lots-table input[data-name]{font-size:12.5px}"
    ].join("\n");
    document.head.appendChild(css);
  }
  // Приводим усложнения, включённость и текущий раунд в согласованное состояние
  function normalize(s) {
    for (let i = 0; i < MAX_N; i++) {
      const l = s.lots[i];
      if (l.twistAuto || !TWIST_KEYS.includes(l.twist)) { l.twist = defaultTwist(i, s.n); l.twistAuto = true; }
    }
    if (!s.lots.slice(0, s.n).some(l => l.on)) s.lots.slice(0, s.n).forEach(l => l.on = true);
    const act = [];
    for (let i = 0; i < s.n; i++) if (s.lots[i].on) act.push(i);
    if (!act.includes(s.round)) {
      const next = act.find(i => i > s.round);
      s.round = next !== undefined ? next : act[act.length - 1];
    }
  }
  let S = load();
  function save() { try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch (e) {} }

  // если в браузере осталась страница прошлой версии без новых элементов — создаём их на лету
  const $ = (id) => document.getElementById(id) || upgradeMarkup(id);
  const pad = (n) => String(n).padStart(2, "0");

  // Активные (включённые) лоты в порядке игры
  const activeIdx = () => { const a = []; for (let i = 0; i < S.n; i++) if (S.lots[i].on) a.push(i); return a; };
  const twistOf = (i) => TWISTS[S.lots[i].twist] || TWISTS.none;

  function plural(k, one, few, many) {
    const a = k % 10, b = k % 100;
    if (a === 1 && b !== 11) return one;
    if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return few;
    return many;
  }
  const roundsWord = (k) => plural(k, "раунд", "раунда", "раундов");
  const sortsWord = (k) => plural(k, "разный сорт", "разных сорта", "разных сортов");

  // ─── Звук (Web Audio, без файлов) ──────────────────────────
  let AC = null;
  function ctx() {
    if (!AC) { const C = window.AudioContext || window.webkitAudioContext; if (C) AC = new C(); }
    if (AC && AC.state === "suspended") AC.resume().catch(() => {});
    return AC;
  }
  function tone(freq, t0, dur, type, gain, ac) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(ac.destination); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function playFlip() {
    if (!S.sound) return;
    const ac = ctx(); if (!ac) return;
    const t = ac.currentTime;
    const len = Math.floor(ac.sampleRate * 0.05);
    const buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), ng = ac.createGain();
    src.buffer = buf; f.type = "bandpass"; f.frequency.value = 1800; f.Q.value = 0.8; ng.gain.value = 0.25;
    src.connect(f).connect(ng).connect(ac.destination); src.start(t);
    tone(659.25, t + 0.08, 0.9, "sine", 0.16, ac);
    tone(987.77, t + 0.08, 0.7, "sine", 0.07, ac);
    tone(1318.5, t + 0.09, 0.5, "triangle", 0.025, ac);
  }
  function playClose() {
    if (!S.sound) return;
    const ac = ctx(); if (!ac) return;
    tone(392, ac.currentTime, 0.25, "sine", 0.08, ac);
  }
  function playChime() {
    if (!S.sound) return;
    const ac = ctx(); if (!ac) return;
    const t = ac.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, t + i * 0.18, 1.1, "sine", 0.14, ac));
  }

  // ─── Разметка ─────────────────────────────────────────────
  const BEAN = '<svg class="bean" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="bg%I" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F1D79F"/><stop offset=".55" stop-color="#D6AE68"/><stop offset="1" stop-color="#9C7438"/></linearGradient></defs><g transform="rotate(28 32 32)"><ellipse cx="32" cy="32" rx="17" ry="24" fill="url(#bg%I)" stroke="#6b4a22" stroke-width="1"/><path d="M32 9 C25 20 39 30 32 41 C27 48 30 52 32 55" fill="none" stroke="#5a1a25" stroke-width="2.6" stroke-linecap="round"/><ellipse cx="26" cy="20" rx="3" ry="6" fill="#fff" opacity=".28" transform="rotate(20 26 20)"/></g></svg>';

  function buildCards() {
    $("cards").innerHTML = CATS.map((c, i) => `
      <div class="card" data-i="${i}" tabindex="0" role="button" aria-label="${c.ru}: открыть или закрыть">
        <div class="card-inner">
          <div class="face back">
            <div class="back-top"><span class="back-idx">${i + 1}</span><span class="back-cat">${c.ru}</span></div>
            ${BEAN.replace(/%I/g, String(i))}
            <div class="back-hint">Нажмите, чтобы открыть</div>
          </div>
          <div class="face front">
            <div class="front-cat">${c.ru} · ${c.en}</div>
            <div class="front-num">№ <span data-num></span></div>
            <div class="front-ru" data-ru></div>
            <div class="front-en" data-en></div>
          </div>
        </div>
      </div>`).join("");
    document.querySelectorAll(".card").forEach(el => {
      const i = +el.dataset.i;
      el.addEventListener("click", () => toggleCard(i));
      el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); toggleCard(i); } });
    });
  }

  function buildBoard() {
    $("cats").innerHTML = CATS.map((c) => `
      <div class="cat">
        <div class="cat-label"><div class="cat-ru">${c.ru}</div><div class="cat-en">${c.en}</div></div>
        <div class="cells ${c.cls}">
          ${c.items.map(([id, ru, en]) => `
            <button class="cell" data-id="${id}" title="${pad(id)} · ${ru}">
              <span class="cell-num">${pad(id)}</span>
              <span class="cell-txt"><span class="cell-ru">${ru}</span><span class="cell-en">${en}</span></span>
              <span class="hist"></span>
            </button>`).join("")}
        </div>
      </div>`).join("");
    document.querySelectorAll(".cell").forEach(el => el.addEventListener("click", () => {
      const id = +el.dataset.id, m = S.manual[S.round], k = m.indexOf(id);
      if (k >= 0) m.splice(k, 1); else m.push(id);
      save(); renderBoard();
    }));
  }

  let medalKey = "";
  function buildMedallions() {
    const act = activeIdx();
    const key = act.map(i => i + ":" + S.lots[i].twist).join("|");
    if (key === medalKey) return;
    medalKey = key;
    const K = act.length, box = $("medallions");
    box.style.setProperty("--n", K);
    box.classList.toggle("few", K < 6);
    box.classList.toggle("compact", K > 8 && K <= 10);
    box.classList.toggle("tight", K > 10);
    box.innerHTML = act.map((i, p) => { const tw = twistOf(i); return `
      <button class="medal" data-r="${i}" title="Раунд ${p + 1} · ${tw.title}: ${tw.desc}">
        <span class="medal-num">${p + 1}</span>
        <span class="medal-txt"><span class="medal-r">Раунд ${p + 1}</span><span class="medal-t">${tw.title}</span></span>
      </button>`; }).join("");
    box.querySelectorAll(".medal").forEach(el => el.addEventListener("click", () => goRound(+el.dataset.r)));
  }

  // ─── Отрисовка ────────────────────────────────────────────
  function renderHeader() {
    const r = S.round, tw = twistOf(r), act = activeIdx();
    $("roundNum").textContent = act.indexOf(r) + 1;
    $("roundTotal").textContent = "/ " + act.length;
    $("twistTitle").textContent = tw.title;
    $("twistDesc").textContent = tw.desc;
    const showTimer = !!tw.timer;
    if (!showTimer && !$("timer").hidden) resetTimer();
    $("timer").hidden = !showTimer;
  }

  function renderCards() {
    const lot = S.lots[S.round], rev = S.revealed[S.round];
    document.querySelectorAll(".card").forEach(el => {
      const i = +el.dataset.i, p = PARAM[lot.answers[i]];
      el.classList.toggle("open", !!rev[i]);
      el.setAttribute("aria-pressed", String(!!rev[i]));
      el.querySelector("[data-num]").textContent = pad(p.id);
      const ru = el.querySelector("[data-ru]");
      ru.textContent = p.ru; ru.classList.toggle("long", p.ru.length > 13);
      el.querySelector("[data-en]").textContent = p.en;
    });
    const n = rev.filter(Boolean).length;
    const pos = activeIdx().indexOf(S.round) + 1;
    $("lotInfo").innerHTML = `Лот №${pos} · <span class="revealed-count">открыто ${n} из 5</span>`;
    $("btnNextLabel").textContent = n === 5 ? "Все открыты" : "Открыть следующий";
    $("btnNext").disabled = n === 5;
  }

  function renderBoard() {
    const lot = S.lots[S.round], rev = S.revealed[S.round];
    const lit = new Set();
    lot.answers.forEach((a, i) => { if (rev[i]) lit.add(a); });
    const manual = new Set(S.manual[S.round]);
    // метки прошлых раундов: параметры-ответы предыдущих включённых раундов (по номеру на экране)
    const hist = {};
    const act = activeIdx(), pos = act.indexOf(S.round);
    for (let p = 0; p < pos; p++) S.lots[act[p]].answers.forEach(a => { (hist[a] = hist[a] || []).push(p + 1); });
    document.querySelectorAll(".cell").forEach(el => {
      const id = +el.dataset.id;
      el.classList.toggle("lit", lit.has(id));
      el.classList.toggle("manual", manual.has(id) && !lit.has(id));
      const h = el.querySelector(".hist");
      h.innerHTML = S.history && hist[id] ? hist[id].map(x => `<i>Р${x}</i>`).join("") : "";
    });
  }

  function renderRounds() {
    const act = activeIdx(), pos = act.indexOf(S.round);
    document.querySelectorAll(".medal").forEach(el => {
      const r = +el.dataset.r, n = S.revealed[r].filter(Boolean).length;
      el.classList.toggle("active", r === S.round);
      el.classList.toggle("done", n === 5 && r !== S.round);
      el.classList.toggle("partial", n > 0 && n < 5 && r !== S.round);
    });
    $("btnPrev").disabled = pos <= 0;
    $("btnNextRound").disabled = pos >= act.length - 1;
  }

  function renderSound() {
    const b = $("btnSound");
    b.classList.toggle("muted", !S.sound);
    b.setAttribute("aria-pressed", String(S.sound));
    b.title = S.sound ? "Звук: вкл." : "Звук: выкл.";
  }

  function renderRules() {
    const act = activeIdx(), K = act.length;
    $("rulesSub").textContent = `${K} ${roundsWord(K)} · слепая дегустация батч-брю`;
    $("rulesIntro").textContent = K === 1
      ? "В игре 1 раунд и 1 сорт кофе. Игроки пробуют кофе вслепую и угадывают его 5 характеристик: континент, страну, обработку, высоту и разновидность. Побеждает тот, кто соберёт больше всего фишек."
      : `В игре ${K} ${roundsWord(K)} и ${K} ${sortsWord(K)} кофе. В каждом раунде игроки пробуют кофе вслепую и угадывают его 5 характеристик: континент, страну, обработку, высоту и разновидность. Побеждает тот, кто соберёт больше всего фишек к концу ${K}-го раунда.`;
    $("rulesEnd").textContent = K === 1
      ? "После раунда все считают фишки. У кого их больше — забирает приз или титул главного кофейного сомелье."
      : `После ${K}-го раунда все считают фишки. У кого их больше — забирает приз или титул главного кофейного сомелье.`;
    $("rulesTwists").innerHTML = act.map((i, p) => { const tw = twistOf(i); return `<li value="${p + 1}"><b>${tw.title}.</b> ${tw.desc}</li>`; }).join("");
  }

  function renderAll() { buildMedallions(); renderHeader(); renderCards(); renderBoard(); renderRounds(); renderSound(); renderRules(); $("toggleHistory").checked = S.history; }

  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

  // ─── Действия ─────────────────────────────────────────────
  function toggleCard(i) {
    const rev = S.revealed[S.round];
    rev[i] = !rev[i];
    if (rev[i]) playFlip(); else playClose();
    save(); renderCards(); renderBoard(); renderRounds();
  }
  function revealNext() {
    const rev = S.revealed[S.round];
    const i = rev.indexOf(false);
    if (i < 0) return;
    rev[i] = true; playFlip();
    save(); renderCards(); renderBoard(); renderRounds();
  }
  function revealAll() {
    const rev = S.revealed[S.round];
    if (rev.every(Boolean)) return;
    rev.forEach((_, i) => rev[i] = true); playFlip();
    save(); renderCards(); renderBoard(); renderRounds();
  }
  function hideRound() {
    S.revealed[S.round] = [false, false, false, false, false];
    playClose(); save(); renderCards(); renderBoard(); renderRounds();
  }
  function goRound(r) {
    if (r < 0 || r >= S.n || r === S.round || !S.lots[r].on) return;
    S.round = r; resetTimer(); save(); renderAll();
  }
  function stepRound(dir) {
    const act = activeIdx(), pos = act.indexOf(S.round) + dir;
    if (pos >= 0 && pos < act.length) goRound(act[pos]);
  }

  // ─── Таймер «Командного шёпота» ────────────────────────────
  const T = { left: 60, end: 0, id: null };
  function fmt(s) { return pad(Math.floor(s / 60)) + ":" + pad(s % 60); }
  function timerTick() {
    T.left = Math.max(0, Math.ceil((T.end - Date.now()) / 1000));
    $("timerValue").textContent = fmt(T.left);
    if (T.left === 0) {
      clearInterval(T.id); T.id = null;
      $("timer").classList.remove("running"); $("timer").classList.add("done");
      playChime(); toast("Время обсуждения вышло — делаем ставки!");
    }
  }
  function toggleTimer() {
    if ($("timer").hidden) return;
    if (T.id) { clearInterval(T.id); T.id = null; T.left = Math.max(0, Math.ceil((T.end - Date.now()) / 1000)); $("timer").classList.remove("running"); return; }
    if (T.left === 0) T.left = 60;
    $("timer").classList.remove("done");
    T.end = Date.now() + T.left * 1000;
    T.id = setInterval(timerTick, 200);
    $("timer").classList.add("running");
    ctx();
  }
  function resetTimer() {
    if (T.id) clearInterval(T.id);
    T.id = null; T.left = 60;
    $("timerValue").textContent = "01:00";
    $("timer").classList.remove("running", "done");
  }

  let toastId = null;
  function toast(msg) {
    const t = $("toast"); t.textContent = msg; t.hidden = false;
    clearTimeout(toastId); toastId = setTimeout(() => t.hidden = true, 3500);
  }

  // ─── Количество раундов и включение раундов ────────────────
  function setCount(n) {
    n = Math.max(MIN_N, Math.min(MAX_N, n));
    if (n === S.n) return;
    const oldN = S.n;
    S.n = n;
    // лоты, которые вернулись в игру после увеличения, снова включены
    for (let i = oldN; i < n; i++) S.lots[i].on = true;
    normalize(S);
    resetTimer(); save(); renderAll(); buildLotsTable(); flashSaved();
  }
  function setEnabled(i, on) {
    if (i < 0 || i >= S.n) return;
    const act = activeIdx();
    if (!on && act.length <= 1 && S.lots[i].on) { toast("Хотя бы один раунд должен остаться в игре"); buildLotsTable(); return; }
    S.lots[i].on = on;
    normalize(S);
    resetTimer(); save(); renderAll(); buildLotsTable(); flashSaved();
  }

  // ─── Модалка лотов ────────────────────────────────────────
  function buildLotsTable() {
    const act = activeIdx(), K = act.length;
    $("cntVal").textContent = S.n;
    $("cntMinus").disabled = S.n <= MIN_N;
    $("cntPlus").disabled = S.n >= MAX_N;
    document.querySelectorAll("#quickPicks .qp").forEach(b => b.classList.toggle("active", +b.dataset.n === S.n));
    $("playSummary").textContent = K === S.n
      ? `В игре: ${K} ${roundsWord(K)}`
      : `В игре: ${K} из ${S.n} ${plural(S.n, "раунда", "раундов", "раундов")}`;

    $("lotsBody").innerHTML = S.lots.slice(0, S.n).map((lot, r) => {
      const locked = lot.on && K <= 1;
      return `
      <tr data-r="${r}" class="${r === S.round ? "current" : ""} ${lot.on ? "" : "off"}">
        <td><span class="lot-badge">${r + 1}</span></td>
        <td>
          <label class="ingame ${locked ? "locked" : ""}" title="${locked ? "Хотя бы один раунд должен остаться в игре" : (lot.on ? "Раунд в игре — нажмите, чтобы убрать" : "Раунд убран — нажмите, чтобы вернуть")}">
            <input type="checkbox" data-on ${lot.on ? "checked" : ""} ${locked ? "disabled" : ""}><span class="track"></span><span>${lot.on ? "Да" : "Нет"}</span>
          </label>
        </td>
        <td><input type="text" maxlength="60" data-name value="${escapeHtml(lot.name)}" placeholder="Например: Эфиопия, термос №${r + 1}"></td>
        ${CATS.map((c, ci) => `<td><select data-ci="${ci}">${c.items.map(([id, ru]) => `<option value="${id}" ${lot.answers[ci] === id ? "selected" : ""}>${ru}</option>`).join("")}</select></td>`).join("")}
        <td><select data-twist>${TWIST_KEYS.map(k => `<option value="${k}" ${lot.twist === k ? "selected" : ""}>${k === "none" ? "Без усложнения" : TWISTS[k].title}</option>`).join("")}</select></td>
      </tr>`;
    }).join("");
    $("lotsBody").querySelectorAll("input[data-name]").forEach(inp => inp.addEventListener("input", () => {
      S.lots[+inp.closest("tr").dataset.r].name = inp.value; save(); flashSaved();
    }));
    $("lotsBody").querySelectorAll("select[data-ci]").forEach(sel => sel.addEventListener("change", () => {
      const r = +sel.closest("tr").dataset.r;
      S.lots[r].answers[+sel.dataset.ci] = +sel.value; save(); renderCards(); renderBoard(); flashSaved();
    }));
    $("lotsBody").querySelectorAll("select[data-twist]").forEach(sel => sel.addEventListener("change", () => {
      const r = +sel.closest("tr").dataset.r;
      S.lots[r].twist = sel.value; S.lots[r].twistAuto = false;
      resetTimer(); save(); renderAll(); flashSaved();
    }));
    $("lotsBody").querySelectorAll("input[data-on]").forEach(inp => inp.addEventListener("change", () => {
      setEnabled(+inp.closest("tr").dataset.r, inp.checked);
    }));
  }
  let savedId = null;
  function flashSaved() { const s = $("saveStatus"); s.textContent = "✓ Сохранено"; clearTimeout(savedId); savedId = setTimeout(() => s.textContent = "Изменения сохраняются автоматически", 1800); }

  function openModal(id) { $(id).hidden = false; const f = $(id).querySelector("[data-close]"); if (f) f.focus(); }
  function closeModals() { $("lotsModal").hidden = true; $("rulesModal").hidden = true; }
  const modalOpen = () => !$("lotsModal").hidden || !$("rulesModal").hidden;

  // ─── События ──────────────────────────────────────────────
  function bind() {
    $("btnNext").addEventListener("click", revealNext);
    $("btnAll").addEventListener("click", revealAll);
    $("btnHide").addEventListener("click", hideRound);
    $("btnPrev").addEventListener("click", () => stepRound(-1));
    $("btnNextRound").addEventListener("click", () => stepRound(1));
    $("btnLots").addEventListener("click", () => { buildLotsTable(); openModal("lotsModal"); });
    $("btnRules").addEventListener("click", () => { renderRules(); openModal("rulesModal"); });
    document.querySelectorAll(".modal-backdrop").forEach(bd => {
      bd.addEventListener("click", (e) => { if (e.target === bd || e.target.closest("[data-close]")) closeModals(); });
    });
    $("cntMinus").addEventListener("click", () => setCount(S.n - 1));
    $("cntPlus").addEventListener("click", () => setCount(S.n + 1));
    document.querySelectorAll("#quickPicks .qp").forEach(b => b.addEventListener("click", () => setCount(+b.dataset.n)));
    $("btnDefaults").addEventListener("click", () => {
      S.n = DEF_N;
      S.lots = Array.from({ length: MAX_N }, (_, i) => defaultLot(i));
      normalize(S);
      save(); buildLotsTable(); renderAll(); flashSaved();
    });
    $("btnResetGame").addEventListener("click", () => {
      if (!confirm("Начать игру заново? Все карточки закроются, ручные отметки снимутся. Настройки лотов сохранятся.")) return;
      S.revealed = Array.from({ length: MAX_N }, () => [false, false, false, false, false]);
      S.manual = Array.from({ length: MAX_N }, () => []);
      S.round = activeIdx()[0];
      resetTimer(); save(); buildLotsTable(); renderAll(); toast("Игра начата заново");
    });
    $("toggleHistory").addEventListener("change", (e) => { S.history = e.target.checked; save(); renderBoard(); });
    $("btnClearManual").addEventListener("click", () => { S.manual[S.round] = []; save(); renderBoard(); });
    $("btnSound").addEventListener("click", () => { S.sound = !S.sound; save(); renderSound(); if (S.sound) playFlip(); });
    $("btnFull").addEventListener("click", toggleFullscreen);
    document.addEventListener("fullscreenchange", () => $("btnFull").classList.toggle("fs", !!document.fullscreenElement));
    $("timerToggle").addEventListener("click", toggleTimer);
    $("timerReset").addEventListener("click", resetTimer);

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modalOpen()) { closeModals(); return; }
      const tag = (e.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "select" || tag === "textarea") return;
      if (modalOpen()) return;
      if (e.key === " " || e.code === "Space") {
        if (tag === "button") return;
        e.preventDefault(); revealNext(); return;
      }
      if (e.key === "Enter" && tag !== "button") { revealNext(); return; }
      if (/^[1-5]$/.test(e.key)) { toggleCard(+e.key - 1); return; }
      if (e.key === "ArrowRight") { stepRound(1); return; }
      if (e.key === "ArrowLeft") { stepRound(-1); return; }
      if (e.key === "a" || e.key === "A" || e.key === "ф" || e.key === "Ф") { revealAll(); return; }
      if (e.key === "t" || e.key === "T" || e.key === "е" || e.key === "Е") { toggleTimer(); return; }
      if (e.key === "f" || e.key === "F") { toggleFullscreen(); return; }
    });
  }
  function toggleFullscreen() {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  }

  upgradeLegacyPage();
  buildCards(); buildBoard(); bind(); renderAll();
})();
