function loadTrack(key) {
  if (key === "random") {
    const rng = mulberry32(randomSeed);
    track = generateTrack(rng, {hills: [2 + Math.floor(rng() * 6), 9], crest: [0.35, 1.05], valley: [0, 0.3], gap: [0.35, 0.7]},
                          "Circuit aléatoire n° " + randomSeed);
  } else {
    track = cache[key] || (cache[key] = new Track(PRESETS[key].points, PRESETS[key].name));
  }
  trackKey = key;
  $("trackInfo").textContent = `${track.name}${key === "random" ? " · " + track.crestX.length + " bosses" : ""} · longueur ${track.length.toFixed(1).replace(".", ",")}`;
  renderGrid();
  computeOdds();
  draw(null, 0);
}

function computeOdds() {
  if (!CARS.length) { odds = []; renderCars(); renderSlip(); return; }
  const nC = CARS.length, win = new Array(nC).fill(0), top3 = new Array(nC).fill(0), tsum = new Array(nC).fill(0), fin = new Array(nC).fill(0);
  for (let i = 0; i < N_SIM; i++) {
    const x0 = track.startX - 0.08 + 0.16 * i / (N_SIM - 1);
    const res = runRace(track, specs, {x0, friction, record: false, seed: 1000 + i, maxSteps: MAX_STEPS});
    const t = res.map(r => r.steps ?? Infinity), order = rankOf(t);
    const best = Math.min(...t), nt = t.filter(v => v === best).length;
    t.forEach((v, j) => { if (v === best && isFinite(v)) win[j] += 1 / nt; if (order[j] <= 3 && isFinite(v)) top3[j]++; if (isFinite(v)) { fin[j]++; tsum[j] += v; } });
  }
  const price = p => Math.min(30, Math.max(1.1, 0.92 / Math.max(p, 1e-9)));
  odds = CARS.map((c, j) => ({win: price(win[j] / N_SIM), podium: price(top3[j] / N_SIM), pWin: win[j] / N_SIM, fin: fin[j] / N_SIM, mean: fin[j] ? tsum[j] / fin[j] : null}));
  renderCars(); renderSlip();
}

function rankOf(t) {                    // rank 1 = fastest; ties share the rank; DNF ranked last
  return t.map(v => 1 + t.filter(w => w < v).length);
}

function renderCars() {
  $("cars").innerHTML = CARS.length ? CARS.map((c, j) => {
    const o = odds[j];
    return `<div class="car"><div class="badge${hs(c)}" style="background:${c.color}">${j + 1}</div>
      <div><input value="${esc(CARS[j].r.name)}" data-cid="${c.id}" aria-label="Nom du pilote ${j + 1}" maxlength="22">
        <div class="small">${esc(c.nick)}${c.imported || c.model?.importedLabel ? " · modèle importé" : ""} · arrive ${Math.round(o.fin * 100)} % du temps${o.mean ? " · " + secs(o.mean) + " en moyenne" : ""}</div>
        <details><summary>Fiche technique du modèle</summary>${esc(descOf(c))}</details></div>
      <div class="odds"><b class="num">×${o.win.toFixed(2).replace(".", ",")}</b><div class="num">podium ×${o.podium.toFixed(2).replace(".", ",")}</div></div></div>`;
  }).join("") : `<div class="small" style="padding:10px 0">Aucune voiture en course : remets des pilotes en course dans « Gérer les pilotes ».</div>`;
}

const oddsOf = b => { const j = carIdx(b.car); return odds && odds[j] ? odds[j][b.type === "win" ? "win" : "podium"] : 1; };
const fmtOdds = o => "×" + o.toFixed(2).replace(".", ",");
function msg(id, text, ok) { const m = $(id); m.textContent = text; m.className = "small " + (ok ? "okm" : "err"); }

function renderPlayers() {
  $("plist").innerHTML = S.players.length ? S.players.map(p => {
    const st = staked(p.id), was = prevBal[p.id], mv = was === undefined || was === p.bal ? "" : (p.bal > was ? " up" : " down");
    prevBal[p.id] = p.bal;
    return `<div class="prow${mv}"><input value="${esc(p.name)}" data-pid="${p.id}" maxlength="20" aria-label="Nom du joueur">
      <span class="bal num">${fmt(p.bal)} jetons${st ? ` <span>(${fmt(st)} misés)</span>` : ""}</span>
      <button type="button" data-pid="${p.id}" data-act="topup" title="Ajouter 500 jetons">+500</button>
      <button type="button" class="danger" data-pid="${p.id}" data-act="del">${confirmDel === p.id ? "Confirmer ?" : "Supprimer"}</button></div>`;
  }).join("") : `<div class="small" style="padding:8px 0">Aucun joueur : ajoute-en un ci-dessous.</div>`;
}

