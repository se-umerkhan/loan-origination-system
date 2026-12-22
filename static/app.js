/* ==========================================================================
   Loan Approval Prediction - front end (no external libraries)
   ========================================================================== */
"use strict";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const Y = "#ffc400", GREY = "#3a3a3a", RED = "#ef4444";

const S = { data: null, model: "dt", live: true, screen: "lobby", real: null, busy: false, chartsDrawn: false, modelsDrawn: false, livedOnce: false };

function money(v) {
  const a = Math.abs(v), s = v < 0 ? "-" : "";
  if (a >= 1e7) return `Rs ${s}${(a / 1e7).toFixed(2)} Cr`;
  if (a >= 1e5) return `Rs ${s}${(a / 1e5).toFixed(1)} Lac`;
  return `Rs ${s}${a.toLocaleString()}`;
}
const pct = (v, d = 1) => `${(v * 100).toFixed(d)}%`;
const fmt = v => Number(v).toLocaleString();
const modelName = m => (m === "dt" ? "Decision Tree" : "Random Forest");

/* ---------------------------------------------------------------- tooltip */
const tip = $("#tip");
document.addEventListener("mousemove", e => {
  const el = e.target.closest("[data-tip]");
  if (!el) { tip.classList.remove("show"); return; }
  tip.innerHTML = el.dataset.tip;
  tip.classList.add("show");
  tip.style.left = clamp(e.clientX + 14, 8, innerWidth - tip.offsetWidth - 8) + "px";
  tip.style.top = clamp(e.clientY + 14, 8, innerHeight - tip.offsetHeight - 8) + "px";
});

/* ---------------------------------------------------------------- character */
function personSVG({ shirt = Y, pants = "#2c2c2c", skin = "#e9b994", hair = "#111", id = "" } = {}) {
  return `
  <g class="person-root" id="${id}">
   <g class="person-jump"><g class="person-bob">
    <rect class="leg-l" x="-15" y="-62" width="13" height="58" rx="6" fill="${pants}"/>
    <rect class="leg-r" x="2" y="-62" width="13" height="58" rx="6" fill="${pants}"/>
    <ellipse cx="-9" cy="-3" rx="11" ry="5" fill="#000"/><ellipse cx="9" cy="-3" rx="11" ry="5" fill="#000"/>
    <g class="arm-l"><rect x="-36" y="-120" width="12" height="54" rx="6" fill="${shirt}"/><circle cx="-30" cy="-64" r="7" fill="${skin}"/></g>
    <g class="arm-r"><rect x="24" y="-120" width="12" height="54" rx="6" fill="${shirt}"/><circle cx="30" cy="-64" r="7" fill="${skin}"/>
      <g class="moneybag" transform="translate(30 -52)"><path d="M-12 0 Q-15 18 0 19 Q15 18 12 0 Q6 -6 0 -6 Q-6 -6 -12 0Z" fill="#d9a400"/><path d="M-5 -6 L-8 -13 L8 -13 L5 -6Z" fill="#a67c00"/><text x="0" y="12" text-anchor="middle" font-size="10" font-weight="900" fill="#000" font-family="Segoe UI">Rs</text></g>
    </g>
    <path d="M-26 -114 Q-26 -124 -14 -124 L14 -124 Q26 -124 26 -114 L24 -58 L-24 -58Z" fill="${shirt}"/>
    <path d="M-7 -124 L0 -110 L7 -124Z" fill="#000" opacity=".8"/>
    <rect x="-24" y="-64" width="48" height="7" rx="2" fill="#000" opacity=".6"/>
    <g class="person-head">
     <rect x="-6" y="-130" width="12" height="10" fill="${skin}"/>
     <circle cx="-26" cy="-148" r="5" fill="${skin}"/><circle cx="26" cy="-148" r="5" fill="${skin}"/>
     <circle cx="0" cy="-150" r="26" fill="${skin}"/>
     <path d="M-27 -150 Q-30 -182 0 -180 Q30 -182 27 -150 Q22 -168 4 -168 Q-8 -160 -27 -150Z" fill="${hair}"/>
     <ellipse class="blinker" cx="-9" cy="-149" rx="3" ry="3.6" fill="#111"/>
     <ellipse class="blinker" cx="9" cy="-149" rx="3" ry="3.6" fill="#111"/>
     <line class="brow brow-l" x1="-14" y1="-158" x2="-4" y2="-159" stroke="#111" stroke-width="2.5" stroke-linecap="round"/>
     <line class="brow brow-r" x1="4" y1="-159" x2="14" y2="-158" stroke="#111" stroke-width="2.5" stroke-linecap="round"/>
     <path class="mouth" d="M-9 -139 Q0 -130 9 -139" stroke="#5a2a2a" stroke-width="2.6" fill="none" stroke-linecap="round"/>
     <path class="sweat" d="M24 -166 Q28 -158 24 -155 Q20 -158 24 -166Z" fill="#9ad"/>
    </g>
   </g></g>
  </g>`;
}
const MOUTH = { grin: "M-11 -140 Q0 -127 11 -140", happy: "M-9 -139 Q0 -131 9 -139", neutral: "M-8 -136 Q0 -136 8 -136", worried: "M-9 -132 Q0 -139 9 -132" };
function setMood(root, mood) {
  if (!root) return;
  root.classList.remove("happy", "neutral", "worried");
  root.classList.add(mood === "grin" ? "happy" : mood);
  const m = $(".mouth", root);
  m.setAttribute("d", MOUTH[mood]); m.style.d = `path("${MOUTH[mood]}")`;
  const [l, r, dy] = { grin: [0, 0, -3], happy: [0, 0, -2], neutral: [-5, 4, 0], worried: [-16, 16, 1] }[mood];
  $(".brow-l", root).style.transform = `translateY(${dy}px) rotate(${l}deg)`;
  $(".brow-r", root).style.transform = `translateY(${dy}px) rotate(${r}deg)`;
}

