// ---- Mountain Car race engine (same equations and tables as the Python notebook) ----
const FORCE = 0.001, GRAVITY = 0.0025, MAX_SPEED = 0.07, SLOPE_UNIT = 1.35, K_ENERGY = SLOPE_UNIT / (2 * GRAVITY);

function pchip(xs, ys) {                       // same derivatives as scipy.interpolate.PchipInterpolator
  const n = xs.length, h = [], m = [], d = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) { h.push(xs[i + 1] - xs[i]); m.push((ys[i + 1] - ys[i]) / h[i]); }
  const sg = Math.sign;
  const edge = (h0, h1, m0, m1) => {
    let e = ((2 * h0 + h1) * m0 - h0 * m1) / (h0 + h1);
    if (sg(e) !== sg(m0)) e = 0; else if (sg(m0) !== sg(m1) && Math.abs(e) > 3 * Math.abs(m0)) e = 3 * m0;
    return e;
  };
  if (n === 2) { d[0] = d[1] = m[0]; }
  else {
    for (let k = 1; k < n - 1; k++) {
      if (sg(m[k]) !== sg(m[k - 1]) || m[k] === 0 || m[k - 1] === 0) { d[k] = 0; continue; }
      const w1 = 2 * h[k] + h[k - 1], w2 = h[k] + 2 * h[k - 1];
      d[k] = 1 / ((w1 / m[k - 1] + w2 / m[k]) / (w1 + w2));
    }
    d[0] = edge(h[0], h[1], m[0], m[1]); d[n - 1] = edge(h[n - 2], h[n - 3], m[n - 2], m[n - 3]);
  }
  const seg = x => { let i = 0; while (i < n - 2 && x >= xs[i + 1]) i++; return i; };
  const coef = i => { const H = h[i]; return [ys[i], d[i], (3 * m[i] - 2 * d[i] - d[i + 1]) / H, (d[i] + d[i + 1] - 2 * m[i]) / (H * H)]; };
  const C = xs.slice(0, -1).map((_, i) => coef(i));
  return {
    f: x => { const i = seg(x), t = x - xs[i], c = C[i]; return ((c[3] * t + c[2]) * t + c[1]) * t + c[0]; },
    df: x => { const i = seg(x), t = x - xs[i], c = C[i]; return (3 * c[3] * t + 2 * c[2]) * t + c[1]; },
  };
}

class Track {
  constructor(points, name = "circuit", dx = 0.001) {
    this.points = points.slice().sort((a, b) => a[0] - b[0]); this.name = name;
    const xs = this.points.map(p => p[0]), ys = this.points.map(p => p[1]);
    this.curve = pchip(xs, ys); this.xMin = xs[0]; this.xMax = xs[xs.length - 1];
    const tops = [];
    for (let i = 1; i < this.points.length - 1; i++) if (ys[i] > ys[i - 1] && ys[i] > ys[i + 1]) tops.push(xs[i]);
    this.finishX = tops[tops.length - 1] - 0.02;
    this.crestX = tops.slice(0, -1).concat([this.finishX]);
    this.crestH = this.crestX.map(x => this.curve.f(x));
    this.dx = dx;
    const N = Math.ceil((this.xMax + dx - this.xMin) / dx);
    this.H = new Float64Array(N); this.S = new Float64Array(N); this.K = new Int16Array(N);
    for (let i = 0; i < N; i++) {
      const g = this.xMin + i * dx;
      this.H[i] = this.curve.f(g); this.S[i] = this.curve.df(g) / SLOPE_UNIT;
      let k = 0; while (k < this.crestX.length && this.crestX[k] <= g) k++; this.K[i] = k;
    }
    this.n = N - 1; this.startX = xs[1];
  }
  i(x) { const i = Math.trunc((x - this.xMin) / this.dx); return i < 0 ? 0 : (i > this.n ? this.n : i); }
  height(x) { return this.H[this.i(x)]; }
  slope(x) { return this.S[this.i(x)]; }
  next(x) { return this.K[this.i(x)]; }
  get length() { return this.finishX - this.xMin; }
}

function step(track, s, action, friction) {
  let v = s.v + (action - 1) * FORCE + track.slope(s.x) * (-GRAVITY) - friction * s.v;
  v = v < -MAX_SPEED ? -MAX_SPEED : (v > MAX_SPEED ? MAX_SPEED : v);
  let x = s.x + v;
  if (x <= track.xMin) { x = track.xMin; if (v < 0) v = 0; } else if (x >= track.xMax) x = track.xMax;
  s.x = x; s.v = v; s.t += 1;
  return x >= track.finishX;
}

const FEATURES = {
  local(track, x, v) {
    let k = track.next(x); if (k >= track.crestX.length) k = track.crestX.length - 1;
    const hN = track.crestH[k];
    const hP = k === 0 ? track.points[0][1] : track.crestH[k - 1];
    const x0 = k === 0 ? track.xMin : track.crestX[k - 1];
    return [v, track.height(x) + K_ENERGY * v * v - hN, hP - hN, (x - x0) / (track.crestX[k] - x0)];
  },
  position(track, x, v) { return [x, v]; },
};

function makeDriver(spec, rng) {
  if (spec.kind === "heuristic") return (track, x, v) => (v >= 0 ? 2 : 0);
  const f = FEATURES[spec.features], { low, high, bins } = spec.grid, table = spec.actions;
  const scale = bins.map((b, j) => b / (high[j] - low[j]));
  return (track, x, v) => {
    const z = f(track, x, v); let idx = 0;
    for (let j = 0; j < bins.length; j++) {
      let k = Math.trunc((z[j] - low[j]) * scale[j]); k = k < 0 ? 0 : (k > bins[j] - 1 ? bins[j] - 1 : k);
      idx = idx * bins[j] + k;
    }
    const a = table.charCodeAt(idx) - 48;
    return a === 3 ? Math.floor(rng() * 3) : a;
  };
}

function mulberry32(seed) {
  return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

function runRace(track, specs, { x0 = null, friction = 0, maxSteps = 6000, seed = 1, record = true } = {}) {
  return specs.map((spec, j) => {
    const rng = mulberry32(seed * 101 + j), drive = makeDriver(spec, rng);
    const s = { x: x0 ?? track.startX, v: 0, t: 0 }, xs = record ? [s.x] : null;
    let done = false;
    while (!done && s.t < maxSteps) { done = step(track, s, drive(track, s.x, s.v), friction); if (record) xs.push(s.x); }
    return { steps: done ? s.t : null, xs };
  });
}

function generateTrack(rng, spec, name = "Random circuit") {
  const u = (a, b) => a + (b - a) * rng();
  const n = spec.hills[0] + Math.floor(rng() * (spec.hills[1] - spec.hills[0] + 1));
  let x = 0; const pts = [[0, u(0.5, 1.0)]];
  for (let i = 0; i < n; i++) { x += u(...spec.gap); pts.push([x, u(...spec.valley)]); x += u(...spec.gap); pts.push([x, u(...spec.crest)]); }
  pts.push([x + 0.15, pts[pts.length - 1][1] - 0.05]);
  return new Track(pts, name);
}
