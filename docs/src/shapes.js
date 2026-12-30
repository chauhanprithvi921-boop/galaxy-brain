import { seededRandom } from './data.js';

export const forms = [
  { id: 'brain', label: 'Brain', description: 'A folded, stylized cerebral surface with a cerebellum and brainstem.' },
  { id: 'dna', label: 'DNA', description: 'Two twisting strands joined by rungs in a double helix.' },
  { id: 'earth', label: 'Earth', description: 'A globe with approximate continent outlines and a blue ocean.' },
  { id: 'galaxy', label: 'Galaxy', description: 'A spiral disk with three arms and a dense central bulge.' },
  { id: 'blackhole', label: 'Black hole', description: 'A dark center surrounded by a bright disk and a curved light arc.' }
];

const tau = Math.PI * 2;
const jitter = (random, amount) => (random() - 0.5) * amount;

// Curved grooves on the side of the cerebrum, in normalized coordinates.
// Catmull-Rom interpolation makes the control points into smooth paths.
const sulci = [
  [[-0.93,-0.14],[-0.7,-0.24],[-0.45,-0.15],[-0.18,-0.31],[0.15,-0.26],[0.48,-0.39],[0.78,-0.28]],
  [[-0.79,0.48],[-0.68,0.31],[-0.76,0.12],[-0.59,-0.05]],
  [[-0.56,0.77],[-0.46,0.58],[-0.57,0.39],[-0.4,0.18],[-0.48,0.01]],
  [[-0.3,0.91],[-0.23,0.7],[-0.35,0.5],[-0.22,0.31],[-0.29,0.05]],
  [[0.01,0.98],[0.12,0.76],[0.02,0.54],[0.15,0.32],[0.03,0.08],[-0.02,-0.21]],
  [[0.32,0.9],[0.25,0.68],[0.39,0.5],[0.27,0.29],[0.4,0.03]],
  [[0.6,0.75],[0.51,0.57],[0.65,0.4],[0.53,0.19],[0.7,0.01],[0.6,-0.19]],
  [[0.82,0.48],[0.78,0.28],[0.9,0.1],[0.79,-0.12]],
  [[-0.77,-0.4],[-0.54,-0.36],[-0.35,-0.51],[-0.13,-0.43],[0.08,-0.57],[0.38,-0.49]],
  [[-0.53,-0.68],[-0.29,-0.62],[-0.08,-0.77],[0.17,-0.67],[0.42,-0.74]],
  [[0.5,-0.55],[0.66,-0.48],[0.81,-0.52]]
];
const grooves = [];
for (const path of sulci) {
  for (let i = 0; i < path.length - 1; i++) {
    const p0 = path[Math.max(0, i-1)], p1 = path[i];
    const p2 = path[i+1], p3 = path[Math.min(path.length-1, i+2)];
    for (let step = 0; step < 6; step++) {
      const t = step / 6, t2 = t*t, t3 = t2*t;
      grooves.push([0, 1].map(a => 0.5 * (2*p1[a] + (-p0[a]+p2[a])*t
        + (2*p0[a]-5*p1[a]+4*p2[a]-p3[a])*t2
        + (-p0[a]+3*p1[a]-3*p2[a]+p3[a])*t3)));
    }
  }
}
function grooveDistance(x, y) {
  let best = 1;
  for (const p of grooves) {
    const d = (x-p[0])**2 + (y-p[1])**2;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

function brainPoint(random) {
  const part = random();
  if (part < 0.13) {
    // Small folded cerebellum at the lower rear.
    const y = random() * 2 - 1, a = random() * tau;
    const r = Math.sqrt(1 - y * y);
    const fold = 1 + 0.085 * Math.sin(y * 54);
    return [1.9 + 1.32 * r * Math.cos(a) * fold, -1.8 + 0.91 * y,
      1.42 * r * Math.sin(a) * fold, 0.6 + 0.4 * Math.abs(Math.cos(y * 27))];
  }
  if (part < 0.17) {
    // Tapered brainstem.
    const t = random(), a = random() * tau, r = 0.45 * (1 - 0.48 * t);
    return [0.45 + 0.55 * t + r * Math.cos(a), -1.65 - 1.9 * t,
      r * Math.sin(a), 0.65 + random() * 0.3];
  }
  const y = random() * 2 - 1, a = random() * tau;
  const r = Math.sqrt(1 - y * y);
  const x = r * Math.cos(a), z = r * Math.sin(a);
  const distance = grooveDistance(x, y);
  if (distance < 0.035 && random() < 0.98) return brainPoint(random);
  const channel = Math.exp(-distance * 22);
  // Intersecting waves create winding grooves across the surface.
  const wave = Math.sin(10 * x + 2.7 * Math.sin(5 * y) + 2 * z)
    + 0.78 * Math.sin(11 * y - 3 * Math.cos(5 * z) + 3 * x);
  const groove = Math.exp(-Math.abs(wave) * 3.5);
  // Leave gaps along the deepest grooves so the folds remain visible in a cloud.
  if (groove > 0.3 && random() < 0.96) return brainPoint(random);
  const split = Math.exp(-Math.abs(z) * 22) * Math.max(0, y + 0.35);
  const f = 1 - 0.16 * groove - 0.11 * channel - 0.075 * split
    + 0.035 * Math.sin(5 * x + 3 * y) * Math.cos(4 * z);
  return [
    3.75 * x * f,
    0.35 + 2.48 * y * f + 0.28 * x - 0.25 * x * x,
    2.35 * z * f,
    0.75 - 0.48 * groove - 0.4 * channel - 0.3 * split + random() * 0.25
  ];
}

function dnaPoint(random) {
  let t, x, y, z;
  if (random() < 0.72) {
    t = random();
    const a = t * tau * 3.1 + (random() < 0.5 ? 0 : Math.PI);
    x = (t - 0.5) * 10;
    y = 1.55 * Math.cos(a);
    z = 1.55 * Math.sin(a);
  } else {
    // Discrete rungs connect opposite sides of the helix.
    t = Math.floor(random() * 44) / 43;
    const a = t * tau * 3.1, s = random() * 2 - 1;
    x = (t - 0.5) * 10;
    y = 1.55 * Math.cos(a) * s;
    z = 1.55 * Math.sin(a) * s;
  }
  return [x + jitter(random, 0.05), y + jitter(random, 0.09),
    z + jitter(random, 0.09), 0.6 + random() * 0.4];
}

// Simplified longitude/latitude outlines for a decorative globe.
const land = [
  [[-168,70],[-140,72],[-125,60],[-105,70],[-80,62],[-55,52],[-65,44],[-80,25],[-98,16],[-115,30],[-130,50],[-155,58]],
  [[-81,12],[-68,10],[-50,0],[-35,-7],[-44,-23],[-57,-39],[-70,-55],[-76,-37],[-80,-12]],
  [[-52,60],[-42,60],[-20,76],[-40,84],[-62,79]],
  [[-17,36],[8,37],[32,31],[43,12],[51,10],[42,-13],[32,-34],[18,-35],[9,-18],[-4,5],[-17,15]],
  [[-10,36],[-10,58],[20,71],[42,68],[60,74],[100,77],[145,70],[180,62],[160,50],[142,45],[132,34],[120,22],[105,5],[98,15],[80,8],[69,25],[50,30],[38,42],[28,36]],
  [[112,-11],[135,-12],[153,-25],[146,-39],[123,-34],[113,-22]],
  [[47,-13],[50,-17],[45,-26],[43,-20]],
  [[-180,-70],[-120,-72],[-60,-65],[0,-72],[60,-66],[120,-72],[180,-70],[180,-90],[-180,-90]]
];
function inside(lon, lat, polygon) {
  let hit = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i], [xj, yj] = polygon[j];
    if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}
function earthPoint(random) {
  const y = random() * 2 - 1, lon = random() * 360 - 180;
  const lat = Math.asin(y) * 180 / Math.PI;
  const a = (lon + 65) * Math.PI / 180, r = 3.65 + jitter(random, 0.035);
  const circle = Math.sqrt(1 - y * y);
  const isLand = land.some(polygon => inside(lon, lat, polygon));
  return [r * circle * Math.sin(a), r * y, r * circle * Math.cos(a),
    isLand ? 0.78 + random() * 0.22 : 0.08 + random() * 0.2];
}

function galaxyPoint(random) {
  const core = random() < 0.2;
  const r = core ? Math.pow(random(), 0.7) * 1.15 : Math.pow(random(), 0.72) * 5.1;
  const a = core ? random() * tau : Math.floor(random() * 3) * tau / 3
    + r * 0.95 + jitter(random, 0.35 + r * 0.13);
  const u = r * Math.cos(a), v = r * Math.sin(a);
  return [u, v * 0.57 + jitter(random, 0.18 + 0.7 * Math.exp(-r)),
    -v * 0.82 + jitter(random, 0.25), core ? 0.9 : 0.35 + random() * 0.6];
}

function blackHolePoint(random) {
  if (random() < 0.18) {
    // A bright arc suggests light bending around the dark center.
    const a = random() * Math.PI, r = 1.55 + random() * 0.85;
    return [r * Math.cos(a), 0.2 + r * Math.sin(a) * 0.85,
      jitter(random, 0.8), 0.75 + random() * 0.25];
  }
  const r = 1.45 + Math.pow(random(), 1.5) * 3.9;
  const a = random() * tau;
  return [r * Math.cos(a), r * Math.sin(a) * 0.32 + jitter(random, 0.13),
    r * Math.sin(a) * 0.94, 0.4 + random() * 0.6];
}

// Morton ordering keeps nearby points together during a transition.
function spatialKey(p) {
  const q = p.slice(0, 3).map(v => Math.max(0, Math.min(255, Math.floor((v + 6) / 12 * 255))));
  let key = 0;
  for (let bit = 0; bit < 8; bit++) {
    for (let axis = 0; axis < 3; axis++) key |= ((q[axis] >> bit) & 1) << (bit * 3 + axis);
  }
  return key;
}

export function createShapes(count) {
  const generators = { brain: brainPoint, dna: dnaPoint, earth: earthPoint,
    galaxy: galaxyPoint, blackhole: blackHolePoint };
  const shapes = {};
  for (const [index, form] of forms.entries()) {
    const random = seededRandom(170 + index * 47);
    const points = Array.from({ length: count }, () => {
      const p = generators[form.id](random);
      p.push(spatialKey(p));
      return p;
    }).sort((a, b) => a[4] - b[4]);
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    points.forEach(([x, y, z, brightness], i) => {
      positions.set([x, y, z], i * 3);
      const b = Math.max(0, Math.min(1, brightness));
      colors.set([0.035 + 0.78 * b * b, 0.16 + 0.78 * b, 0.46 + 0.54 * b], i * 3);
    });
    shapes[form.id] = { positions, colors };
  }
  return shapes;
}
