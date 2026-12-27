/* ---------------- drawing ---------------- */
const cv = $("cv"), ctx = cv.getContext("2d");
let view = null;
function layout() {
  const r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const W = r.width, H = r.height, padL = 18, padR = 30, top = Math.min(110, H * 0.3), bot = 14;
  const sx = (W - padL - padR) / (track.xMax - track.xMin), span = Math.max(...track.H) + 0.4;
  view = {W, H, X: x => padL + (x - track.xMin) * sx, Y: h => H - bot - (h + 0.05) / span * (H - top - bot), sx, sy: (H - top - bot) / span};
}
const skinCirque = () => document.documentElement.dataset.skin === "cirque";
const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
let lastDraw = [null, 0];
function drawTent(W, H, now) {
  ctx.fillStyle = "#fff6e8"; ctx.fillRect(0, 0, W, H);
  const w = 34, n = Math.ceil(W / w) + 1, cx = W / 2;                       // tent stripes rising to the mast
  ctx.fillStyle = "rgba(200,16,46,.13)";
  for (let i = 0; i < n; i += 2) {
    ctx.beginPath(); ctx.moveTo(cx + (i * w - cx) * 0.3, 0); ctx.lineTo(cx + ((i + 1) * w - cx) * 0.3, 0);
    ctx.lineTo((i + 1) * w, H); ctx.lineTo(i * w, H); ctx.fill();
  }
  [0.22, 0.78].forEach(f => {                                              // two warm spotlights
    const g = ctx.createRadialGradient(W * f, H * 0.62, 0, W * f, H * 0.62, H * 0.6);
    g.addColorStop(0, "rgba(255,206,90,.28)"); g.addColorStop(1, "rgba(255,206,90,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  });
  ctx.strokeStyle = "rgba(138,10,23,.45)"; ctx.lineWidth = 1; ctx.beginPath();   // garland of bulbs
  const seg = Math.max(140, W / 5), y0 = 10, sag = 14;
  for (let x = 0; x <= W; x += 4) { const u = (x % seg) / seg, y = y0 + sag * Math.sin(Math.PI * u); x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
  ctx.stroke();
  for (let x = 8, k = 0; x <= W; x += 18, k++) {
    const u = (x % seg) / seg, y = y0 + sag * Math.sin(Math.PI * u) + 3;
    const on = REDUCED || (Math.floor(now / 300) + k) % 3 !== 0;
    ctx.fillStyle = on ? (k % 2 ? "#f2b630" : "#c8102e") : "rgba(42,10,15,.15)";
    ctx.beginPath(); ctx.arc(x, y, 2.8, 0, 7); ctx.fill();
  }
}
function star4(x, y, r, rot) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) { const a = rot + i * Math.PI / 4, rr = i % 2 ? r * 0.38 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath(); ctx.fill();
}
function draw(trajs, t) {
  if (!track) return;
  lastDraw = [trajs, t];
  layout(); const {W, H, X, Y} = view, cq = skinCirque(), now = performance.now();
  ctx.clearRect(0, 0, W, H);
  if (cq) drawTent(W, H, now);
  else {
    const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, "#04170f"); sky.addColorStop(1, "#0b3a28"); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "rgba(242,193,78,.75)";
    for (let i = 0; i < 40; i++) { const sx = (i * 97.3) % W, sy = (i * 53.7) % (H * 0.28); ctx.fillRect(sx, sy, 1.5, 1.5); }
  }
  ctx.beginPath(); ctx.moveTo(X(track.xMin), H);
  for (let px = 0; px <= W; px += 2) { const x = track.xMin + (px - 18) / view.sx; const xc = Math.min(track.xMax, Math.max(track.xMin, x)); ctx.lineTo(X(xc), Y(track.height(xc))); }
  ctx.lineTo(X(track.xMax), H); ctx.closePath();
  const g = ctx.createLinearGradient(0, H * 0.3, 0, H);
  g.addColorStop(0, cq ? "#d4213a" : "#1d7a54"); g.addColorStop(1, cq ? "#7a0a17" : "#0a3324"); ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = cq ? "#f2b630" : "#cfe8d8"; ctx.lineWidth = cq ? 3.5 : 2; ctx.beginPath();
  for (let px = 0; px <= W; px += 2) { const x = Math.min(track.xMax, Math.max(track.xMin, track.xMin + (px - 18) / view.sx)); px ? ctx.lineTo(X(x), Y(track.height(x))) : ctx.moveTo(X(x), Y(track.height(x))); }
  ctx.stroke();
  track.crestX.slice(0, -1).forEach((cx, i) => {
    const x = X(cx), y = Y(track.height(cx)) - 8;
    if (cq) {                                                                // circus pennant on each hill top
      ctx.strokeStyle = "#2a0a0f"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y + 6); ctx.lineTo(x, y - 18); ctx.stroke();
      ctx.fillStyle = ["#c8102e", "#f2b630", "#2fa8ff"][i % 3]; ctx.beginPath(); ctx.moveTo(x, y - 18); ctx.lineTo(x + 12, y - 14); ctx.lineTo(x, y - 10); ctx.fill();
    } else { ctx.fillStyle = "rgba(242,193,78,.8)"; ctx.beginPath(); ctx.moveTo(x - 4, y - 6); ctx.lineTo(x + 4, y - 6); ctx.lineTo(x, y); ctx.fill(); }
  });
  const fx = X(track.finishX), fy = Y(track.height(track.finishX));
  ctx.strokeStyle = cq ? "#2a0a0f" : "#f4f1e6"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy - 46); ctx.stroke();
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { ctx.fillStyle = (r + c) % 2 ? "#111" : "#f4f1e6"; ctx.fillRect(fx + c * 5, fy - 46 + r * 5, 5, 5); }
  const xs = trajs ? trajs.map(tr => tr.xs[Math.min(t, tr.xs.length - 1)]) : CARS.map(() => track.startX);
  const order = xs.map((x, j) => j).sort((a, b) => xs[a] - xs[b]);
  order.forEach(j => drawCar(xs[j], CARS[j].color, j, trajs, t, now));
}
function drawCar(x, color, j, trajs, t, now) {
  const {X, Y, sx, sy} = view, h = track.height(x), cq = skinCirque();
  const star = cq && CARS[j] && CARS[j].house, hue = REDUCED ? 0 : (now / 3) % 360;
  if (star && trajs && !REDUCED) {                                          // rainbow sparkle trail
    for (let k = 1; k <= 6; k++) {
      const px = trajs[j].xs[Math.max(0, Math.min(t, trajs[j].xs.length - 1) - 3 * k)];
      ctx.globalAlpha = 0.85 - k * 0.12; ctx.fillStyle = `hsl(${(hue + k * 50) % 360} 100% 65%)`;
      star4(X(px), Y(track.height(px)) - 14 - (k % 2) * 6, 5 - k * 0.5, now / 200 + k);
    }
    ctx.globalAlpha = 1;
  }
  const ang = Math.atan(-SLOPE_UNIT * track.slope(x) * sy / sx);
  ctx.save(); ctx.translate(X(x), Y(h)); ctx.rotate(ang); ctx.translate(0, -3 - j * 0.6);
  let fill = color;
  if (star) {
    if (REDUCED) { fill = ctx.createLinearGradient(-13, 0, 13, 0); ["#ff2d55", "#ff9f1c", "#ffe14d", "#4cd964", "#2fa8ff", "#8e5cff"].forEach((c, i) => fill.addColorStop(i / 5, c)); }
    else { fill = `hsl(${hue} 100% 60%)`; ctx.globalAlpha = 0.72 + 0.28 * Math.sin(now / 80); ctx.shadowColor = `hsl(${(hue + 40) % 360} 100% 70%)`; ctx.shadowBlur = 16; }
  }
  ctx.fillStyle = fill; ctx.strokeStyle = cq ? "#2a0a0f" : "#0b1a13"; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(-13, -14, 26, 10, 3); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.roundRect(-6, -20, 13, 7, 3); ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0; ctx.globalAlpha = 1;
  ctx.fillStyle = cq ? "#16090b" : "#0b1a13"; [-7, 7].forEach(w => { ctx.beginPath(); ctx.arc(w, -3, 4, 0, 7); ctx.fill(); if (cq) { ctx.strokeStyle = "#f2b630"; ctx.lineWidth = 1.2; ctx.stroke(); } });
  ctx.rotate(-ang);
  if (star) {                                                                // twinkling stars around the house car
    for (let k = 0; k < 4; k++) {
      const a = (REDUCED ? 0 : now / 400) + k * Math.PI / 2;
      ctx.fillStyle = `hsl(${(hue + k * 90) % 360} 100% 70%)`; star4(Math.cos(a) * 22, -10 + Math.sin(a) * 15, 4.5, a);
    }
  }
  ctx.font = "700 11px Barlow"; ctx.textAlign = "center";
  if (cq) { ctx.lineWidth = 3; ctx.strokeStyle = "#fff"; ctx.strokeText(j + 1, 0, -24); ctx.fillStyle = "#2a0a0f"; }
  else ctx.fillStyle = "#0b1a13";
  ctx.fillText(j + 1, 0, -24);
  ctx.restore();
}
function renderGrid() {
  $("live").innerHTML = `<div class="small" style="color:var(--gold)">Grille de départ</div>` + CARS.map((c, j) => `<div><span>${j + 1}.</span><span class="dot${hs(c)}" style="background:${c.color}"></span><span>${esc(CARS[j].r.name)}</span></div>`).join("");
}
function renderLive(trajs, t) {
  const rows = CARS.map((c, j) => {
    const tr = trajs[j], done = tr.steps !== null && t >= tr.steps, x = tr.xs[Math.min(t, tr.xs.length - 1)];
    return {j, done, steps: tr.steps, prog: done ? 1e6 - tr.steps : x};
  }).sort((a, b) => b.prog - a.prog);
  $("live").innerHTML = rows.map((r, k) => `<div><span>${k + 1}.</span><span class="dot${hs(CARS[r.j])}" style="background:${CARS[r.j].color}"></span><span>${esc(CARS[r.j].r.name)}</span><span style="margin-left:auto" class="num">${r.done ? secs(r.steps) : ""}</span></div>`).join("");
}
