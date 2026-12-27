// Default pilots: one JSON file each. The order here is the car order.
const MODEL_FILES = [
  "models/wafik-lahbib.json",
  "models/aziz-jarraya.json",
  "models/oussema-ben-zinouba.json",
  "models/mohamed-yassine-brinis.json",
  "models/aziz-ghozzi.json",
  "models/wassim-ouni.json",
];

const GAME_SCRIPTS = ["engine", "data", "state", "ui", "drawing", "race", "events", "pilots"];

(async () => {
  try {
    window.DEFAULT_MODELS = await Promise.all(MODEL_FILES.map(async file => {
      const res = await fetch(file, { cache: "no-cache" });
      if (!res.ok) throw new Error(`${file} : erreur ${res.status}`);
      return res.json().catch(() => { throw new Error(`${file} : JSON invalide`); });
    }));
  } catch (err) {
    document.getElementById("banner").textContent =
      "Impossible de charger les modèles (" + err.message + "). Ouvre le site via un serveur web.";
    return;
  }
  // The game needs the models first, so its scripts start afterwards, in order.
  for (const name of GAME_SCRIPTS) {
    const s = document.createElement("script");
    s.src = `js/${name}.js`;
    s.async = false;
    document.body.appendChild(s);
  }
})();