/* ---------------------------------------------------------------- navigation */
function go(screen) {
  S.screen = screen;
  $$(".screen").forEach(s => s.classList.toggle("active", s.id === screen));
  $$(".dtab").forEach(t => t.classList.toggle("active", t.dataset.go === screen));
  scrollTo({ top: 0 });
  if (screen === "lab" && !S.chartsDrawn) { drawCharts(); S.chartsDrawn = true; }
  if (screen === "lobby") countUp();
  if (screen === "counter" && !S.livedOnce) { S.livedOnce = true; livePredict(); }
  observeReveals();
}
document.addEventListener("click", e => { const g = e.target.closest("[data-go]"); if (g) go(g.dataset.go); });
addEventListener("keydown", e => {
  if (e.target.matches("input")) return;
  const map = { 1: "lobby", 2: "counter", 3: "lab" };
  if (map[e.key]) go(map[e.key]);
});

function moveThumb() {
  const on = $("#modelSeg button.on"), th = $("#mtThumb");
  if (on) { th.style.left = on.offsetLeft + "px"; th.style.width = on.offsetWidth + "px"; }
}
addEventListener("resize", moveThumb);
function setModel(m) {
  S.model = m;
  $$("#modelSeg button").forEach(b => b.classList.toggle("on", b.dataset.m === m));
  moveThumb();
  $$(".model-card").forEach(c => c.classList.toggle("active", c.dataset.m === m));
  if (S.data && $(".model-card")) { drawTestGrid(m); drawImportance(m); $("#gridModel").textContent = $("#impModel").textContent = modelName(m); }
  if (S.livedOnce) livePredict();
}
$$("#modelSeg button").forEach(b => b.addEventListener("click", () => setModel(b.dataset.m)));

const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  const t = e.target;
  t.classList.add("in");
  $$(".arc", t).forEach(c => c.style.strokeDashoffset = c.dataset.off);
  $$(".fill", t).forEach(f => f.style.width = f.dataset.w + "%");
  io.unobserve(t);
}), { threshold: .2 });
function observeReveals() { $$(".reveal:not(.in)").forEach(el => io.observe(el)); }

/* ==========================================================================
   OVERVIEW
   ========================================================================== */
