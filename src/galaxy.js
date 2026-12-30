import * as THREE from 'three';
import { seededRandom } from './data.js';
import { createShapes } from './shapes.js';
import { createKnowledgeShape, alignShapes } from './atlas-layout.js';
import { tintStarlight } from './theme.js';

const vertexShader = `
  attribute float aSize;
  attribute float aActive;
  attribute vec3 aColor;
  varying vec3 vColor;
  varying float vActive;
  uniform float uPixelRatio;
  uniform float uSurge;
  void main() {
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * view;
    gl_PointSize = clamp(aSize * uPixelRatio * 17.0 / -view.z * (1.0 + 0.22 * uSurge), 1.0, 34.0);
    vColor = mix(aColor, vec3(1.0), 0.07 * uSurge);
    vActive = aActive;
  }
`;
const fragmentShader = `
  varying vec3 vColor;
  varying float vActive;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
    if (d > 1.0) discard;
    float glow = pow(1.0 - d, 2.0);
    float core = 1.0 - smoothstep(0.0, 0.3, d);
    gl_FragColor = vec4(mix(vColor, vec3(1.0), core * 0.7),
      (glow + core) * mix(0.04, 1.0, vActive));
  }
`;

export function createMorphCloud(atlas, pixelRatio) {
  const { records, topics } = atlas;
  const count = Math.max(16000, records.length + 8000);
  const shapes = createShapes(count);
  shapes.knowledge = createKnowledgeShape(records, topics, count);
  alignShapes(Object.fromEntries(Object.entries(shapes).filter(([id]) => id !== 'knowledge')), shapes.knowledge, count);
  const anchors = shapes.knowledge.anchors;
  const palette = new Map(topics.map(c => [c.name, new THREE.Color(c.color)]));
  // A slight category tint stays attached to the same memory in every form.
  for (const [id, shape] of Object.entries(shapes)) {
    if (id === 'knowledge') continue;
    tintStarlight(shape.colors);
    records.forEach((record, i) => {
      const tint = palette.get(record.category);
      if (!tint) return;
    const j = i * 3, weight = id === 'earth' ? 0.03 : 0.15;
      shape.colors[j] = shape.colors[j] * (1-weight) + tint.r * weight;
      shape.colors[j+1] = shape.colors[j+1] * (1-weight) + tint.g * weight;
      shape.colors[j+2] = shape.colors[j+2] * (1-weight) + tint.b * weight;
    });
  }
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(shapes.knowledge.positions);
  const colors = new Float32Array(shapes.knowledge.colors);
  const active = new Float32Array(count).fill(1);
  const random = seededRandom(73);
  const sizes = Float32Array.from({ length: count }, (_, i) => {
    if (records[i]?.kind === 'chat') return 8 + random() * 3;
    if (records[i]) return 3 + random() * 2.7;
    return 1.8 + random() * 2;
  });
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aActive', new THREE.BufferAttribute(active, 1));
  const material = new THREE.ShaderMaterial({
    vertexShader, fragmentShader,
    uniforms: { uPixelRatio: { value: pixelRatio }, uSurge: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  const edges = atlas.edges.map(e => [e.a, e.b]);
  const lineGeometry = new THREE.BufferGeometry();
  const linePositions = new Float32Array(edges.length * 6);
  const lineColors = new Float32Array(edges.length * 6);
  const baseLineColors = new Float32Array(edges.length * 6);
  edges.forEach(([a, b], i) => {
    const ca = palette.get(records[a]?.category) || new THREE.Color(0x74b4ff);
    const cb = palette.get(records[b]?.category) || ca;
    ca.toArray(lineColors, i * 6); cb.toArray(lineColors, i * 6 + 3);
  });
  baseLineColors.set(lineColors);
  lineGeometry.setAttribute('position', new THREE.BufferAttribute(linePositions, 3).setUsage(THREE.DynamicDrawUsage));
  lineGeometry.setAttribute('color', new THREE.BufferAttribute(lineColors, 3));
  const lineMaterial = new THREE.LineBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0.25,
    depthWrite: false, blending: THREE.AdditiveBlending
  });
  const lines = new THREE.LineSegments(lineGeometry, lineMaterial);
  lines.frustumCulled = false;
  const focusGeometry = new THREE.BufferGeometry();
  const focusPositions = new Float32Array(edges.length * 6);
  focusGeometry.setAttribute('position', new THREE.BufferAttribute(focusPositions, 3).setUsage(THREE.DynamicDrawUsage));
  const focusLines = new THREE.LineSegments(focusGeometry, new THREE.LineBasicMaterial({
    color: 0xbddfff, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending
  }));
  focusLines.frustumCulled = false;
  focusLines.visible = false;
  let focusedEdges = [];
  // Short trails show the direction of travel during a transition.
  const trailCount = Math.ceil(count / 16);
  const trailPositions = new Float32Array(trailCount * 6);
  const trailGeometry = new THREE.BufferGeometry();
  trailGeometry.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3)
    .setUsage(THREE.DynamicDrawUsage));
  const trailMaterial = new THREE.LineBasicMaterial({
    color: 0x86beff, transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending
  });
  const trails = new THREE.LineSegments(trailGeometry, trailMaterial);
  trails.frustumCulled = false;
  trails.visible = false;
  const drift = Float32Array.from({ length: count }, (_, i) => Math.sin(i * 0.037));
  // A temporary accretion disk gives each morph a shared cinematic midpoint.
  const vortex = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const j = i * 3, x = shapes.knowledge.positions[j], y = shapes.knowledge.positions[j+1] / 0.67;
    const distance = Math.hypot(x, y), a = Math.atan2(y, x) + distance * 0.12;
    const r = 1.12 + distance * 0.72;
    vortex.set([Math.cos(a) * r, Math.sin(a) * r * 0.3,
      Math.sin(a) * r * 0.85 + shapes.knowledge.positions[j+2] * 0.15], j);
  }
  let current = 'knowledge', elapsed = 1, fromPositions, fromColors;
  let showLinks = true, surge = 0, direction = 1;
  function updateLines() {
    edges.forEach(([a, b], i) => {
      linePositions.set(positions.subarray(a * 3, a * 3 + 3), i * 6);
      linePositions.set(positions.subarray(b * 3, b * 3 + 3), i * 6 + 3);
    });
    lineGeometry.setDrawRange(0, edges.length * 2);
    lineGeometry.attributes.position.needsUpdate = true;
    focusedEdges.forEach(([a, b], i) => {
      focusPositions.set(positions.subarray(a*3, a*3+3), i*6);
      focusPositions.set(positions.subarray(b*3, b*3+3), i*6+3);
    });
    focusGeometry.setDrawRange(0, focusedEdges.length * 2);
    focusGeometry.attributes.position.needsUpdate = true;
  }
  function changeShape(id, reducedMotion = false) {
    if (!shapes[id] || id === current) return;
    fromPositions = new Float32Array(positions);
    fromColors = new Float32Array(colors);
    current = id;
    direction = id === 'blackhole' ? -1 : 1;
    elapsed = reducedMotion ? 1 : 0;
    if (reducedMotion) update(0);
  }
  function pathState(progress) {
    const t = progress * progress * (3 - 2 * progress);
    const pulse = Math.sin(Math.PI * progress);
    const half = progress < 0.5 ? progress * 2 : (progress - 0.5) * 2;
    const stage = half * half * (3 - 2 * half);
    const angle = direction * (pulse * 0.4 + Math.sin(2 * Math.PI * progress) * 1.5);
    return { t, pulse, stage, first: progress < 0.5, cos: Math.cos(angle), sin: Math.sin(angle) };
  }
  function sample(i, state, target, output, offset) {
    const j = i * 3;
    const start = state.first ? fromPositions : vortex;
    const end = state.first ? vortex : target;
    const x = start[j] + (end[j] - start[j]) * state.stage;
    const y = start[j+1] + (end[j+1] - start[j+1]) * state.stage;
    const z = start[j+2] + (end[j+2] - start[j+2]) * state.stage;
    const spread = 1 + 0.08 * state.pulse;
    output[offset] = (x * state.cos - y * state.sin) * spread;
    output[offset+1] = (x * state.sin + y * state.cos) * spread;
    output[offset+2] = z + state.pulse * (drift[i] * 0.65 + z * 0.08);
  }
  function update(dt) {
    if (elapsed < 1 || fromPositions) {
      elapsed = Math.min(1, elapsed + dt / 3.6);
      const state = pathState(elapsed);
      const previous = pathState(Math.max(0, elapsed - 0.022));
      const t = state.t;
      const target = shapes[current];
      surge = elapsed === 1 ? 0 : state.pulse;
      for (let i = 0; i < count; i++) {
        sample(i, state, target.positions, positions, i * 3);
        const j = i * 3;
        for (let c = 0; c < 3; c++) {
          colors[j+c] = fromColors[j+c] + (target.colors[j+c] - fromColors[j+c]) * t;
        }
        if (i % 16 === 0 && surge > 0.01) {
          const k = (i / 16) * 6;
          sample(i, previous, target.positions, trailPositions, k);
          trailPositions.set(positions.subarray(j, j + 3), k + 3);
        }
      }
      trailGeometry.attributes.position.needsUpdate = true;
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.aColor.needsUpdate = true;
      if (elapsed === 1) fromPositions = null;
      updateLines();
    }
    trails.visible = surge > 0.01;
    trailMaterial.opacity = surge * 0.28;
    material.uniforms.uSurge.value = surge;
    lines.visible = showLinks;
    focusLines.visible = showLinks && focusedEdges.length > 0;
    lineMaterial.opacity = (current === 'earth' ? 0.08 : current === 'knowledge' ? 0.15 : 0.13) * (1 - surge * 0.35);
  }
  updateLines();
  return { points, lines, focusLines, trails, anchors, geometry, active, changeShape, update,
    getSurge: () => surge,
    isSettled: () => elapsed === 1 && !fromPositions,
    setLinks: value => { showLinks = value; },
    setSelected: index => {
      const chatId = records[index]?.chatId;
      const hub = index >= 0 ? records.findIndex(r => r.kind === 'chat' && r.chatId === chatId) : -1;
      const path = new Set(index < 0 ? [] : [index]);
      let cursor = index;
      while (cursor >= 0 && cursor !== hub) {
        const parent = edges.find(([a,b]) => b === cursor && records[a]?.chatId === chatId);
        if (!parent || path.has(parent[0])) break;
        cursor = parent[0]; path.add(cursor);
      }
      focusedEdges = index < 0 ? [] : edges.filter(([a,b]) => path.has(b) && path.has(a) || a === index || b === index ||
        (hub >= 0 && records[a]?.kind === 'chat' && records[b]?.kind === 'chat' && (a === hub || b === hub)));
      updateLines();
    },
    setFiltered: value => {
      edges.forEach(([a,b], i) => {
        const dim = value && (!active[a] || !active[b]) ? 0.08 : 1;
        for (let j = 0; j < 6; j++) lineColors[i*6+j] = baseLineColors[i*6+j] * dim;
      });
      lineGeometry.attributes.color.needsUpdate = true;
    } };
}

