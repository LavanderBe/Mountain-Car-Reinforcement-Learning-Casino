/* ---------------- events ---------------- */
$("circuitSel").innerHTML = Object.entries(PRESETS).map(([k, p]) => `<option value="${k}">${esc(p.name)}</option>`).join("") + `<option value="random">Circuit aléatoire</option>`;
$("circuitSel").addEventListener("change", e => loadTrack(e.target.value));
$("condSel").addEventListener("change", e => { friction = Number(e.target.value); computeOdds(); });
$("newRandom").addEventListener("click", () => { randomSeed = 1 + Math.floor(Math.random() * 99999); $("circuitSel").value = "random"; loadTrack("random"); });
$("go").addEventListener("click", startRace);
$("cars").addEventListener("change", e => { const r = S.roster.find(x => x.id === e.target.dataset.cid); if (!r) return;
  r.name = e.target.value.trim().slice(0, 22) || r.name; e.target.value = r.name; save(); renderSlip(); renderTables(); renderRoster(); if (!running) renderGrid(); });
$("addForm").addEventListener("submit", e => { e.preventDefault(); const n = $("newName").value.trim(); if (!n || running) return;
  S.players.push({id: S.nextId++, name: n, bal: 1000}); $("newName").value = ""; save(); renderPlayers(); renderSlip(); renderTables(); });
$("plist").addEventListener("change", e => { const p = player(Number(e.target.dataset.pid)); if (!p) return;
  p.name = e.target.value.trim().slice(0, 20) || p.name; e.target.value = p.name; save(); renderSlip(); renderTables(); });
$("plist").addEventListener("click", e => { const btn = e.target.closest("button"); if (!btn || running) return;
  const p = player(Number(btn.dataset.pid)); if (!p) return;
  if (btn.dataset.act === "topup") { p.bal += 500; save(); }
  if (btn.dataset.act === "del") {
    if (confirmDel !== p.id) { confirmDel = p.id; renderPlayers(); setTimeout(() => { if (confirmDel === p.id) { confirmDel = null; renderPlayers(); } }, 4000); return; }
    S.players = S.players.filter(q => q.id !== p.id); S.slip = S.slip.filter(b => b.pid !== p.id);
    if (editingBet && !S.slip.some(b => b.id === editingBet)) editingBet = null; confirmDel = null; save();
  }
  renderPlayers(); renderSlip(); renderTables(); });
$("betForm").addEventListener("submit", e => { e.preventDefault(); if (running) return;
  const pid = Number($("bPlayer").value), car = $("bCar").value, type = $("bType").value, amt = Math.floor(Number($("bAmt").value));
  const p = player(pid);
  if (!p) return msg("bMsg", "Ajoute d'abord un joueur.");
  if (carIdx(car) < 0) return msg("bMsg", "Choisis une voiture en course.");
  if (!(amt >= 10)) return msg("bMsg", "La mise minimum est de 10 jetons.");
  const avail = p.bal - staked(pid, editingBet);
  if (amt > avail) return msg("bMsg", `${p.name} n'a que ${fmt(avail)} jetons disponibles.`);
  const wasEditing = editingBet;
  if (editingBet) Object.assign(S.slip.find(b => b.id === editingBet), {pid, car, type, amt});
  else { justBet = S.nextId; S.slip.push({id: S.nextId++, pid, car, type, amt}); }
  editingBet = null; save(); renderSlip(); renderPlayers();
  msg("bMsg", wasEditing ? "Pari modifié." : `Pari ajouté pour ${p.name}.`, true); });
$("bCancel").addEventListener("click", () => { editingBet = null; renderSlip(); msg("bMsg", "Modification annulée.", true); });
$("slip").addEventListener("click", e => { const btn = e.target.closest("button"); if (!btn || running) return;
  const b = S.slip.find(x => x.id === Number(btn.dataset.bid)); if (!b) return;
  if (btn.dataset.act === "edit") { editingBet = b.id; renderSlip(); $("bPlayer").value = b.pid; $("bCar").value = b.car; $("bType").value = b.type; $("bAmt").value = b.amt;
    msg("bMsg", "Modifie le pari puis clique sur « Enregistrer le pari ».", true); $("bAmt").focus(); }
  if (btn.dataset.act === "delbet") { S.slip = S.slip.filter(x => x.id !== b.id); if (editingBet === b.id) editingBet = null; save(); renderSlip(); renderPlayers(); msg("bMsg", "Pari supprimé.", true); }
});
$("reset").addEventListener("click", () => { const keepRoster = S.roster; S = fresh(); S.roster = keepRoster; editingBet = null; confirmDel = null; save(); renderPlayers(); renderSlip(); renderTables(); $("podium").textContent = "Nouvelle partie : tout le monde repart avec 1 000 jetons."; $("resTable").innerHTML = ""; $("payouts").innerHTML = ""; });
