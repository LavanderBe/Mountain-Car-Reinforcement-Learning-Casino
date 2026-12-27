/* ---------------- pilots ---------------- */
let confirmCar = null, replaceTarget = null, confirmRestore = false;
const norm = t => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const newCarId = () => { let k = 1; while (S.roster.some(r => r.id === "c" + k)) k++; return "c" + k; };
function pickColor(want, selfId) {
  const used = S.roster.filter(r => r.id !== selfId && !r.house).map(r => colorOf(r).toLowerCase());
  if (want && !used.includes(want.toLowerCase())) return want;
  return PALETTE.find(c => !used.includes(c)) || want || "#9fb3c8";
}
function impMsg(lines, ok) { const m = $("impMsg"); m.innerHTML = [].concat(lines).map(esc).join("<br>"); m.className = "small " + (ok ? "okm" : "err"); }
function validModel(m) {
  if (!m || typeof m !== "object") return "ce n'est pas un modèle";
  if (!["local", "position"].includes(m.features)) return "type d'informations inconnu";
  const g = m.grid; if (!g || !Array.isArray(g.bins) || !Array.isArray(g.low) || !Array.isArray(g.high)) return "grille manquante";
  const dims = m.features === "local" ? 4 : 2;
  if (g.bins.length !== dims || g.low.length !== dims || g.high.length !== dims) return "grille de mauvaise dimension";
  if (!g.bins.every(b => Number.isInteger(b) && b > 0 && b <= 400)) return "nombre de cases invalide";
  const cells = g.bins.reduce((a, b) => a * b, 1);
  if (cells > 1000000) return "grille trop grande (plus d'un million de cases)";
  if (typeof m.actions !== "string" || m.actions.length !== cells || !/^[0-3]+$/.test(m.actions)) return "table d'actions invalide";
  return "";
}
function renderRoster() {
  const n = S.roster.filter(r => !r.house).length;
  $("rosterCount").textContent = `${CARS.length} voiture${CARS.length > 1 ? "s" : ""} en course · ${n}/${MAX_PILOTS} pilotes enregistrés`;
  $("roster").innerHTML = S.roster.map(r => {
    const st = r.house ? "Règle physique écrite à la main (pas d'apprentissage)"
      : r.model ? `Modèle importé (${methodOf(r.model)}) · ${r.file || "fichier"}${r.at ? " · " + r.at : ""}` : "Modèle de départ (Q-Learning, exemple entraîné au début du projet)";
    return `<div class="rrow${r.on ? "" : " off"}"><span class="dot${r.house ? " hs" : ""}" style="background:${colorOf(r)}"></span>
      <div class="rinfo"><b>${esc(r.name)}</b><div class="small">${esc(st)}${r.on ? "" : " · <b>ne court pas</b>"}</div></div>
      <div class="acts">${r.house ? "" : `<button type="button" data-cid="${r.id}" data-act="replace">Remplacer le modèle</button>`}
        ${!r.house && r.model && r.def !== undefined ? `<button type="button" data-cid="${r.id}" data-act="restore">Modèle de départ</button>` : ""}
        <button type="button" data-cid="${r.id}" data-act="toggle">${r.on ? "Retirer de la course" : "Remettre en course"}</button>
        ${r.house ? "" : `<button type="button" class="danger" data-cid="${r.id}" data-act="delcar">${confirmCar === r.id ? "Confirmer ?" : "Supprimer"}</button>`}</div></div>`;
  }).join("");
  $("restoreRoster").textContent = confirmRestore ? "Confirmer : tout remettre ?" : "Remettre les pilotes de départ";
  if (running) setBusy(true);
}
function rosterChanged(lines, ok = true) {
  rebuildCars();
  const before = S.slip.length;
  S.slip = S.slip.filter(b => carIdx(b.car) >= 0);
  if (editingBet && !S.slip.some(b => b.id === editingBet)) editingBet = null;
  const lost = before - S.slip.length, out = [].concat(lines || []);
  if (lost) out.push(lost > 1 ? `${lost} paris sur une voiture retirée ont été annulés (aucun jeton n'avait encore été retiré).` : "1 pari sur une voiture retirée a été annulé (aucun jeton n'avait encore été retiré).");
  if (!save()) { out.push("Attention : le navigateur n'a pas pu enregistrer ce changement ; il sera perdu si tu recharges la page."); ok = false; }
  computeOdds(); renderRoster(); renderTables(); renderPlayers();
  if (!running) { renderGrid(); draw(null, 0); }
  if (out.length) impMsg(out, ok);
}
async function importFiles(files, targetId) {
  const out = []; let okAll = true, changed = 0;
  for (const f of files) {
    let m;
    try { m = JSON.parse(await f.text()); } catch (err) { out.push(`${f.name} : refusé, ce n'est pas un fichier JSON de kit pilote.`); okAll = false; continue; }
    const bad = validModel(m);
    if (bad) { out.push(`${f.name} : refusé (${bad}).`); okAll = false; continue; }
    const now = new Date().toLocaleString("fr-FR", {day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"});
    let r = targetId ? S.roster.find(x => x.id === targetId) : S.roster.find(x => !x.house && norm(x.name) === norm(m.name));
    if (r) {
      Object.assign(r, {model: m, file: f.name, at: now, on: true}); r.color = pickColor(safeColor(m.color, colorOf(r)), r.id);
      out.push(`${r.name} : nouveau modèle chargé (${f.name}).`);
    } else {
      if (S.roster.filter(x => !x.house).length >= MAX_PILOTS) { out.push(`${f.name} : pas de place (${MAX_PILOTS} pilotes au maximum). Supprime d'abord un pilote.`); okAll = false; continue; }
      const name = String(m.name || f.name.replace(/\.json$/i, "")).trim().slice(0, 22) || "Nouveau pilote";
      r = {id: newCarId(), name, model: m, file: f.name, at: now, on: true};
      r.color = pickColor(safeColor(m.color, ""), r.id);
      const h = S.roster.findIndex(x => x.house); S.roster.splice(h < 0 ? S.roster.length : h, 0, r);
      out.push(`${r.name} : nouveau pilote ajouté (${f.name}).`);
    }
    changed++;
  }
  if (changed) out.push("Les cotes ont été recalculées.");
  rosterChanged(out, okAll);
}
$("impFile").addEventListener("change", async e => { const fs = [...e.target.files]; e.target.value = ""; if (!fs.length || running) return; await importFiles(fs, null); });
$("impOne").addEventListener("change", async e => { const fs = [...e.target.files], t = replaceTarget; e.target.value = ""; replaceTarget = null; if (!fs.length || running || !t) return; await importFiles(fs.slice(0, 1), t); });
$("roster").addEventListener("click", e => { const btn = e.target.closest("button"); if (!btn || running) return;
  const r = S.roster.find(x => x.id === btn.dataset.cid); if (!r) return;
  const act = btn.dataset.act;
  if (act === "replace") { replaceTarget = r.id; $("impOne").click(); return; }
  if (act === "restore") { delete r.model; delete r.file; delete r.at; delete r.color; r.on = true; return rosterChanged(`${r.name} : modèle de départ remis.`); }
  if (act === "toggle") { r.on = !r.on; return rosterChanged(r.on ? `${r.name} est de nouveau en course.` : `${r.name} est retiré de la course (son modèle est gardé).`); }
  if (act === "delcar") {
    if (confirmCar !== r.id) { confirmCar = r.id; renderRoster(); setTimeout(() => { if (confirmCar === r.id) { confirmCar = null; renderRoster(); } }, 4000); return; }
    confirmCar = null; S.roster = S.roster.filter(x => x.id !== r.id); delete S.pts[r.id];
    return rosterChanged(`${r.name} et son modèle ont été supprimés.`);
  }
});
$("offDefaults").addEventListener("click", () => { if (running) return;
  const list = S.roster.filter(r => !r.house && !r.model && r.on); list.forEach(r => { r.on = false; });
  rosterChanged(list.length ? `Retirés de la course (modèles de départ) : ${list.map(r => r.name).join(", ")}.` : "Aucun modèle de départ n'est en course."); });
$("restoreRoster").addEventListener("click", () => { if (running) return;
  if (!confirmRestore) { confirmRestore = true; renderRoster(); setTimeout(() => { if (confirmRestore) { confirmRestore = false; renderRoster(); } }, 4000); return; }
  confirmRestore = false; S.roster = defaultRoster();
  rosterChanged(`Les ${DEFAULTS.length} pilotes de départ et la Maison sont revenus ; les modèles importés ont été enlevés.`); });
renderRoster();
const ro = new ResizeObserver(() => { if (!running) draw(null, 0); }); ro.observe($("fig"));
let idleT = 0;
const idle = now => {                      // keeps the house car's rainbow alive between races
  requestAnimationFrame(idle);
  if (running || REDUCED || !skinCirque() || now - idleT < 40 || !CARS.some(c => c.house)) return;
  idleT = now; draw(lastDraw[0], lastDraw[1]);
};
requestAnimationFrame(idle);
renderPlayers(); loadTrack("gp"); renderTables();