function buildLobby() {
  let w = "";
  const bldg = [[0, 262, 58], [52, 228, 44], [100, 286, 60], [444, 250, 48], [488, 210, 54], [540, 276, 60]];
  let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  for (const [bx, by, bw] of bldg)
    for (let y = by + 14; y < 390; y += 18) for (let x = bx + 8; x < bx + bw - 8; x += 14)
      if (rnd() < .35) w += `<rect x="${x}" y="${y}" width="6" height="8" opacity="${(.25 + rnd() * .55).toFixed(2)}"/>`;
  $("#skyWindows").innerHTML = w;
  $("#walker").innerHTML = personSVG({ id: "walkerP" });
  lobbyLoop();
}
async function lobbyLoop() {
  const pos = $("#walkerPos"), wp = $("#walkerP"), bubble = $("#bubble"), bt = $("#bubbleText"), bank = $("#bank");
  const setX = (x, sc = 1, op = 1) => { pos.setAttribute("transform", `translate(${x} 400)`); $("#walkerScale").setAttribute("transform", `scale(${.44 * sc})`); pos.style.opacity = op; };
  const tween = (ms, fn) => new Promise(res => {
    const t0 = performance.now();
    const step = t => { const k = clamp((t - t0) / ms, 0, 1); fn(k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2); k < 1 ? requestAnimationFrame(step) : res(); };
    requestAnimationFrame(step);
  });
  while (true) {
    if (S.screen !== "lobby" || document.hidden) { await sleep(500); continue; }
    setMood(wp, "neutral"); setX(-60);
    wp.classList.add("walking");
    await tween(3400, k => setX(-60 + 298 * k));
    wp.classList.remove("walking");
    bt.textContent = "Rs ?"; bubble.classList.add("show");
    await sleep(1300);
    bt.textContent = "Approved"; setMood(wp, "grin");
    bank.classList.add("door-open"); burstCoins();
    await sleep(1600);
    bubble.classList.remove("show");
    wp.classList.add("walking");
    await tween(1100, k => setX(238 + 62 * k, 1 - .35 * k, 1 - k));
    wp.classList.remove("walking");
    await sleep(500); bank.classList.remove("door-open");
    await sleep(1800);
  }
}
function burstCoins() {
  const g = $("#coins");
  for (let i = 0; i < 7; i++) {
    const c = document.createElementNS("http://www.w3.org/2000/svg", "g");
    c.innerHTML = `<circle r="8" fill="#b38600"/><circle r="6" fill="${Y}"/>`;
    g.appendChild(c);
    const dx = (i - 3) * 30, up = 80 + Math.random() * 50;
    c.animate([
      { transform: "translate(300px,190px) scale(.3)", opacity: 0 },
      { transform: `translate(${300 + dx * .6}px,${190 - up}px) scale(1)`, opacity: 1, offset: .45 },
      { transform: `translate(${300 + dx}px,${384 + Math.random() * 10}px) scale(.9)`, opacity: 1 },
    ], { duration: 1500, delay: i * 60, easing: "cubic-bezier(.3,.1,.5,1)", fill: "forwards" })
      .finished.then(() => c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, delay: 300, fill: "forwards" }).finished.then(() => c.remove()));
  }
}
function countUp() {
  if (!S.data) return;
  const vals = { rows: S.data.rows, features: S.data.features, acc: S.data.models.dt.accuracy * 100 };
  $$("[data-count]").forEach(el => {
    const target = vals[el.dataset.count], dec = +(el.dataset.dec || 0), suf = el.dataset.suffix || "", t0 = performance.now();
    const step = t => {
      const k = clamp((t - t0) / 1400, 0, 1), e = 1 - Math.pow(1 - k, 4);
      el.textContent = (target * e).toLocaleString(undefined, { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

/* ==========================================================================
   DATA LAB - pipeline
   ========================================================================== */
function buildPipeline() {
  const box = $("#steps");
  S.data.pipeline.forEach((p, i) => {
    const d = document.createElement("div");
    d.className = "step"; d.dataset.i = i;
    d.innerHTML = `<div class="dot">${i + 1}</div><div class="txt">${p.title}</div>`;
    d.addEventListener("click", () => { if (!S.piping) inspect(i); });
    box.appendChild(d);
  });
  inspect(0);
}
function table(header, rows, cls = {}, n = 5) {
  return `<div class="table-wrap"><table class="data"><tr>${header.map(h => `<th class="${cls[h] || ""}">${h}</th>`).join("")}</tr>${rows.slice(0, n).map(r => `<tr>${header.map(h => {
    const v = r[h]; return `<td class="${cls[h] || ""}">${typeof v === "number" && v > 9999 ? fmt(v) : v}</td>`;
  }).join("")}</tr>`).join("")}</table></div>`;
}
function inspect(i) {
  const D = S.data, p = D.pipeline[i], body = $("#inspBody");
  $$(".step").forEach(s => s.classList.toggle("selected", +s.dataset.i === i));
  $("#inspTag").textContent = `Step ${i + 1} of 8`;
  $("#inspTitle").textContent = p.title;
  body.style.animation = "none"; body.offsetHeight; body.style.animation = "";
  const shape = $("#inspShape"), r0 = D.raw_preview[0];
  let html = `<p class="card-sub">${p.detail}</p>`;
  if (i === 0) {
    shape.textContent = `${fmt(D.rows)} × ${D.raw_columns}`;
    html += table(D.raw_header, D.raw_preview);
  } else if (i === 1) {
    shape.textContent = `${D.missing} missing`;
    html += `<div class="pairs">
      <div class="pair"><span>Column name</span><b><code>" cibil_score"</code> → <code>"cibil_score"</code></b></div>
      <div class="pair"><span>Text value</span><b><code>" Graduate"</code> → <code>"Graduate"</code></b></div>
      <div class="pair"><span>Missing values</span><b>0 in all ${D.raw_columns} columns</b></div>
      <div class="pair"><span>Rows removed</span><b>none</b></div></div>`;
  } else if (i === 2) {
    shape.textContent = "13 → 12 columns";
    html += table(D.raw_header, D.raw_preview, { loan_id: "gone" });
  } else if (i === 3) {
    shape.textContent = "4 → 2 columns";
    html += `<p class="card-sub">Example, applicant #1:</p>
      <div class="equation"><div class="term"><small>Bank</small>${money(r0.bank_asset_value)}</div><span class="op">+</span><div class="term"><small>Luxury</small>${money(r0.luxury_assets_value)}</div><span class="op">=</span><div class="term res"><small>Movable assets</small>${money(r0.bank_asset_value + r0.luxury_assets_value)}</div></div>
      <div class="equation"><div class="term"><small>Residential</small>${money(r0.residential_assets_value)}</div><span class="op">+</span><div class="term"><small>Commercial</small>${money(r0.commercial_assets_value)}</div><span class="op">=</span><div class="term res"><small>Immovable assets</small>${money(r0.residential_assets_value + r0.commercial_assets_value)}</div></div>`;
  } else if (i === 4) {
    shape.textContent = "text → 0 / 1";
    html += `<div class="pairs">
      <div class="pair"><span>Graduate</span><b>1</b></div><div class="pair"><span>Not Graduate</span><b>0</b></div>
      <div class="pair"><span>Self-employed: Yes</span><b>1</b></div><div class="pair"><span>Self-employed: No</span><b>0</b></div>
      <div class="pair"><span>Approved</span><b class="y">1</b></div><div class="pair"><span>Rejected</span><b>0</b></div></div>
      <p class="card-sub" style="margin:16px 0 10px">Final model-ready table (new columns highlighted):</p>
      ${table(D.clean_header, D.clean_preview, { Movable_assets: "new", Immovable_assets: "new" }, 4)}`;
  } else if (i === 5) {
    shape.textContent = `${fmt(D.train_rows)} / ${D.test_rows}`;
    html += `<div class="split-bar"><div class="tr" id="sTr">Training · ${fmt(D.train_rows)}</div><div class="te" id="sTe">Test · ${D.test_rows}</div></div>
      <div class="note">The test rows are kept hidden during training, so the final score shows how the model does on <b>new</b> applicants. <code>random_state=42</code> makes the split repeatable.</div>`;
    setTimeout(() => { const a = $("#sTr"), b = $("#sTe"); if (a) { a.style.width = "80%"; b.style.width = "20%"; } }, 60);
  } else if (i === 6) {
    const dt = D.models.dt, rf = D.models.rf;
    shape.textContent = "2 models";
    html += `<div class="big-pair">
      <div><small>Decision Tree</small><span class="big y">${dt.depth}</span><small>levels deep · ${dt.leaves} leaves</small></div>
      <div><small>Random Forest</small><span class="big">${rf.trees}</span><small>trees · majority vote</small></div></div>`;
  } else {
    const dt = D.models.dt, rf = D.models.rf;
    shape.textContent = `${D.test_rows} test rows`;
    html += `<div class="big-pair">
      <div><small>Decision Tree accuracy</small><span class="big y">${pct(dt.accuracy)}</span><small>${dt.errors} mistakes</small></div>
      <div><small>Random Forest accuracy</small><span class="big">${pct(rf.accuracy)}</span><small>${rf.errors} mistakes</small></div></div>
      <div class="note">The <b>Decision Tree</b> made fewer mistakes, so it is our final model.</div>`;
  }
  body.innerHTML = html;
}
async function runPipeline() {
  const btn = $("#runPipe"), steps = $$(".step"), rail = $("#rail"), state = $("#pipeState");
  S.piping = true; btn.disabled = true; btn.textContent = "Running…"; state.textContent = "running"; state.className = "tag y";
  steps.forEach(s => s.classList.remove("done", "running")); rail.style.height = "0px";
  for (let i = 0; i < steps.length; i++) {
    steps[i].classList.add("running"); inspect(i);
    await sleep(i === 5 ? 1800 : 1300);
    steps[i].classList.replace("running", "done");
    steps[i].querySelector(".dot").textContent = "✓";
    rail.style.height = (steps[i].offsetTop + steps[i].offsetHeight / 2 - 16) + "px";
  }
  state.textContent = "complete"; S.piping = false;
  btn.disabled = false; btn.textContent = "Run again";
  setTimeout(() => steps.forEach((s, i) => s.querySelector(".dot").textContent = i + 1), 2500);
}

/* ==========================================================================
   DATA LAB - charts
   ========================================================================== */
const card = (cls, title, sub, inner, note = "") =>
  `<div class="card chart reveal ${cls}"><div class="card-title"><h3>${title}</h3></div><div class="card-sub">${sub}</div>${inner}${note ? `<div class="note">${note}</div>` : ""}</div>`;

function drawCharts() {
  const D = S.data;
  let html = "";

  // 1. target donut
  const tot = D.approved + D.rejected, C = 2 * Math.PI * 70, a = D.approved / tot;
  html += card("span-4", "Loan status", "Approved vs rejected in the dataset.",
    `<svg viewBox="0 0 240 190"><g transform="translate(120 95) rotate(-90)">
      <circle r="70" fill="none" stroke="${GREY}" stroke-width="22"/>
      <circle class="arc" r="70" fill="none" stroke="${Y}" stroke-width="22" stroke-dasharray="${C}" stroke-dashoffset="${C}" data-off="${C * (1 - a)}" data-tip="<b>Approved</b>: ${fmt(D.approved)}"/>
     </g><text x="120" y="96" text-anchor="middle" style="font-size:28px;font-weight:800;fill:#f2f2f2">${pct(a, 0)}</text>
     <text x="120" y="116" text-anchor="middle">approved</text></svg>
     <div class="legend" style="justify-content:center;margin-top:8px"><span><i style="background:${Y}"></i>Approved ${fmt(D.approved)}</span><span><i style="background:${GREY}"></i>Rejected ${fmt(D.rejected)}</span></div>`);

  // 2. CIBIL histogram
  {
    const W = 680, H = 270, L = 40, B = 30, T = 44, R = 10, bins = D.cibil_hist;
    const max = Math.max(...bins.map(b => b.approved + b.rejected)), bw = (W - L - R) / bins.length, sy = v => (H - B - T) * v / max;
    let g = "";
    for (let k = 0; k <= 4; k++) { const v = Math.round(max * k / 4), y = H - B - sy(v); g += `<line class="gridline" x1="${L}" x2="${W - R}" y1="${y}" y2="${y}"/><text x="${L - 6}" y="${y + 4}" text-anchor="end">${v}</text>`; }
    bins.forEach((b, k) => {
      const x = L + k * bw + 2, ha = sy(b.approved), hr = sy(b.rejected), t = `<b>CIBIL ${b.lo}–${b.hi - 1}</b><br>Approved ${b.approved} · Rejected ${b.rejected}`;
      g += `<rect class="bar" style="transition-delay:${k * 25}ms" x="${x}" y="${H - B - ha}" width="${bw - 4}" height="${ha}" fill="${Y}" data-tip="${t}"/>`;
      g += `<rect class="bar" style="transition-delay:${k * 25 + 150}ms" x="${x}" y="${H - B - ha - hr}" width="${bw - 4}" height="${hr}" fill="${GREY}" data-tip="${t}"/>`;
      if (k % 4 === 0) g += `<text x="${x + bw / 2}" y="${H - 10}" text-anchor="middle">${b.lo}</text>`;
    });
    const xs = L + (549.5 - 300) / 600 * (W - L - R);
    g += `<g class="fade"><line x1="${xs}" x2="${xs}" y1="${T - 34}" y2="${H - B}" stroke="#fff" stroke-width="1.5" stroke-dasharray="4 4"/>
      <text x="${xs + 8}" y="${T - 22}" style="fill:#f2f2f2;font-weight:600">CIBIL = 550</text></g>`;
    html += card("span-8", "CIBIL score decides the outcome", "Number of applicants at each CIBIL score, split by outcome.",
      `<div class="legend"><span><i style="background:${Y}"></i>Approved</span><span><i style="background:${GREY}"></i>Rejected</span></div>
       <svg viewBox="0 0 ${W} ${H}"><line class="axis" x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}"/>${g}</svg>`,
      `Below <b>550</b> nearly everyone is rejected, above it nearly everyone is approved.`);
  }

  // 3. approval rate by band
  {
    const rows = D.cibil_bands.map(b => `<div class="hb" data-tip="${fmt(b.count)} applicants"><span>${b.band} <span style="color:#5c5c5c">${b.range}</span></span><div class="track"><div class="fill" data-w="${b.rate * 100}"></div></div><b>${pct(b.rate, 0)}</b></div>`).join("");
    html += card("span-6", "Approval rate by CIBIL band", "Share of applicants approved in each credit band.", `<div class="hbars">${rows}</div>`,
      `Average CIBIL: <b>${D.cibil_mean.approved.toFixed(0)}</b> for approved vs <b>${D.cibil_mean.rejected.toFixed(0)}</b> for rejected.`);
  }

  // 4. correlation with loan status
  {
    const { labels, matrix } = D.corr, last = matrix[matrix.length - 1];
    const rows = labels.slice(0, -1).map((l, i) => [l, last[i]]).sort((p, q) => Math.abs(q[1]) - Math.abs(p[1]));
    const html4 = rows.map(([l, v]) => `<div class="hb" data-tip="Pearson correlation with loan status: <b>${v.toFixed(3)}</b>"><span>${l}</span><div class="track"><div class="fill" data-w="${Math.max(Math.abs(v) * 100, 1)}" style="${v < 0 ? "background:#6b6b6b" : ""}"></div></div><b>${v.toFixed(2)}</b></div>`).join("");
    html += card("span-6", "Correlation with loan status", "How strongly each feature moves with approval (0 = no relation).", `<div class="hbars">${html4}</div>`,
      `Only <b>CIBIL score</b> has a strong link. Income, education and dependents barely matter.`);
  }

  $("#charts").innerHTML = html;
  observeReveals();
}

/* ==========================================================================
   MODELS
   ========================================================================== */
function drawModels() {
  const D = S.data, best = D.models.dt.accuracy >= D.models.rf.accuracy ? "dt" : "rf";
  $("#modelCards").innerHTML = ["dt", "rf"].map(k => {
    const m = D.models[k], C = 2 * Math.PI * 54, cm = m.confusion, col = k === "dt" ? Y : "#f2f2f2";
    return `<div class="card model-card reveal" data-m="${k}">
      <div class="mc-state">${k === best ? `<span class="tag y">Best model</span>` : ""}</div>
      <div class="mc-top">
        <div class="ring"><svg viewBox="0 0 128 128"><circle cx="64" cy="64" r="54" fill="none" stroke="#1f1f1f" stroke-width="10"/>
          <circle class="arc" cx="64" cy="64" r="54" fill="none" stroke="${col}" stroke-width="10" stroke-dasharray="${C}" stroke-dashoffset="${C}" data-off="${C * (1 - m.accuracy)}"/></svg>
          <div class="val"><div><b style="color:${col}">${pct(m.accuracy)}</b><small>accuracy</small></div></div></div>
        <div class="mc-meta"><h3><span class="mc-radio"></span>${m.name}</h3>
          ${k === "dt" ? `One tree of yes/no questions,<br><b>${m.depth}</b> levels deep.` : `<b>${m.trees}</b> trees that vote;<br>the majority wins.`}
          <br>Mistakes: <b>${m.errors}</b> of ${D.test_rows}</div>
      </div>
      <div class="metrics4">
        ${[["Accuracy", m.accuracy, "Correct out of all test applicants"], ["Precision", m.precision, "When it says approved, how often it is right"], ["Recall", m.recall, "Of truly approved applicants, how many it found"], ["F1", m.f1, "Balance of precision and recall"]]
          .map(([n, v, t]) => `<div data-tip="${t}"><small>${n}</small><b>${pct(v)}</b></div>`).join("")}
      </div>
      <div class="cm">
        <div></div><div class="h">Predicted rejected</div><div class="h">Predicted approved</div>
        <div class="rh">Actually rejected</div>
        <div class="cell good" data-tip="Correctly rejected"><b>${cm[0][0]}</b>correct</div>
        <div class="cell" data-tip="Approved someone who should be rejected"><b>${cm[0][1]}</b>wrong</div>
        <div class="rh">Actually approved</div>
        <div class="cell" data-tip="Rejected a good customer"><b>${cm[1][0]}</b>wrong</div>
        <div class="cell good" data-tip="Correctly approved"><b>${cm[1][1]}</b>correct</div>
      </div>
    </div>`;
  }).join("");
  $$(".model-card").forEach(c => { c.title = "Click to use this model for predictions"; c.addEventListener("click", () => setModel(c.dataset.m)); });
  setModel(S.model);
  drawTestGrid(S.model); drawImportance(S.model);
}
function drawTestGrid(m) {
  const labels = { TP: "Correctly approved", TN: "Correctly rejected", FP: "<b>Mistake</b>: predicted approved, actually rejected", FN: "<b>Mistake</b>: predicted rejected, actually approved" };
  const md = S.data.models[m];
  $("#gridNote").innerHTML = `Each square is one test applicant. <b>${md.errors}</b> red squares = ${md.errors} mistakes out of ${S.data.test_rows}, which gives <b>${pct(md.accuracy)}</b> accuracy.`;
  $("#testGrid").innerHTML = S.data.models[m].test_grid.map((c, i) => `<i class="${c[0] === "F" ? "err" : c === "TN" ? "n" : ""}" data-tip="Test applicant ${i + 1}<br>${labels[c]}"></i>`).join("");
}
function drawImportance(m) {
  const imp = S.data.models[m].importance, max = imp[0].value;
  $("#impBars").innerHTML = imp.map((r, k) => `<div class="hb"><span>${r.feature}</span><div class="track"><div class="fill" data-w="${r.value / max * 100}" style="opacity:${k === 0 ? 1 : .55}"></div></div><b>${pct(r.value)}</b></div>`).join("");
  setTimeout(() => $$("#impBars .fill").forEach(f => f.style.width = f.dataset.w + "%"), 40);
}

/* ==========================================================================
   PREDICT
   ========================================================================== */
const DEFAULTS = { dependents: 2, education: "Graduate", self_employed: "No", income: 5000000, loan_amount: 15000000, loan_term: 10, cibil: 700, residential: 5000000, commercial: 3000000, luxury: 10000000, bank: 4000000 };
const PRESETS = {
  dream: { dependents: 0, education: "Graduate", self_employed: "No", income: 9000000, loan_amount: 15000000, loan_term: 6, cibil: 820, residential: 15000000, commercial: 8000000, luxury: 20000000, bank: 7000000 },
  risky: { dependents: 5, education: "Not Graduate", self_employed: "Yes", income: 2500000, loan_amount: 9000000, loan_term: 20, cibil: 420, residential: 1000000, commercial: 500000, luxury: 2000000, bank: 500000 },
};
const F = { ...DEFAULTS };
const SLIDERS = {
  dependents: { label: "Dependents", min: 0, max: 5, step: 1, fmt: v => v },
  cibil: { label: "CIBIL score", min: 300, max: 900, step: 1, fmt: v => v },
  income: { label: "Annual income", min: 200000, max: 10000000, step: 100000, fmt: money },
  loan_amount: { label: "Loan amount", min: 300000, max: 40000000, step: 100000, fmt: money },
  loan_term: { label: "Loan term", min: 2, max: 20, step: 2, fmt: v => `${v} years` },
  residential: { label: "Residential", min: 0, max: 30000000, step: 100000, fmt: money },
  commercial: { label: "Commercial", min: 0, max: 20000000, step: 100000, fmt: money },
  luxury: { label: "Luxury", min: 0, max: 40000000, step: 100000, fmt: money },
  bank: { label: "Bank", min: 0, max: 15000000, step: 100000, fmt: money },
};
const band = c => c < 550 ? "Poor" : c < 650 ? "Fair" : c < 750 ? "Good" : c < 800 ? "Very good" : "Excellent";

function buildForm() {
  const slider = k => `<div class="field"><div class="field-top"><span>${SLIDERS[k].label}${k === "cibil" ? `<span class="band" id="cibilBand"></span>` : ""}</span><b id="v_${k}"></b></div><input type="range" id="f_${k}" min="${SLIDERS[k].min}" max="${SLIDERS[k].max}" step="${SLIDERS[k].step}"></div>`;
  const seg = (k, opts) => `<div class="seg" data-k="${k}">${opts.map(([v, t]) => `<button type="button" data-v="${v}">${t}</button>`).join("")}</div>`;
  $("#form").innerHTML = `
    <div class="group-label">Applicant</div>
    ${slider("dependents")}
    <div class="toggle-row" style="margin-bottom:13px">${seg("education", [["Graduate", "Graduate"], ["Not Graduate", "Not graduate"]])}${seg("self_employed", [["No", "Salaried"], ["Yes", "Self-employed"]])}</div>
    ${slider("cibil")}
    <div class="group-label">Loan</div>
    ${slider("income")}${slider("loan_amount")}${slider("loan_term")}
    <div class="group-label">Assets</div>
    <div class="two">${slider("residential")}${slider("commercial")}${slider("luxury")}${slider("bank")}</div>`;
  Object.keys(SLIDERS).forEach(k => $(`#f_${k}`).addEventListener("input", e => { F[k] = +e.target.value; S.real = null; syncForm(); onChange(); }));
  $$("#form .seg").forEach(sg => $$("button", sg).forEach(b => b.addEventListener("click", () => { F[sg.dataset.k] = b.dataset.v; S.real = null; syncForm(); onChange(); })));
  syncForm();
}
function syncForm() {
  Object.entries(SLIDERS).forEach(([k, s]) => {
    const el = $(`#f_${k}`);
    if (+el.value !== F[k]) el.value = F[k];
    el.style.setProperty("--p", `${clamp((F[k] - s.min) / (s.max - s.min), 0, 1) * 100}%`);
    $(`#v_${k}`).textContent = s.fmt(F[k]);
  });
  $$("#form .seg").forEach(sg => $$("button", sg).forEach(b => b.classList.toggle("on", F[sg.dataset.k] === b.dataset.v)));
  $("#cibilBand").textContent = band(F.cibil);
  renderVector();
}
const prevVec = {};
function renderVector() {
  const v = [["no_of_dependents", F.dependents], ["education", F.education === "Graduate" ? 1 : 0], ["self_employed", F.self_employed === "Yes" ? 1 : 0],
    ["income_annum", F.income], ["loan_amount", F.loan_amount], ["loan_term", F.loan_term], ["cibil_score", F.cibil],
    ["Movable_assets", F.luxury + F.bank, 1], ["Immovable_assets", F.residential + F.commercial, 1]];
  const box = $("#vec");
  if (!box.children.length) box.innerHTML = v.map(([k, , e]) => `<div class="${e ? "eng" : ""}" id="vec_${k}" ${e ? `data-tip="Engineered feature: ${k === "Movable_assets" ? "Luxury + Bank" : "Residential + Commercial"}"` : ""}><code>${k}</code><b></b></div>`).join("");
  v.forEach(([k, val]) => {
    const d = $(`#vec_${k}`);
    $("b", d).textContent = fmt(val);
    if (prevVec[k] !== undefined && prevVec[k] !== val) { d.classList.add("flash"); requestAnimationFrame(() => requestAnimationFrame(() => d.classList.remove("flash"))); }
    prevVec[k] = val;
  });
}

let liveTimer = null;
function onChange() { resetOutcome(); if (S.live) { clearTimeout(liveTimer); liveTimer = setTimeout(livePredict, 140); } }
async function predict(live) {
  const r = await fetch("/api/predict", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...F, live, model: S.model }) });
  return r.json();
}
function setGauge(p) {
  $("#needle").style.transform = `rotate(${-90 + p * 180}deg)`;
  $("#gaugeArc").style.strokeDashoffset = 100 - p * 100;
  $("#gaugeVal").textContent = `${Math.round(p * 100)}%`;
}
async function livePredict() {
  if (!S.data) return;
  const r = await predict(true);
  const p = r.rf.approve_prob;   // share of the 100 forest trees that vote "approve"
  setGauge(p);
  const ap = $("#applicantP");
  if (!S.busy && !ap.classList.contains("celebrate") && !ap.classList.contains("sad"))
    setMood(ap, p > .66 ? "happy" : p > .33 ? "neutral" : "worried");
}
function resetOutcome() {
  const ap = $("#applicantP"); if (!ap) return;
  ap.classList.remove("celebrate", "sad");
  $("#counterSvg").classList.remove("sad");
  $("#stamp").className = "stamp";
  $("#led").textContent = "NEXT CUSTOMER"; $("#led").setAttribute("fill", Y);
  $("#robotMouth").setAttribute("d", "M552 172 Q565 178 578 172");
}
function buildCounter() {
  $("#applicant").innerHTML = personSVG({ id: "applicantP" });
  $("#wallBars").innerHTML = S.data.cibil_bands.map((b, k) => { const h = 4 + b.rate * 54; return `<rect x="${14 + k * 22}" y="${86 - h}" width="16" height="${h}" fill="${Y}" opacity="${.35 + k * .15}"/>`; }).join("");
  buildForm();
  $("#liveToggle").addEventListener("change", e => { S.live = e.target.checked; if (S.live) livePredict(); });
  $$(".preset").forEach(b => b.addEventListener("click", () => loadPreset(b.dataset.preset)));
  $("#submitBtn").addEventListener("click", submit);
}
async function loadPreset(name) {
  if (S.busy) return;
  if (name === "real") { const r = await (await fetch("/api/random_applicant")).json(); Object.assign(F, r.form); S.real = r; }
  else { Object.assign(F, PRESETS[name]); S.real = null; }
  syncForm(); resetOutcome(); $("#results").classList.remove("show");
  if (S.live) livePredict();
}
async function animateDoc() {
  const doc = $("#doc"); doc.setAttribute("opacity", "1");
  await doc.animate([
    { transform: "translate(268px,365px) rotate(-10deg) scale(.6)" },
    { transform: "translate(420px,205px) rotate(160deg) scale(1)", offset: .55 },
    { transform: "translate(565px,262px) rotate(360deg) scale(.7)" },
  ], { duration: 950, easing: "cubic-bezier(.45,.05,.4,1)", fill: "forwards" }).finished;
  await doc.animate([{ transform: "translate(565px,262px) rotate(360deg) scale(.7)", opacity: 1 }, { transform: "translate(565px,282px) rotate(360deg) scale(.5)", opacity: 0 }], { duration: 280, fill: "forwards" }).finished;
  doc.setAttribute("opacity", "0");
}
async function submit() {
  if (S.busy) return;
  S.busy = true;
  const btn = $("#submitBtn"), led = $("#led"), proc = $("#processing"), stage = $("#stage"), ap = $("#applicantP");
  btn.disabled = true; btn.textContent = "Processing…";
  resetOutcome(); $("#results").classList.remove("show");
  stage.scrollIntoView({ behavior: "smooth", block: "center" });
  setMood(ap, "neutral");
  const req = predict(false);
  await animateDoc();
  $("#counterSvg").classList.add("busy");
  led.textContent = "PROCESSING";
  const r = await req;
  const steps = [
    ["Read application", `CIBIL ${F.cibil} · loan ${money(F.loan_amount)}`],
    ["Feature engineering", `Movable ${r.engineered.movable} · Immovable ${r.engineered.immovable}`],
    ["Decision Tree", `${r.path.length - 1} questions → ${r.dt.approved ? "approve" : "reject"}`],
    ["Random Forest", `${r.votes.approve} of ${r.votes.total} trees say approve`],
  ];
  $("#procSteps").innerHTML = steps.map(([t]) => `<div class="proc-step"><i></i><div>${t}<small></small></div></div>`).join("");
  proc.classList.add("show");
  const ps = $$(".proc-step");
  for (let i = 0; i < ps.length; i++) {
    ps[i].classList.add("run"); await sleep(600);
    ps[i].classList.replace("run", "done"); $("small", ps[i]).textContent = steps[i][1];
  }
  await sleep(500);
  proc.classList.remove("show"); $("#counterSvg").classList.remove("busy");

  const m = r[S.model], ok = m.approved, stamp = $("#stamp");
  stamp.textContent = ok ? "APPROVED" : "REJECTED";
  stamp.className = `stamp ${ok ? "ok" : "no"} show`;
  led.textContent = ok ? "APPROVED" : "REJECTED"; led.setAttribute("fill", ok ? Y : RED);
  $("#robotMouth").setAttribute("d", ok ? "M548 170 Q565 182 582 170" : "M550 176 Q565 168 580 176");
  setGauge(r.rf.approve_prob);
  if (ok) { ap.classList.add("celebrate"); setMood(ap, "grin"); }
  else { ap.classList.add("sad"); $("#counterSvg").classList.add("sad"); setMood(ap, "worried"); }
  renderResults(r);
  await sleep(1200);
  btn.disabled = false; btn.textContent = "Submit application"; S.busy = false;
  $("#results").scrollIntoView({ behavior: "smooth", block: "start" });
}
function renderResults(r) {
  const m = r[S.model], ok = m.approved, agree = r.dt.approved === r.rf.approved;
  const treeIcon = c => `<svg viewBox="0 0 20 26"><rect x="8.5" y="18" width="3" height="8" fill="#555"/><path d="M10 1 2 12h4l-4 7h16l-4-7h4z" fill="${c}"/></svg>`;
  const truth = S.real ? (() => {
    const right = (S.real.actual === "Approved") === ok;
    return `<div class="truth ${right ? "" : "no"}">Real outcome for applicant #${S.real.loan_id}: <b>${S.real.actual}</b>. The model was <b>${right ? "correct" : "wrong"}</b>.</div>`;
  })() : "";
  const res = $("#results");
  res.innerHTML = `
    <div class="card span-12"><div class="verdict ${ok ? "ok" : "no"}">
      <div><h2>Loan ${ok ? "approved" : "rejected"}</h2><p>${modelName(S.model)} · ${pct(m.confidence, 0)} confidence</p></div>
      <div class="tags"><span class="tag ${r.dt.approved ? "y" : "no"}">Decision Tree: ${r.dt.approved ? "approve" : "reject"}</span>
        <span class="tag ${r.rf.approved ? "y" : "no"}">Random Forest: ${r.rf.approved ? "approve" : "reject"}</span>
        <span class="tag">${agree ? "Models agree" : "Models disagree"}</span></div>
    </div>${truth}</div>

    <div class="card span-6"><div class="card-title"><h3>Decision Tree path</h3><span class="tag">${r.path.length - 1} questions</span></div>
      <div class="card-sub">The questions the tree asked for this applicant, from top to bottom.</div>
      <div class="path" id="pathBox">${r.path.map((s, i) => s.leaf
        ? `<div class="path-node leaf ${s.approved ? "ok" : "no"}"><div class="n">${s.approved ? "✓" : "✕"}</div><div><b>Result: ${s.approved ? "Approve" : "Reject"}</b><small>${fmt(s.samples)} training applicants ended here</small></div><span></span></div>`
        : `<div class="path-node"><div class="n">Q${i + 1}</div><div><b>${s.question}</b><small>Applicant: ${s.value}</small></div><span class="ans">${s.answer}</span></div>`).join("")}</div></div>

    <div class="card span-6"><div class="card-title"><h3>Random Forest vote</h3></div>
      <div class="card-sub">Each of the ${r.votes.total} trees votes; the majority decides.</div>
      <div class="vote-row"><b class="y" id="vA">0</b><span>approve</span><b id="vR">0</b><span>reject</span></div>
      <div class="votes" id="votes">${Array.from({ length: r.votes.total }, (_, i) => treeIcon(i < r.votes.approve ? Y : "#4a4a4a")).join("")}</div>
      <h3 style="margin-top:22px">What would change the result?</h3>
      <div class="card-sub" style="margin-bottom:10px">Re-checked with one input changed at a time.</div>
      <div class="tips">${r.what_if.map(t => `<div>${t}</div>`).join("")}</div></div>`;
  res.classList.add("show");
  $$("#pathBox .path-node").forEach((n, i) => setTimeout(() => n.classList.add("v"), 300 + i * 200));
  const vs = $$("#votes svg");
  vs.forEach((v, i) => setTimeout(() => {
    v.classList.add("v");
    const a = Math.min(i + 1, r.votes.approve);
    $("#vA").textContent = a; $("#vR").textContent = i + 1 - a;
  }, 400 + i * 18));
}

/* ==========================================================================
   BOOT
   ========================================================================== */
(async function boot() {
  const t0 = performance.now();
  try { S.data = await (await fetch("/api/overview")).json(); }
  catch (e) { $("#bootText").innerHTML = "Server not running · start it with python app.py"; return; }
  $("#lbRows").textContent = fmt(S.data.rows);
  buildLobby(); buildPipeline(); buildCounter(); drawModels();
  $("#runPipe").addEventListener("click", runPipeline);
  setModel("dt");
  await sleep(Math.max(0, 2000 - (performance.now() - t0)));
  $("#boot").classList.add("open");
  moveThumb(); countUp(); observeReveals();
  setTimeout(() => $("#dock").classList.add("show"), 350);
})();
