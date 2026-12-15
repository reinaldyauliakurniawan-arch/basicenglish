"use strict";
/* Basic English by Just Speak — single-page app, no build step. */

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];
const TYPES = { vocab: "Kosakata", phrases: "Frasa" };
const INTERVAL = [0, 0, 1, 3, 7, 14]; // days until a card in box N comes back
const SESSION = 20, NEW_PER_SESSION = 10, EXAM_SIZE = 20, PASS = 80;
const KEY = "basic-english:v1";
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 864e5);
const cardKey = (lvl, type, item) => `${lvl}|${type}|${item.en}`;

/* ---------------- theme ---------------- */
// per device, not synced: someone may want dark on the phone and light on the laptop
const THEME_KEY = "basic-english:theme", darkMQ = matchMedia("(prefers-color-scheme: dark)");
const themePref = () => localStorage.getItem(THEME_KEY) || "auto";
function applyTheme() {
  const t = themePref(), dark = t === "dark" || (t === "auto" && darkMQ.matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  $('meta[name="theme-color"]').content = dark ? "#0b0f0e" : "#f2f4f3";
  $("#theme-btn").setAttribute("aria-label", dark ? "Ganti ke mode terang" : "Ganti ke mode gelap");
}
// follows the system until the first tap, then remembers the explicit choice
$("#theme-btn").addEventListener("click", () => {
  localStorage.setItem(THEME_KEY, document.documentElement.dataset.theme === "dark" ? "light" : "dark");
  applyTheme();
});
darkMQ.addEventListener("change", applyTheme);
applyTheme();

/* ---------------- state ---------------- */
const blank = () => ({ cards: {}, best: {}, hist: [], streak: { d: 0, n: 0 }, lvl: "A1" });
let S = load();
function load() {
  try { return { ...blank(), ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return blank(); }
}
function save() {
  localStorage.setItem(KEY, JSON.stringify(S));
  queuePush();
}
function touchStreak() {
  const t = today();
  if (S.streak.d === t) return;
  S.streak = { d: t, n: S.streak.d === t - 1 ? S.streak.n + 1 : 1 };
}
const streakNow = () => (S.streak.d >= today() - 1 ? S.streak.n : 0);

// Merge two progress blobs: keep the furthest progress for every card and score.
function merge(a, b) {
  const out = blank();
  out.lvl = a.lvl || b.lvl;
  for (const src of [a.cards, b.cards]) for (const k in src) {
    const cur = out.cards[k], c = src[k];
    if (!cur || c[0] > cur[0] || (c[0] === cur[0] && c[1] > cur[1])) out.cards[k] = c;
  }
  for (const src of [a.best, b.best]) for (const k in src) out.best[k] = Math.max(out.best[k] || 0, src[k]);
  const seen = new Set();
  out.hist = [...a.hist, ...b.hist].filter((h) => !seen.has(h.d + h.k) && seen.add(h.d + h.k)).sort((x, y) => y.d - x.d).slice(0, 50);
  const [s1, s2] = [a.streak, b.streak];
  out.streak = s1.d === s2.d ? { d: s1.d, n: Math.max(s1.n, s2.n) } : s1.d > s2.d ? s1 : s2;
  return out;
}

/* ---------------- content ---------------- */
const cache = {};
function getData(lvl, type) {
  const k = lvl + type;
  return (cache[k] ||= fetch(`data/${lvl.toLowerCase()}-${type}.json`).then((r) => {
    if (!r.ok) throw new Error(r.status);
    return r.json();
  }).catch((e) => { delete cache[k]; throw e; }));
}
// same arithmetic as startSession's queue: due cards first, then up to NEW_PER_SESSION new ones
const sessionSize = (st) => {
  const due = Math.min(st.due, SESSION);
  return due + Math.min(NEW_PER_SESSION, SESSION - due, st.unseen);
};
function stats(lvl, type, items) {
  const t = today();
  let mastered = 0, due = 0, unseen = 0;
  for (const it of items) {
    const c = S.cards[cardKey(lvl, type, it)];
    if (!c) { unseen++; continue; }
    if (c[0] >= 4) mastered++;
    if (c[1] <= t) due++;
  }
  return { total: items.length, mastered, due, unseen };
}

/* ---------------- shell: tabs ---------------- */
let tab = (location.hash.slice(1) in { learn: 1, exam: 1, progress: 1, account: 1 }) ? location.hash.slice(1) : "learn";
document.querySelectorAll(".tabs button").forEach((b) => b.addEventListener("click", () => {
  tab = b.dataset.tab;
  history.replaceState(null, "", "#" + tab);
  render();
  scrollTo(0, 0);
}));

const view = $("#view");
function render() {
  document.querySelectorAll(".tabs button").forEach((b) => b.toggleAttribute("aria-current", b.dataset.tab === tab));
  ({ learn: renderModes, exam: renderModes, progress: renderProgress, account: renderAccount })[tab]();
}

function levelSeg() {
  return `<div class="seg" role="group" aria-label="Pilih level">${LEVELS.map((l) =>
    `<button data-lvl="${l}" aria-pressed="${S.lvl === l}">${l}</button>`).join("")}</div>`;
}
function bindSeg() {
  view.querySelectorAll("[data-lvl]").forEach((b) => b.addEventListener("click", () => {
    S.lvl = b.dataset.lvl;
    localStorage.setItem(KEY, JSON.stringify(S)); // level choice is local, no need to sync
    render();
  }));
}

async function renderModes() {
  const exam = tab === "exam";
  const lvl = S.lvl;
  view.innerHTML = `
    <h1>${exam ? "Ujian" : "Hafalan"}</h1>
    <p class="lead">${exam
      ? `${EXAM_SIZE} soal pilihan ganda. Kamu lulus kalau skornya ${PASS}% atau lebih.`
      : "Ketuk kartu untuk melihat arti. Geser ke kiri kalau sudah hafal, ke kanan kalau belum."}</p>
    ${levelSeg()}
    <div class="cards" id="mode-cards"><div class="spinner" role="status" aria-label="Memuat"></div></div>`;
  bindSeg();
  let data;
  try {
    data = await Promise.all(Object.keys(TYPES).map((t) => getData(lvl, t)));
  } catch {
    $("#mode-cards").innerHTML = `<p class="empty">Materi gagal dimuat. Periksa koneksi internet, lalu muat ulang halaman.</p>`;
    return;
  }
  if (S.lvl !== lvl || tab !== (exam ? "exam" : "learn")) return; // user moved on while loading
  $("#mode-cards").innerHTML = Object.keys(TYPES).map((type, i) => {
    const st = stats(lvl, type, data[i]);
    const best = S.best[`${lvl}-${type}`];
    const pct = Math.round((st.mastered / st.total) * 100);
    return `<section class="card">
      <h2>${TYPES[type]} ${lvl}</h2>
      ${exam
        ? `<div class="stat"><b>${best == null ? "–" : best + "%"}</b><span>skor terbaik</span></div>
           <p>${best >= PASS ? `<span class="tag">Lulus</span>` : best == null ? "Kamu belum pernah ikut ujian ini." : `Perlu skor ${PASS}% untuk lulus.`}</p>
           <div style="height:16px"></div>
           <button class="btn" data-start="${type}">Mulai ujian</button>`
        : `<div class="stat"><b>${st.mastered.toLocaleString("id")}</b><span>dari ${st.total.toLocaleString("id")} hafal</span></div>
           <div class="bar" aria-hidden="true"><i style="width:${pct}%"></i></div>
           <p style="margin:-4px 0 16px">Sesi berikutnya: ${sessionSize(st)} kartu${st.due ? `, termasuk ${Math.min(st.due, SESSION)} kartu ulangan` : ""}. Kartu baru ditambahkan sedikit demi sedikit agar lebih mudah diingat.</p>
           <button class="btn" data-start="${type}">${st.due ? `Ulangi ${Math.min(st.due, SESSION)} kartu` : "Mulai hafalan"}</button>
           ${st.total > st.unseen ? `<button class="btn ghost" data-cards="${type}" style="margin-top:10px">Kartu saya (${(st.total - st.unseen).toLocaleString("id")})</button>` : ""}`}
    </section>`;
  }).join("");
  view.querySelectorAll("[data-start]").forEach((b) => b.addEventListener("click", () =>
    (exam ? startExam : startSession)(lvl, b.dataset.start)));
  view.querySelectorAll("[data-cards]").forEach((b) => b.addEventListener("click", () => showCards(lvl, b.dataset.cards)));
}

/* ---------------- my cards: everything already studied, open any time ---------------- */
async function showCards(lvl, type) {
  const seen = (await getData(lvl, type))
    .map((it) => [it, S.cards[cardKey(lvl, type, it)]]).filter(([, c]) => c)
    .sort((a, b) => b[1][0] - a[1][0] || a[0].en.localeCompare(b[0].en));
  const mastered = seen.filter(([, c]) => c[0] >= 4).length;
  openSheet(`Kartu saya · ${TYPES[type]} ${lvl}`, () => {});
  $("#sheet-meter").style.width = `${(mastered / seen.length) * 100}%`;
  $("#sheet-count").textContent = `${mastered}/${seen.length}`; // hafal / dipelajari, same short form as the session counter
  $("#sheet-body").innerHTML = `
    <button class="btn" id="practice">Latih ulang ${Math.min(SESSION, seen.length)} kartu</button>
    <p class="small" style="margin:8px 4px 16px">Latihan ini bebas dan tidak mengubah jadwal hafalanmu. Kartu yang kamu tandai Belum akan diulang lagi di sesi hafalan berikutnya.</p>
    <ul class="mycards">${seen.map(([it, c]) => `<li><div><b>${esc(it.en)}</b><span>${esc(it.id)}</span></div>
      ${c[0] >= 4 ? `<span class="tag">Hafal</span>` : `<span class="tag soft">Belajar</span>`}</li>`).join("")}</ul>`;
  $("#practice").onclick = () => startSession(lvl, type, seen.map(([it]) => it));
}

function renderProgress() {
  const rows = [];
  for (const lvl of LEVELS) for (const type in TYPES) {
    const pre = `${lvl}|${type}|`;
    let mastered = 0;
    for (const k in S.cards) if (k.startsWith(pre) && S.cards[k][0] >= 4) mastered++;
    const best = S.best[`${lvl}-${type}`];
    rows.push(`<tr><td>${lvl} ${TYPES[type]}</td><td class="num">${mastered.toLocaleString("id")}</td>
      <td class="num">${best == null ? "–" : best + "%"}${best >= PASS ? ` <span class="pass">✓</span>` : ""}</td></tr>`);
  }
  const n = streakNow();
  view.innerHTML = `
    <h1>Progres</h1>
    <p class="lead">Belajar sedikit tiap hari lebih ampuh daripada banyak sekaligus.</p>
    <section class="card streak">
      <div class="flame"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2s5 4.6 5 10a5 5 0 0 1-10 0c0-2 1-3.5 1-3.5S8.5 11 10 11c0-4 2-9 2-9zm0 20a7 7 0 0 0 7-7c0-1.2-.2-2.3-.6-3.3A7 7 0 0 1 5 15a7 7 0 0 0 7 7z"/></svg></div>
      <div><b>${n} hari</b><span class="small">${n ? "berturut-turut. Pertahankan!" : "Selesaikan satu sesi hari ini untuk memulai streak."}</span></div>
    </section>
    <p class="section-label">Per level</p>
    <section class="card"><table>
      <thead><tr><th>Materi</th><th class="num">Hafal</th><th class="num">Ujian terbaik</th></tr></thead>
      <tbody>${rows.join("")}</tbody></table></section>
    <p class="section-label">Riwayat ujian</p>
    <section class="card">${S.hist.length ? `<table><tbody>${S.hist.slice(0, 20).map((h) => {
      const [lvl, type] = h.k.split("-");
      return `<tr><td>${lvl} ${TYPES[type]}</td><td>${new Date(h.d).toLocaleDateString("id", { day: "numeric", month: "short" })}</td>
        <td class="num ${h.s >= PASS ? "pass" : ""}">${h.s}%</td></tr>`;
    }).join("")}</tbody></table>` : `<p class="empty">Belum ada ujian. Coba ujian pertamamu di tab Ujian.</p>`}</section>`;
}

/* ---------------- sheet (full-screen task view) ---------------- */
const overlay = $("#overlay");
let sheetClose = null, lastFocus = null;
function openSheet(title, onClose) {
  lastFocus = document.activeElement;
  $("#sheet-title").textContent = title;
  overlay.hidden = false;
  overlay.classList.remove("closing");
  document.body.style.overflow = "hidden";
  sheetClose = onClose;
  $("#sheet-close").focus();
}
function closeSheet() {
  if (sheetClose && sheetClose() === false) return;
  sheetClose = null;
  const done = () => { overlay.hidden = true; document.body.style.overflow = ""; render(); lastFocus?.focus(); };
  if (reduceMotion.matches) return done();
  overlay.classList.add("closing");
  overlay.addEventListener("animationend", done, { once: true });
}
$("#sheet-close").addEventListener("click", closeSheet);
const setMeter = (done, total) => {
  $("#sheet-meter").style.width = `${(done / total) * 100}%`;
  $("#sheet-count").textContent = `${Math.min(done + 1, total)}/${total}`;
};
let keyHandler = null;
document.addEventListener("keydown", (e) => {
  if (overlay.hidden) return;
  if (e.key === "Escape") return closeSheet();
  if (e.target.closest("input")) return;
  keyHandler?.(e);
});

/* ---------------- spring physics (critically damped by default) ---------------- */
function spring(from, to, velocity, onUpdate, { response = 0.35, damping = 1, stopAt } = {}) {
  const k = (2 * Math.PI / response) ** 2, c = (4 * Math.PI * damping) / response;
  let x = from, v = velocity, last = performance.now(), raf;
  const step = (now) => {
    const dt = Math.max(0, Math.min(0.032, (now - last) / 1000)); last = now; // rAF time can run behind performance.now()
    v += (-k * (x - to) - c * v) * dt; x += v * dt;
    if ((stopAt && stopAt(x)) || (Math.abs(v) < 4 && Math.abs(x - to) < 0.5)) return onUpdate(stopAt ? x : to, true);
    onUpdate(x, false);
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
}
// Apple's deceleration projection: where a flick would come to rest.
const project = (v, d = 0.998) => ((v / 1000) * d) / (1 - d);

/* ---------------- memorize session ---------------- */
// practice: optional list of already-studied cards to drill outside the schedule
async function startSession(lvl, type, practice) {
  const items = await getData(lvl, type);
  const t = today();
  const due = [], fresh = [];
  for (const it of items) {
    const c = S.cards[cardKey(lvl, type, it)];
    if (!c) fresh.push(it); else if (c[1] <= t) due.push([c[1], it]);
  }
  const queue = practice ? shuffle(practice.slice()).slice(0, SESSION) : due.sort((a, b) => a[0] - b[0]).slice(0, SESSION).map((d) => d[1]);
  if (!practice) queue.push(...shuffle(fresh).slice(0, Math.min(NEW_PER_SESSION, SESSION - queue.length)));
  const total = queue.length;
  let done = 0, known = 0, again = 0;
  openSheet(`${practice ? "Latih ulang · " : ""}${TYPES[type]} ${lvl}`, () => { keyHandler = null; });
  const body = $("#sheet-body");

  if (!total) {
    setMeter(0, 1);
    body.innerHTML = `<div class="result"><h3>Semua sudah dipelajari</h3><p>Tidak ada kartu yang perlu diulang hari ini. Kembali lagi besok, atau coba ujian level ini.</p>
      <div class="btns"><button class="btn" id="s-done">Selesai</button></div></div>`;
    $("#s-done").onclick = closeSheet;
    return;
  }

  function rate(item, ok) {
    const k = cardKey(lvl, type, item);
    const box = ok ? Math.min(5, (S.cards[k]?.[0] || 1) + 1) : 1;
    if (!(practice && ok)) S.cards[k] = [box, today() + INTERVAL[box]]; // early practice must not push the schedule forward
    touchStreak();
    save();
    if (ok) { known++; done++; } else { again++; queue.push(item); } // "Belum" comes back this session
    next();
  }

  function finish() {
    keyHandler = null;
    setMeter(total, total);
    $("#sheet-count").textContent = "";
    body.innerHTML = `<div class="result">
      <div class="ring" style="--p:100"><b>${known}</b></div>
      <h3>Sesi selesai</h3>
      <p>${known} kartu hafal${again ? `, ${again} kali menjawab Belum` : ""}. ${practice ? "Jadwal hafalanmu tidak berubah." : "Kartu-kartu ini akan muncul lagi sesuai jadwal."}</p>
      <div class="btns"><button class="btn" id="s-more">${practice ? "Latih lagi" : "Lanjut sesi baru"}</button><button class="btn ghost" id="s-done">Selesai</button></div></div>`;
    $("#s-more").onclick = () => startSession(lvl, type, practice);
    $("#s-done").onclick = closeSheet;
    $("#s-more").focus();
  }

  function next() {
    if (!queue.length) return finish();
    setMeter(done, total);
    const item = queue.shift();
    body.innerHTML = `
      <div class="stage">
        <div class="flash" id="flash" tabindex="0" role="button" aria-label="Kartu: ${esc(item.en)}. Tekan untuk membalik.">
          <div class="flash-inner">
            <div class="face front">
              <div class="word">${esc(item.en)}</div>
              ${item.pos ? `<div class="pos">${esc(item.pos)}</div>` : ""}
              <div class="hint">Ketuk untuk melihat arti</div>
            </div>
            <div class="face back" aria-live="polite">
              <div class="word" style="font-size:1.25rem">${esc(item.en)}</div>
              <div class="mean">${esc(item.id)}</div>
              ${item.ex ? `<div class="ex">${esc(item.ex)}</div>` : ""}
            </div>
          </div>
          <span class="stamp yes" aria-hidden="true">HAFAL</span>
          <span class="stamp no" aria-hidden="true">BELUM</span>
        </div>
      </div>
      <div class="rate" id="rate">
        <button class="btn ghost" id="flip-btn" style="grid-column:1/-1">Lihat arti</button>
        <button class="btn no" id="r-no">← Belum</button><button class="btn" id="r-yes">Hafal →</button>
      </div>`;
    const card = $("#flash"), stampYes = $(".stamp.yes", card), stampNo = $(".stamp.no", card);
    let flipped = false, x = 0, stop = null, busy = false;

    const paint = (nx) => {
      x = nx;
      card.style.transform = `translateX(${x}px) rotate(${x * 0.04}deg)`;
      const p = Math.min(1, Math.abs(x) / 120);
      stampYes.style.opacity = x < 0 ? p : 0; // swipe left (like "next" on social apps) = hafal
      stampNo.style.opacity = x > 0 ? p : 0;
    };
    const flip = () => {
      if (busy) return;
      flipped = !flipped;
      card.classList.toggle("flipped", flipped);
      card.setAttribute("aria-label", flipped ? `${item.en}: ${item.id}` : `Kartu: ${item.en}. Tekan untuk membalik.`);
      $("#flip-btn")?.remove(); // already seen the answer
    };
    const decide = (ok, v) => {
      if (busy) return;
      busy = true;
      stop?.();
      const w = card.offsetWidth, target = (ok ? -1 : 1) * w * 1.6;
      let rated = false;
      const go = () => { if (!rated) { rated = true; stop?.(); rate(item, ok); } };
      if (reduceMotion.matches) return go();
      setTimeout(go, 700); // the card must advance even if the browser throttles or skips animation frames
      stop = spring(x, target, v || (ok ? -1500 : 1500), (nx, end) => { paint(nx); if (end) go(); },
        { response: 0.4, stopAt: (nx) => Math.abs(nx) > w * 1.3 });
    };

    // Direct manipulation: card follows the finger 1:1, flick velocity decides.
    let startX = 0, startY = 0, origin = 0, hist = [], dragging = false, pid = null;
    card.addEventListener("pointerdown", (e) => {
      if (busy) return;
      stop?.(); // grab mid-flight: continue from the current on-screen position
      pid = e.pointerId; startX = e.clientX; startY = e.clientY; origin = x; dragging = false;
      hist = [[e.clientX, e.timeStamp]];
    });
    card.addEventListener("pointermove", (e) => {
      if (e.pointerId !== pid) return;
      const dx = e.clientX - startX, dy = e.clientY - startY;
      if (!dragging) {
        if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy)) return;
        dragging = true;
        card.setPointerCapture(pid);
      }
      hist.push([e.clientX, e.timeStamp]); if (hist.length > 6) hist.shift();
      const raw = origin + dx;
      paint(raw); // rating without flipping is allowed: people often already know the word
    });
    const release = (e) => {
      if (e.pointerId !== pid) return;
      pid = null;
      if (!dragging) { if (e.type === "pointerup") flip(); return; }
      const [x0, t0] = hist[0], [x1, t1] = hist[hist.length - 1];
      const v = t1 > t0 ? ((x1 - x0) / (t1 - t0)) * 1000 : 0;
      const landing = x + project(v);
      if (Math.abs(landing) > card.offsetWidth * 0.5) return decide(landing < 0, v);
      stop = spring(x, 0, v, (nx) => paint(nx), { response: 0.35, damping: 0.8 });
    };
    card.addEventListener("pointerup", release);
    card.addEventListener("pointercancel", release);
    card.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); flip(); } });
    $("#flip-btn").onclick = flip;
    $("#r-no").onclick = () => decide(false, 0);
    $("#r-yes").onclick = () => decide(true, 0);

    keyHandler = (e) => {
      if (e.target.tagName === "BUTTON" && (e.key === " " || e.key === "Enter")) return; // let buttons click
      if (e.key === " " || (e.key === "Enter" && e.target === document.body)) { e.preventDefault(); if (!flipped) flip(); }
      else if (e.key === "ArrowRight") decide(true, 0); // matches the "Hafal →" label
      else if (e.key === "ArrowLeft") decide(false, 0);
    };
    card.focus({ preventScroll: true });
  }
  next();
}