function renderBetForm() {
  const keepP = $("bPlayer").value, keepC = $("bCar").value;
  $("bPlayer").innerHTML = S.players.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join("");
  $("bCar").innerHTML = CARS.map((c, j) => `<option value="${c.id}">${j + 1}. ${esc(CARS[j].r.name)}${odds && odds[j] ? " (" + fmtOdds(odds[j].win) + ")" : ""}</option>`).join("");
  if (keepP && player(Number(keepP))) $("bPlayer").value = keepP;
  if (keepC && carIdx(keepC) >= 0) $("bCar").value = keepC;
  $("bSubmit").textContent = editingBet ? "Enregistrer le pari" : "Ajouter le pari";
  $("bCancel").hidden = !editingBet;
}

function renderSlip() {
  renderBetForm();
  $("slip").innerHTML = S.slip.length ? S.slip.map(b => {
    const p = player(b.pid), o = oddsOf(b), c = CARS[carIdx(b.car)] || {color: "#888", r: {name: "?"}};
    return `<div class="brow${editingBet === b.id ? " editing" : ""}${justBet === b.id ? " new" : ""}"><div><b>${esc(p ? p.name : "?")}</b> · ${b.type === "win" ? "gagnant" : "podium"} sur
      <span class="dot${hs(c)}" style="display:inline-block;background:${c.color}"></span> ${esc(c.r.name)}
      <div class="small num">mise ${fmt(b.amt)} · cote ${fmtOdds(o)} · gain possible ${fmt(b.amt * o)}</div></div>
      <div class="acts"><button type="button" data-bid="${b.id}" data-act="edit">Modifier</button><button type="button" class="danger" data-bid="${b.id}" data-act="delbet">Supprimer</button></div></div>`;
  }).join("") : `<div class="small" style="padding:8px 0">Aucun pari pour cette course.</div>`;
  justBet = null;
}

function renderTables(last) {
  $("raceNo").textContent = S.races + 1; $("bankTxt").textContent = fmt(S.bank);
  const champ = S.roster.map(r => ({r, pts: S.pts[r.id] || 0})).filter(x => x.r.on || x.pts).sort((a, b) => b.pts - a.pts);
  $("champ").innerHTML = `<thead><tr><th>#</th><th>Pilote</th><th>Modèle</th><th class="r">Points</th></tr></thead><tbody>` +
    champ.map((x, k) => `<tr><td>${k + 1}</td><td><span class="dot${x.r.house ? " hs" : ""}" style="display:inline-block;background:${colorOf(x.r)}"></span> ${esc(x.r.name)}${x.r.on ? "" : ' <span class="small">(hors course)</span>'}</td><td>${esc(x.r.house ? "La Maison" : (modelOf(x.r) || {}).nickname || "—")}</td><td class="r num">${x.pts}</td></tr>`).join("") + "</tbody>";
  const pl = S.players.map(p => p).sort((a, b) => b.bal - a.bal);
  $("players").innerHTML = `<thead><tr><th>#</th><th>Joueur</th><th class="r">Jetons</th><th class="r">Bilan</th></tr></thead><tbody>` +
    pl.map((p, k) => `<tr><td>${k + 1}</td><td>${esc(p.name)}</td><td class="r num">${fmt(p.bal)}</td><td class="r num ${p.bal >= 1000 ? "win" : "lose"}">${p.bal >= 1000 ? "+" : ""}${fmt(p.bal - 1000)}</td></tr>`).join("") + "</tbody>";
  $("hist").innerHTML = S.hist.length ? S.hist.slice().reverse().map(h => `<div>Course ${h.n} · ${esc(h.track)} · ${esc(h.cond)} — gagnant : <b>${esc(h.winner)}</b> (${h.time})</div>`).join("") : `<span class="small">Pas encore de course.</span>`;
  $("betHist").innerHTML = S.betHist.length ? S.betHist.slice().reverse().map(h => `<div>Course ${h.n} · ${esc(h.player)} · ${h.type === "win" ? "gagnant" : "podium"} sur ${esc(h.car)} · mise ${fmt(h.amt)} → ${h.pay ? `<b class="win">+${fmt(h.pay)}</b>` : `<b class="lose">perdu</b>`}</div>`).join("") : `<span class="small">Aucun pari réglé.</span>`;
}