// The opaque ocean hides the far side of Earth once the morph finishes.
export function createEarthSurface() {
  const group = new THREE.Group();
  const ocean = new THREE.Mesh(
    new THREE.SphereGeometry(3.59, 64, 40),
    new THREE.MeshBasicMaterial({ color: 0x102544 })
  );
  group.add(ocean);
  const gridMaterial = new THREE.LineBasicMaterial({
    color: 0x609ad7, transparent: true, opacity: 0.32
  });
  function addCircle(points) {
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    group.add(new THREE.LineLoop(geometry, gridMaterial));
  }
  const r = 3.605;
  for (let lat = -60; lat <= 60; lat += 20) {
    const y = r * Math.sin(lat * Math.PI / 180);
    const ring = Math.sqrt(r*r - y*y);
    addCircle(Array.from({ length: 96 }, (_, i) => {
      const a = i / 96 * Math.PI * 2;
      return new THREE.Vector3(ring * Math.cos(a), y, ring * Math.sin(a));
    }));
  }
  for (let lon = 0; lon < 180; lon += 20) {
    const a = lon * Math.PI / 180;
    addCircle(Array.from({ length: 96 }, (_, i) => {
      const t = i / 96 * Math.PI * 2;
      return new THREE.Vector3(r * Math.cos(t) * Math.cos(a), r * Math.sin(t),
        r * Math.cos(t) * Math.sin(a));
    }));
  }
  group.visible = false;
  return group;
}