/* ---------------- exam ---------------- */
const gapRe = (en) => new RegExp(en.replace(/[?!.]+$/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");

function makeQuestions(items, type) {
  return shuffle(items.slice()).slice(0, EXAM_SIZE).map((it) => {
    const kinds = ["en2id", "id2en"];
    if (type === "phrases" && gapRe(it.en).test(it.ex)) kinds.push("gap", "gap");
    const kind = kinds[(Math.random() * kinds.length) | 0];
    const field = kind === "en2id" ? "id" : "en";
    // distractors: same part of speech first, so options look plausible
    const pos = it.pos?.split(",")[0];
    let pool = items.filter((o) => o !== it && o[field] !== it[field] && (!pos || o.pos?.startsWith(pos)));
    if (pool.length < 3) pool = items.filter((o) => o !== it && o[field] !== it[field]);
    const opts = [it[field]];
    for (const o of shuffle(pool)) { if (!opts.includes(o[field])) opts.push(o[field]); if (opts.length === 4) break; }
    return {
      it, kind, answer: it[field], opts: shuffle(opts),
      label: { en2id: "Apa artinya?", id2en: "Bahasa Inggrisnya?", gap: "Lengkapi kalimat" }[kind],
      text: kind === "en2id" ? it.en : kind === "id2en" ? it.id : null,
    };
  });
}

async function startExam(lvl, type) {
  const items = await getData(lvl, type);
  const qs = makeQuestions(items, type);
  let i = 0, score = 0, finished = false;
  const wrong = [];
  openSheet(`Ujian ${TYPES[type]} ${lvl}`, () => {
    if (!finished && i > 0 && !confirm("Keluar dari ujian? Jawabanmu di ujian ini tidak akan disimpan.")) return false;
    keyHandler = null;
  });
  const body = $("#sheet-body");

  function show() {
    const q = qs[i];
    setMeter(i, qs.length);
    let prompt;
    if (q.kind === "gap") {
      const parts = q.it.ex.split(gapRe(q.it.en));
      prompt = `<p class="q-text sentence">${esc(parts[0])}<span class="gap" aria-label="kosong"></span>${esc(parts.slice(1).join(""))}</p>`;
    } else prompt = `<p class="q-text">${esc(q.text)}</p>`;
    body.innerHTML = `
      <div class="q-prompt"><span class="q-kind">${q.label}</span>${prompt}</div>
      <div class="opts" role="group" aria-label="Pilihan jawaban">${q.opts.map((o, n) =>
        `<button class="opt" data-n="${n}"><kbd>${n + 1}</kbd><span>${esc(o)}</span></button>`).join("")}</div>
      <div class="next" id="next"></div>`;
    body.querySelectorAll(".opt").forEach((b) => b.addEventListener("click", () => answer(+b.dataset.n)));
    keyHandler = (e) => { const n = +e.key - 1; if (n >= 0 && n < q.opts.length) answer(n); };
    body.querySelector(".opt").focus({ preventScroll: true });
  }

  function answer(n) {
    const q = qs[i], btns = body.querySelectorAll(".opt");
    const ok = q.opts[n] === q.answer;
    btns.forEach((b, k) => {
      b.disabled = true;
      if (q.opts[k] === q.answer) b.classList.add("right");
      else if (k === n) b.classList.add("wrong");
    });
    if (ok) score++; else wrong.push(q);
    $("#next").innerHTML = `<p class="msg ${ok ? "" : "err"}" style="margin-bottom:12px;font-weight:700" role="status">
      ${ok ? "Benar!" : `Kurang tepat. Jawaban yang benar: ${esc(q.answer)}`}</p>
      <button class="btn" id="go">${i + 1 < qs.length ? "Lanjut" : "Lihat hasil"}</button>`;
    const go = () => { i++; i < qs.length ? show() : result(); };
    $("#go").onclick = go;
    $("#go").focus({ preventScroll: true });
    keyHandler = (e) => { if (e.key === "Enter") { e.preventDefault(); go(); } };
  }

  function result() {
    finished = true;
    keyHandler = null;
    const pct = Math.round((score / qs.length) * 100), k = `${lvl}-${type}`, pass = pct >= PASS;
    const prev = S.best[k];
    S.best[k] = Math.max(prev || 0, pct);
    S.hist.unshift({ d: Date.now(), k, s: pct });
    S.hist = S.hist.slice(0, 50);
    touchStreak();
    save();
    setMeter(qs.length, qs.length);
    $("#sheet-count").textContent = "";
    body.innerHTML = `<div class="result">
      <div class="ring" style="--p:${pct};--ring:${pass ? "var(--brand)" : "var(--bad)"}"><b>${pct}%</b></div>
      <h3>${pass ? "Lulus!" : "Belum lulus"}</h3>
      <p>${score} dari ${qs.length} benar.${pass ? "" : ` Perlu ${PASS}% untuk lulus.`}${prev != null && pct > prev ? " Skor terbaik baru!" : ""}</p>
      <div class="btns"><button class="btn" id="e-again">Ujian lagi</button><button class="btn ghost" id="e-done">Selesai</button></div>
      ${wrong.length ? `<div class="review"><p class="section-label">Yang perlu dipelajari lagi</p><ul>${wrong.map((q) =>
        `<li><b>${esc(q.it.en)}</b><span>${esc(q.it.id)}</span></li>`).join("")}</ul></div>` : ""}
    </div>`;
    $("#e-again").onclick = () => startExam(lvl, type);
    $("#e-done").onclick = closeSheet;
    $("#e-again").focus();
  }
  show();
}

/* ---------------- account + sync (api.php + MySQL, optional) ---------------- */
let configured = false, user = null, authMode = "login", syncState = "";

async function api(action, body) {
  const r = await fetch(`api.php?action=${action}`, body === undefined ? { credentials: "same-origin" } : {
    method: "POST", credentials: "same-origin",
    headers: { "Content-Type": "application/json", "X-Requested-With": "fetch" },
    body: JSON.stringify(body),
  });
  const json = await r.json(); // throws on static hosting (no PHP): caller treats that as "no accounts"
  if (!r.ok) throw Object.assign(new Error(json.error || r.status), { code: json.error, status: r.status });
  return json;
}
const rerenderAccount = () => { if (tab === "account" && overlay.hidden) render(); };

// Accounts exist only where api.php runs (e.g. InfinityFree); elsewhere the app stays in guest mode.
api("me").then((r) => {
  configured = true;
  user = r.email;
  if (user) pull(); else rerenderAccount();
}).catch(() => {});

async function pull() {
  syncState = "Memuat progres…"; rerenderAccount();
  try {
    const { data } = await api("load");
    if (data) S = merge(S, data);
    localStorage.setItem(KEY, JSON.stringify(S));
    await push();
  } catch (e) {
    if (e.status === 401) { user = null; syncState = ""; }
    else syncState = "Progres dari akun gagal dimuat. Coba muat ulang halaman.";
  }
  if (overlay.hidden) render();
}
let pushTimer = null;
function queuePush() {
  if (!user) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(push, 1500);
}
async function push() {
  if (!user) return;
  try {
    await api("save", { data: S });
    syncState = "Progres tersimpan di akunmu.";
  } catch (e) {
    if (e.status === 401) { user = null; syncState = "Sesi berakhir. Silakan masuk lagi."; }
    else syncState = "Progres belum tersimpan ke akun. Nanti dicoba lagi otomatis.";
  }
  rerenderAccount();
}
addEventListener("online", () => queuePush());

const AUTH_ERR = {
  credentials: "Email atau password salah.",
  exists: "Email ini sudah terdaftar. Silakan masuk.",
  email: "Masukkan alamat email yang benar.",
  password: "Password minimal 6 karakter.",
};

function renderAccount() {
  let html = `<h1>Akun</h1>`;
  if (!configured) {
    html += `<p class="lead">Progresmu tersimpan otomatis di perangkat ini.</p>`;
  } else if (user) {
    html += `<p class="lead">Progresmu tersimpan di akun, jadi bisa dilanjutkan di HP atau laptop lain setelah kamu masuk.</p>
      <section class="card"><h2>${esc(user)}</h2><p role="status">${esc(syncState)}</p>
        <div style="height:16px"></div><button class="btn ghost" id="logout">Keluar</button></section>`;
  } else {
    const login = authMode === "login";
    html += `<p class="lead">${login
      ? "Masuk supaya progresmu tersimpan di akun dan bisa dilanjutkan di perangkat lain. Tanpa akun pun kamu tetap bisa belajar."
      : "Buat akun gratis. Progres yang sudah ada di perangkat ini akan ikut dipindahkan ke akunmu."}</p>
      <section class="card"><form id="auth" novalidate>
        <label>Email<input type="email" name="email" autocomplete="email" required></label>
        <label>Password<input type="password" name="password" minlength="6" required autocomplete="${login ? "current-password" : "new-password"}"></label>
        ${login ? "" : `<p class="small" style="margin:0">Ingat baik-baik password-mu. Saat ini password belum bisa direset lewat email.</p>`}
        <p class="msg err" id="auth-msg" role="alert">${esc(syncState)}</p>
        <button class="btn" type="submit">${login ? "Masuk" : "Daftar"}</button>
      </form>
      <button class="link" data-mode="${login ? "register" : "login"}">${login ? "Belum punya akun? Daftar" : "Sudah punya akun? Masuk"}</button>
      </section>`;
  }
  html += `<p class="section-label">Tentang</p>
    <section class="card small">
      <p><b>Basic English by Just Speak</b>: belajar kosakata dan frasa bahasa Inggris level A1–C2, gratis.</p>
      <p>Daftar kata: CEFR-J Wordlist v1.5, Tono Laboratory, Tokyo University of Foreign Studies (A1–B2) dan Octanove Vocabulary Profile C1/C2, Octanove Labs (CC BY-SA 4.0). Terjemahan sebagian dari
      <a href="https://en.wiktionary.org" target="_blank" rel="noopener">Wiktionary</a> (CC BY-SA 4.0) dan FreeDict eng-ind.
      Contoh kalimat dari <a href="https://tatoeba.org" target="_blank" rel="noopener">Tatoeba</a> (CC BY 2.0 FR).
      Data materi dirilis dengan lisensi CC BY-SA 4.0.</p>
    </section>`;
  view.innerHTML = html;

  view.querySelectorAll("[data-mode]").forEach((b) => b.addEventListener("click", () => { authMode = b.dataset.mode; syncState = ""; render(); }));
  $("#logout")?.addEventListener("click", async (e) => {
    e.target.disabled = true;
    clearTimeout(pushTimer);
    await push(); // don't lose the last unsynced change
    try { await api("logout", {}); } catch { /* local logout still happens */ }
    localStorage.removeItem(KEY);
    S = blank();
    user = null; authMode = "login"; syncState = "";
    render();
  });
  $("#auth")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target), email = String(fd.get("email")).trim(), password = String(fd.get("password"));
    const msg = $("#auth-msg"), btn = e.target.querySelector("button");
    if (!/^\S+@\S+\.\S+$/.test(email)) return (msg.textContent = AUTH_ERR.email);
    if (password.length < 6) return (msg.textContent = AUTH_ERR.password);
    btn.disabled = true; msg.textContent = "";
    try {
      user = (await api(authMode, { email, password })).email;
      syncState = "";
      pull(); // merges this device's guest progress into the account
    } catch (err) {
      btn.disabled = false;
      msg.textContent = AUTH_ERR[err.code] || "Ada gangguan di server. Coba beberapa saat lagi.";
    }
  });
}

/* ---------------- toast for offline ---------------- */
addEventListener("offline", () => {
  const t = $("#toast");
  t.textContent = "Kamu sedang offline. Progres tetap tersimpan di perangkat ini.";
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 3500);
});

render();
