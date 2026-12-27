const defaultRoster = () => DEFAULTS.map((d, j) => ({id: "d" + j, name: d.name, def: j, on: true})).concat([{id: "house", name: "La Maison", house: true, on: true}]);
const modelOf = r => r.house ? null : (r.model || (r.def !== undefined && DEFAULTS[r.def]) || null);
const colorOf = r => r.house ? "#e6e6e6" : (r.color || safeColor((modelOf(r) || {}).color, "#9fb3c8"));
let CARS = [], specs = [];
function rebuildCars() {
  CARS = S.roster.filter(r => r.on && (r.house || modelOf(r))).map(r => r.house
    ? {id: r.id, r, model: null, color: colorOf(r), nick: "La Maison", house: true}
    : {id: r.id, r, model: modelOf(r), color: colorOf(r), nick: String(modelOf(r).nickname || "Pilote").slice(0, 30), imported: !!r.model});
  specs = CARS.map(c => c.house ? {kind: "heuristic"} : {kind: "q", features: c.model.features, grid: c.model.grid, actions: c.model.actions});
}
const methodOf = m => String(m.method_label || m.method || "Q-Learning tabulaire").slice(0, 60);
function descOf(c) {
  if (c.house) return HOUSE_DESC;
  if (c.model.tech) return String(c.model.tech);
  const m = c.model, h = m.hyperparameters || {}, t = m.test || {}, b = m.grid.bins;
  const sees = m.features === "local" ? "vitesse, marge d'élan, bosse derrière / devant, place dans la vallée" : "position x et vitesse (apprend les circuits par cœur)";
  const pct = v => Math.round(Number(v) * 100) + " %";
  const parts = [methodOf(m), `voit : ${sees}`, `grille ${b.join("×")} (${b.reduce((a, x) => a * x, 1).toLocaleString("fr-FR")} cases)`];
  const hp = Object.entries(h).filter(([k, v]) => v !== null && ["number", "string", "boolean"].includes(typeof v)).map(([k, v]) => `${k} ${v}`).join(" · ");
  if (hp) parts.push(hp);
  if (Number(m.episodes) > 0) parts.push(`${Number(m.episodes).toLocaleString("fr-FR")} circuits d'entraînement`);
  if (Number(m.friction_train) > 0) parts.push(`entraîné avec un frottement de ${Number(m.friction_train)}`);
  if (t.finished !== undefined) parts.push(`test : ${pct(t.finished)} d'arrivées, ${t.median_ratio} × le temps de la règle physique (médiane), Grand Prix en ${t.grand_prix_steps ?? "abandon"} étapes`);
  if (t.rain_median_ratio !== undefined && t.rain_median_ratio !== null) parts.push(`sous la pluie : ${pct(t.rain_finished)} d'arrivées, ${t.rain_median_ratio} × la règle`);
  return parts.join(" · ");
}
const POINTS = [10, 8, 6, 5, 4, 3, 2], FPS = 30, N_SIM = 24, MAX_STEPS = 6000;
const $ = id => document.getElementById(id);
const hs = c => (c && c.house ? " hs" : "");
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const fmt = n => Math.round(n).toLocaleString("fr-FR");
const secs = st => (st / FPS).toFixed(2).replace(".", ",") + " s";

const KEY = "mountain-car-casino-v2";
const fresh = () => ({players: [{id: 1, name: "Joueur 1", bal: 1000}, {id: 2, name: "Joueur 2", bal: 1000}, {id: 3, name: "Joueur 3", bal: 1000}],
  roster: defaultRoster(), pts: {}, races: 0, bank: 0,
  hist: [], slip: [], betHist: [], nextId: 4});
let S;
try { S = Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY) || "null") || {}); } catch (e) { S = fresh(); }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch (e) { return false; } };
S.slip = Array.isArray(S.slip) ? S.slip : []; S.betHist = Array.isArray(S.betHist) ? S.betHist : [];
S.nextId = S.nextId || 1; S.players.forEach(p => { if (!p.id) p.id = S.nextId++; }); delete S["bets"];
if (Array.isArray(S.members)) {               // older save with fixed slots: convert to the pilot list
  const names = S.members, models = S.models || {}, pts = Array.isArray(S.pts) ? S.pts : [], R = defaultRoster(), same = names.length === R.length;
  R.forEach((r, j) => { if (!same) return; if (names[j]) r.name = String(names[j]).slice(0, 22); if (models[j] && !r.house) { r.model = models[j]; r.file = "fichier importé"; } });
  S.roster = R; S.pts = {}; if (same) R.forEach((r, j) => { if (pts[j]) S.pts[r.id] = pts[j]; });
  S.slip.forEach(b => { if (typeof b.car === "number") b.car = same && R[b.car] ? R[b.car].id : null; });
  S.slip = S.slip.filter(b => b.car);
}
delete S["members"]; delete S["models"];
if (!Array.isArray(S.roster) || !S.roster.length) S.roster = defaultRoster();
if (!S.pts || Array.isArray(S.pts)) S.pts = {};
const player = id => S.players.find(p => p.id === id);
const staked = (pid, except) => S.slip.filter(b => b.pid === pid && b.id !== except).reduce((a, b) => a + b.amt, 0);
let editingBet = null, confirmDel = null, justBet = null;
const prevBal = {};
rebuildCars();
const carIdx = id => CARS.findIndex(c => c.id === id);
let track = null, trackKey = "gp", friction = 0, odds = null, running = false, randomSeed = 1;
const cache = {};