export function createEventHorizon() {
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(1.24, 48, 32),
    new THREE.MeshBasicMaterial({ color: 0x030917 }));
  sphere.visible = false;
  return sphere;
}

function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(170,210,255,0.7)');
  gradient.addColorStop(0.35, 'rgba(65,125,220,0.3)');
  gradient.addColorStop(1, 'rgba(30,65,145,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

// A soft, layered noise field gives the background a cloudy nebula texture.
function nebulaTexture() {
  const canvas = document.createElement('canvas');
  const size = 256;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(size, size);
  const hash = (x, y) => {
    const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  function noise(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y);
    let u = x - ix, v = y - iy;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    return (hash(ix, iy) * (1-u) + hash(ix+1, iy) * u) * (1-v)
      + (hash(ix, iy+1) * (1-u) + hash(ix+1, iy+1) * u) * v;
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x / size - 0.5) * 2, v = (y / size - 0.5) * 2;
    const mask = Math.max(0, 1 - u*u - v*v);
    let n = 0, amplitude = 0.55, frequency = 3;
    for (let octave = 0; octave < 5; octave++) {
      n += amplitude * noise((u+3) * frequency, (v+3) * frequency);
      frequency *= 2; amplitude *= 0.48;
    }
    const i = (y * size + x) * 4;
    image.data[i] = 25 + n * 55;
    image.data[i+1] = 55 + n * 95;
    image.data[i+2] = 105 + n * 125;
    image.data[i+3] = 255 * mask * mask * Math.max(0, n - 0.18);
  }
  ctx.putImageData(image, 0, 0);
  return new THREE.CanvasTexture(canvas);
}

