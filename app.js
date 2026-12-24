/* Кофейное лото · NORMA — логика экрана ведущего */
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

  const ROUNDS = [
    { title: "Слепой старт", desc: "Ставки делаются молча, до общего обсуждения." },
    { title: "Дубль на обработку", desc: "Угаданный метод обработки приносит ×2 фишек (+2 вместо +1)." },
    { title: "Обмен жетоном", desc: "Перед вскрытием можно передвинуть одну фишку или поменяться с соседом." },
    { title: "Высокий риск", desc: "Угадали высоту: +3 фишки; ошиблись: −2 фишки." },
    { title: "Командный шёпот", desc: "1 минута на обсуждение за столом перед ставками." },
    { title: "Финал ×2", desc: "Все угаданные параметры последнего лота удваивают выигрыш." },
  ];

  // Стандартные лоты: [континент, страна, обработка, высота, разновидность]
  const DEFAULT_LOTS = [
    { name: "Эфиопия, Иргачеффе", answers: [1, 5, 15, 23, 29] },
    { name: "Кения, Ньери", answers: [1, 6, 15, 23, 28] },
    { name: "Бразилия, Серрадо", answers: [2, 7, 16, 21, 27] },
    { name: "Колумбия, Уила", answers: [2, 8, 17, 22, 27] },
    { name: "Руанда", answers: [1, 9, 15, 22, 25] },
    { name: "Гейша, анаэробная ферментация", answers: [3, 11, 18, 23, 30] },
  ];

  const LS_KEY = "norma-coffee-lotto-v1";

  // ─── Состояние ────────────────────────────────────────────
  const fresh = () => ({
    lots: DEFAULT_LOTS.map(l => ({ name: l.name, answers: l.answers.slice() })),
    round: 0,
    revealed: Array.from({ length: 6 }, () => [false, false, false, false, false]),
    manual: Array.from({ length: 6 }, () => []),
    sound: true,
    history: true,
  });
  let S = load();

  function load() {
    const s = fresh();
    try {
      const raw = JSON.parse(localStorage.getItem(LS_KEY) || "null");
      if (raw && typeof raw === "object") {
        if (Array.isArray(raw.lots) && raw.lots.length === 6) {
          raw.lots.forEach((l, i) => {
            if (!l) return;
            s.lots[i].name = typeof l.name === "string" ? l.name : s.lots[i].name;
            if (Array.isArray(l.answers) && l.answers.length === 5 &&
                l.answers.every((a, ci) => PARAM[a] && PARAM[a].cat === ci)) s.lots[i].answers = l.answers.map(Number);
          });
        }
        if (Number.isInteger(raw.round) && raw.round >= 0 && raw.round < 6) s.round = raw.round;
        if (Array.isArray(raw.revealed) && raw.revealed.length === 6) s.revealed = raw.revealed.map(r => Array.isArray(r) ? r.slice(0, 5).map(Boolean) : [false, false, false, false, false]);
        if (Array.isArray(raw.manual) && raw.manual.length === 6) s.manual = raw.manual.map(m => Array.isArray(m) ? m.filter(x => PARAM[x]).map(Number) : []);
        if (typeof raw.sound === "boolean") s.sound = raw.sound;
        if (typeof raw.history === "boolean") s.history = raw.history;
      }
    } catch (e) { /* повреждённое хранилище — начинаем со стандартных настроек */ }
    return s;
  }
  function save() { try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch (e) {} }

  const $ = (id) => document.getElementById(id);
  const pad = (n) => String(n).padStart(2, "0");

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
    // мягкий «щелчок» переворота + тёплый колокольчик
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

  function buildMedallions() {
    $("medallions").innerHTML = ROUNDS.map((r, i) => `
      <button class="medal" data-r="${i}" title="${r.title}: ${r.desc}">
        <span class="medal-num">${i + 1}</span>
        <span class="medal-txt"><span class="medal-r">Раунд ${i + 1}</span><span class="medal-t">${r.title}</span></span>
      </button>`).join("");
    document.querySelectorAll(".medal").forEach(el => el.addEventListener("click", () => goRound(+el.dataset.r)));
    $("rulesTwists").innerHTML = ROUNDS.map(r => `<li><b>${r.title}.</b> ${r.desc}</li>`).join("");
  }

  // ─── Отрисовка ────────────────────────────────────────────
  function renderHeader() {
    const r = S.round, tw = ROUNDS[r];
    $("roundNum").textContent = r + 1;
    $("twistTitle").textContent = tw.title;
    $("twistDesc").textContent = tw.desc;
    $("timer").hidden = r !== 4;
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
    $("lotInfo").innerHTML = `Лот №${S.round + 1} · <span class="revealed-count">открыто ${n} из 5</span>`;
    $("btnNextLabel").textContent = n === 5 ? "Все открыты" : "Открыть следующий";
    $("btnNext").disabled = n === 5;
  }

  function renderBoard() {
    const lot = S.lots[S.round], rev = S.revealed[S.round];
    const lit = new Set();
    lot.answers.forEach((a, i) => { if (rev[i]) lit.add(a); });
    const manual = new Set(S.manual[S.round]);
    // метки прошлых раундов: параметры, которые были ответами в раундах до текущего
    const hist = {};
    for (let r = 0; r < S.round; r++) S.lots[r].answers.forEach(a => { (hist[a] = hist[a] || []).push(r + 1); });
    document.querySelectorAll(".cell").forEach(el => {
      const id = +el.dataset.id;
      el.classList.toggle("lit", lit.has(id));
      el.classList.toggle("manual", manual.has(id) && !lit.has(id));
      const h = el.querySelector(".hist");
      h.innerHTML = S.history && hist[id] ? hist[id].map(x => `<i>Р${x}</i>`).join("") : "";
    });
  }

  function renderRounds() {
    document.querySelectorAll(".medal").forEach(el => {
      const r = +el.dataset.r, n = S.revealed[r].filter(Boolean).length;
      el.classList.toggle("active", r === S.round);
      el.classList.toggle("done", n === 5 && r !== S.round);
      el.classList.toggle("partial", n > 0 && n < 5 && r !== S.round);
    });
    $("btnPrev").disabled = S.round === 0;
    $("btnNextRound").disabled = S.round === 5;
  }

  function renderSound() {
    const b = $("btnSound");
    b.classList.toggle("muted", !S.sound);
    b.setAttribute("aria-pressed", String(S.sound));
    b.title = S.sound ? "Звук: вкл." : "Звук: выкл.";
  }

  function renderAll() { renderHeader(); renderCards(); renderBoard(); renderRounds(); renderSound(); $("toggleHistory").checked = S.history; }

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
    if (r < 0 || r > 5 || r === S.round) return;
    S.round = r; resetTimer(); save(); renderAll();
  }

  // ─── Таймер 5-го раунда ────────────────────────────────────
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

  // ─── Модалка лотов ────────────────────────────────────────
  function buildLotsTable() {
    $("lotsBody").innerHTML = S.lots.map((lot, r) => `
      <tr data-r="${r}" class="${r === S.round ? "current" : ""}">
        <td><span class="lot-badge">${r + 1}</span></td>
        <td><input type="text" maxlength="60" data-name value="${escapeHtml(lot.name)}" placeholder="Например: Эфиопия, термос №${r + 1}"></td>
        ${CATS.map((c, ci) => `<td><select data-ci="${ci}">${c.items.map(([id, ru]) => `<option value="${id}" ${lot.answers[ci] === id ? "selected" : ""}>${pad(id)} · ${ru}</option>`).join("")}</select></td>`).join("")}
      </tr>`).join("");
    $("lotsBody").querySelectorAll("input[data-name]").forEach(inp => inp.addEventListener("input", () => {
      S.lots[+inp.closest("tr").dataset.r].name = inp.value; save(); renderCards(); flashSaved();
    }));
    $("lotsBody").querySelectorAll("select").forEach(sel => sel.addEventListener("change", () => {
      const r = +sel.closest("tr").dataset.r;
      S.lots[r].answers[+sel.dataset.ci] = +sel.value; save(); renderCards(); renderBoard(); flashSaved();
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
    $("btnPrev").addEventListener("click", () => goRound(S.round - 1));
    $("btnNextRound").addEventListener("click", () => goRound(S.round + 1));
    $("btnLots").addEventListener("click", () => { buildLotsTable(); openModal("lotsModal"); });
    $("btnRules").addEventListener("click", () => openModal("rulesModal"));
    document.querySelectorAll(".modal-backdrop").forEach(bd => {
      bd.addEventListener("click", (e) => { if (e.target === bd || e.target.closest("[data-close]")) closeModals(); });
    });
    $("btnDefaults").addEventListener("click", () => {
      S.lots = DEFAULT_LOTS.map(l => ({ name: l.name, answers: l.answers.slice() }));
      save(); buildLotsTable(); renderCards(); renderBoard(); flashSaved();
    });
    $("btnResetGame").addEventListener("click", () => {
      if (!confirm("Начать игру заново? Все карточки закроются, ручные отметки снимутся. Настройки лотов сохранятся.")) return;
      S.round = 0;
      S.revealed = Array.from({ length: 6 }, () => [false, false, false, false, false]);
      S.manual = Array.from({ length: 6 }, () => []);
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
        if (tag === "button") return; // у кнопки пробел = клик
        e.preventDefault(); revealNext(); return;
      }
      if (e.key === "Enter" && tag !== "button") { revealNext(); return; }
      if (/^[1-5]$/.test(e.key)) { toggleCard(+e.key - 1); return; }
      if (e.key === "ArrowRight") { goRound(S.round + 1); return; }
      if (e.key === "ArrowLeft") { goRound(S.round - 1); return; }
      if (e.key === "a" || e.key === "A" || e.key === "ф" || e.key === "Ф") { revealAll(); return; }
      if ((e.key === "t" || e.key === "T" || e.key === "е" || e.key === "Е") && S.round === 4) { toggleTimer(); return; }
      if (e.key === "f" || e.key === "F") { toggleFullscreen(); return; }
    });
  }
  function toggleFullscreen() {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  }

  buildCards(); buildBoard(); buildMedallions(); bind(); renderAll();
})();
