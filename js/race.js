/* ---------------- race ---------------- */
function startRace() {
  if (running) return;
  if (CARS.length < 2) { $("banner").textContent = "Il faut au moins 2 voitures en course : remets des pilotes en course."; return; }
  for (const p of S.players) if (staked(p.id) > p.bal) { $("banner").textContent = `${p.name} a misé plus que son solde : modifie ses paris.`; return; }
  const bets = S.slip.filter(b => player(b.pid) && carIdx(b.car) >= 0).map(b => ({...b, j: carIdx(b.car), odds: oddsOf(b)}));
  bets.forEach(b => { player(b.pid).bal -= b.amt; S.bank += b.amt; });
  S.slip = []; editingBet = null; confirmDel = null; save(); renderSlip(); renderPlayers();
  const x0 = track.startX - 0.08 + 0.16 * Math.random(), seed = 1 + Math.floor(Math.random() * 1e6);
  const trajs = runRace(track, specs, {x0, friction, seed, maxSteps: MAX_STEPS});
  const T = Math.max(...trajs.map(r => r.steps ?? Math.min(r.xs.length - 1, 900)));
  running = true; setBusy(true);
  let t = 0, last = 0;
  const speed = () => Number($("speedSel").value);
  const frame = now => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    t = Math.min(T, t + dt * FPS * speed());
    const ti = Math.floor(t); draw(trajs, ti); renderLive(trajs, ti); $("clock").textContent = secs(ti);
    if (ti < T) requestAnimationFrame(frame); else finish(trajs, bets);
  };
  const go = () => { $("banner").textContent = "Les voitures sont parties !"; pop($("banner")); last = performance.now(); requestAnimationFrame(frame); };
  if (skinCirque() && !REDUCED && $("count")) countdown(go); else go();
}
function pop(el) { el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop"); }
function countdown(go) {                    // 3, 2, 1, Partez ! (circus file only)
  const el = $("count"), steps = ["3", "2", "1"];
  $("banner").textContent = "Attention au départ…"; el.classList.add("on");
  let i = 0;
  const tick = () => {
    if (i < steps.length) { el.innerHTML = `<span>${steps[i++]}</span>`; setTimeout(tick, 520); return; }
    el.innerHTML = "<span>Partez !</span>"; go();
    setTimeout(() => { el.classList.remove("on"); el.innerHTML = ""; }, 700);
  };
  tick();
}
function confetti() {                       // winner celebration (circus file only)
  const box = $("confetti"); if (!box) return;
  const fy = box.clientHeight + 40, cols = ["#c8102e", "#f2b630", "#ffffff", "#2fa8ff", "#ff7aa8", "#4cd964"];
  box.innerHTML = Array.from({length: 80}, (_, i) => `<i style="left:${(i * 37 + 3) % 100}%;background:${cols[i % cols.length]};--d:${1.5 + (i % 7) * 0.22}s;--w:${(i % 12) * 0.05}s;--dx:${((i * 53) % 140) - 70}px;--fy:${fy}px;--rot:${(i * 97) % 900}deg"></i>`).join("");
  setTimeout(() => { box.innerHTML = ""; }, 3600);
}
function setBusy(b) { ["go", "circuitSel", "condSel", "newRandom", "reset", "impFile", "offDefaults", "restoreRoster", "bSubmit"].forEach(id => $(id).disabled = b);
  document.querySelectorAll("#plist button, #slip button, #roster button").forEach(el => el.disabled = b); }

function finish(trajs, bets) {
  running = false; setBusy(false);
  const t = trajs.map(r => r.steps ?? Infinity), rank = rankOf(t), best = Math.min(...t);
  const winners = t.map((v, j) => v === best && isFinite(v) ? j : -1).filter(j => j >= 0);
  CARS.forEach((c, j) => { if (isFinite(t[j]) && rank[j] <= POINTS.length) S.pts[c.id] = (S.pts[c.id] || 0) + POINTS[rank[j] - 1]; });
  const lines = bets.map(b => {
    const p = player(b.pid) || {name: "?", bal: 0};
    let pay = 0;
    if (b.type === "win" && winners.includes(b.j)) pay = b.amt * b.odds / winners.length;
    if (b.type === "podium" && isFinite(t[b.j]) && rank[b.j] <= 3) pay = b.amt * b.odds;
    pay = Math.round(pay); p.bal += pay; S.bank -= pay;
    S.betHist.push({n: S.races + 1, player: p.name, car: CARS[b.j].r.name, type: b.type, amt: b.amt, pay});
    return `<div>${esc(p.name)} · ${b.type === "win" ? "gagnant" : "podium"} sur ${esc(CARS[b.j].r.name)} · mise ${fmt(b.amt)} → ${pay ? `<b class="win">+${fmt(pay)}</b>` : `<b class="lose">perdu</b>`}</div>`;
  });
  S.races++;
  const wname = winners.map(j => CARS[j].r.name).join(" et ") || "personne";
  S.hist.push({n: S.races, track: track.name, cond: $("condSel").selectedOptions[0].textContent.split(" (")[0], winner: wname, time: winners.length ? secs(best) : "—"});
  S.hist = S.hist.slice(-40); S.betHist = S.betHist.slice(-60);
  save();
  const order = CARS.map((c, j) => j).sort((a, b) => t[a] - t[b]);
  const pod = order.slice(0, 3);
  $("podium").innerHTML = `<div class="podium">${[pod[1], pod[0], pod[2]].map((j, k) => j === undefined ? "<div></div>" :
    `<div class="step${hs(CARS[j])}" style="min-height:${[112, 140, 96][k]}px;border-top:4px solid ${CARS[j].color}"><div class="p">${[2, 1, 3][k]}</div><div class="n">${esc(CARS[j].r.name)}</div><div class="small num">${isFinite(t[j]) ? secs(t[j]) : "abandon"}</div></div>`).join("")}</div>`;
  $("resTable").innerHTML = `<thead><tr><th>Place</th><th>Pilote</th><th>Modèle</th><th class="r">Étapes</th><th class="r">Temps</th><th class="r">Écart</th></tr></thead><tbody>` +
    order.map(j => `<tr><td>${isFinite(t[j]) ? rank[j] : "—"}</td><td><span class="dot${hs(CARS[j])}" style="display:inline-block;background:${CARS[j].color}"></span> ${esc(CARS[j].r.name)}</td><td>${esc(CARS[j].nick)}</td><td class="r num">${isFinite(t[j]) ? t[j] : "abandon"}</td><td class="r num">${isFinite(t[j]) ? secs(t[j]) : "—"}</td><td class="r num">${isFinite(t[j]) && t[j] > best ? "+" + secs(t[j] - best) : ""}</td></tr>`).join("") + "</tbody>";
  $("payouts").innerHTML = lines.length ? `<h3>Paris</h3>${lines.join("")}` : `<span class="small">Aucun pari sur cette course.</span>`;
  $("banner").textContent = `Victoire de ${wname}${winners.length ? " en " + secs(best) : ""} !`;
  if (skinCirque()) { pop($("banner")); if (!REDUCED && winners.length) confetti(); }
  renderPlayers(); renderTables(); computeOdds();
}