export function createBackdrop() {
  const group = new THREE.Group(), random = seededRandom(99);
  const positions = [];
  for (let i = 0; i < 4500; i++) {
    positions.push((random() - 0.5) * 80, (random() - 0.5) * 46, -12 - random() * 35);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  group.add(new THREE.Points(geometry, new THREE.PointsMaterial({
    color: 0x92b7e7, size: 0.038, transparent: true, opacity: 0.75, depthWrite: false
  })));
  const texture = nebulaTexture();
  for (let i = 0; i < 9; i++) {
    const cloud = new THREE.Sprite(new THREE.SpriteMaterial({
      map: texture, color: i % 3 ? 0x8bbcff : 0xadd5ff,
      transparent: true, opacity: 0.42 + random() * 0.24,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    cloud.position.set((random() - 0.5) * 25, (random() - 0.5) * 14, -8 - random() * 10);
    cloud.scale.set(12 + random() * 13, 6 + random() * 8, 1);
    cloud.material.rotation = (random() - 0.5) * 0.8;
    group.add(cloud);
  }
  return group;
}

export function createCoreGlow() {
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), color: 0xb8dcff, transparent: true, opacity: 0.75,
    blending: THREE.AdditiveBlending, depthWrite: false
  }));
  glow.scale.set(3, 3, 1);
  glow.visible = false;
  return glow;
}
