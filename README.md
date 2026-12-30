# 🎪 Mountain Car Reinforcement Learning Casino

A browser game where reinforcement learning agents race on hilly circuits and players bet fictional chips on the winner.

Each car is driven by its own trained model. The goal is to reach the final hilltop in as few steps as possible, which often means **backing up first to build momentum**.

> All chips are fictional. No real money is involved.

## ✨ Features

- Six trained pilots, plus **La Maison**, a hand-written rule
- Four preset circuits (2 to 12 hills) and random circuits
- Dry or wet track, to test how models cope with friction
- Odds computed from 24 simulated races before each start
- Multiple players, several bets each, win or podium
- Import, replace or remove models from the interface
- No framework, no build step, no backend

## 🚀 Quick start

The models are loaded with `fetch()`, so the project needs a web server. Opening `index.html` directly from disk will not work.

```bash
git clone https://github.com/LavanderBe/Mountain-Car-Reinforcement-Learning-Casino.git
cd Mountain-Car-Reinforcement-Learning-Casino
python -m http.server
```

Then open <http://localhost:8000>.

**Deploying:** it is a static site. On Vercel, import the repository with the **Other** preset and no build command.

## 🏎️ The pilots

| Pilot | Nickname | Method | Grid | Finish rate | Median time vs. rule |
|---|---|---|---|---|---|
| Wafik Lahbib | Le Double Stratège | Double Q-Learning | 14×12×6×8 | 93 % | 1.000 |
| Mohamed Aziz Jarraya | Le Visionnaire | Dyna-Q | 14×12×6×8 | 97 % | 1.015 |
| Oussema Ben Zinouba | Le Comité | Q-Learning committee (3 voters) | 16×14×8×10 | 95 % | 0.978 |
| Mohamed Yassine Brinis | Le Fonceur | Q-Learning | 14×12×6×8 | 93 % | 1.221 |
| Mohamed Aziz Ghozzi | Le Statisticien | First-visit Monte Carlo | 14×12×6×8 | 91 % | 1.268 |
| Wassim Ouni | Table Master | Tabular SARSA | 14×12×6×8 | 97 % | 1.167 |

*Median time vs. rule:* below 1 is faster than La Maison.

> ⚠️ These figures are self-reported in each model file. Training budgets, settings and evaluation runs may differ, so they are **not a controlled comparison of algorithms**.

## 🧠 How it works

### Environment
The physics follows `MountainCar-v0`, extended to arbitrary circuits:

| Constant | Value |
|---|---|
| Engine force | 0.001 |
| Gravity (× slope) | 0.0025 |
| Maximum speed | 0.07 |
| Actions | left, nothing, right |
| Time step | 1/30 s |

### State representation
The default models use four **local features**, so they can drive circuits they have never seen:

1. Velocity
2. Energy margin relative to the next crest
3. Height of the previous crest relative to the next one
4. Position within the current valley

A `position` mode (`[x, velocity]`) is also supported, but it only memorises circuits.

### Odds and payouts
- Odds are `0.92 ÷ probability` of winning (or reaching the podium), clamped between ×1.10 and ×30.
- A winning bet pays stake × odds. Ties split the gain.
- Each player starts with 1,000 chips and can be topped up by 500.

## 🗂️ Project structure

```
├── index.html          Page structure
├── css/styles.css      Circus theme and responsive layout
├── js/
│   ├── load.js         Loads the models, then the game scripts
│   ├── engine.js       Physics, tracks, features, race simulation
│   ├── data.js         Circuits and shared constants
│   ├── state.js        Saved state, roster, helpers
│   ├── ui.js           Odds, cards, bets, standings
│   ├── drawing.js      Canvas rendering
│   ├── race.js         Race replay and payouts
│   ├── events.js       User interactions
│   ├── pilots.js       Model import and management
│   └── table-labels.js Table labels on small screens
└── models/             One JSON file per default pilot
```

```mermaid
flowchart LR
    A[index.html] --> B[load.js]
    M[(models/*.json)] --> B
    B --> C[engine.js]
    C --> D[UI and betting]
    D --> E[Race replay and payouts]
```

## 📦 Model format

A model is a JSON file containing a policy over a discretised state space.

```json
{
  "format": "mountain-car-casino-driver/1",
  "name": "Pilot name",
  "nickname": "Surnom",
  "color": "#F07C00",
  "method": "dyna_q",
  "method_label": "Dyna-Q",
  "features": "local",
  "grid": {
    "low": [-0.07, -1.2, -0.9, 0.0],
    "high": [0.07, 0.6, 0.9, 1.0],
    "bins": [14, 12, 6, 8]
  },
  "actions": "0222..."
}
```

`actions` has **one character per grid cell** (the example above is truncated): `0` left, `1` nothing, `2` right, `3` random.

## ➕ Adding a pilot

**For yourself only:** use *Gérer les pilotes* in the app. The model is saved in your browser. A model with an existing pilot name replaces it.

**For everyone:**
1. Add the JSON file to `models/`.
2. Add its path to `MODEL_FILES` in `js/load.js`.
3. Commit and push.

If old pilots still appear, restore the starting pilots in the app. This also removes imported models.

## 🛠️ Built with

- HTML, CSS and vanilla JavaScript
- Canvas for rendering
- Python (NumPy, SciPy) for training

## 👥 Team

Wafik Lahbib · Mohamed Aziz Jarraya · Oussema Ben Zinouba · Mohamed Yassine Brinis · Mohamed Aziz Ghozzi · Wassim Ouni
