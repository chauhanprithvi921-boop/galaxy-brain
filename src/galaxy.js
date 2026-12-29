import * as THREE from 'three';
import { categories, seededRandom } from './data.js';

// A single Points object draws thousands of stars in one draw call.
const vertexShader = `
  attribute float aSize;
  attribute float aActive;
  attribute vec3 aColor;
  varying vec3 vColor;
  varying float vActive;
  uniform float uPixelRatio;
  void main() {
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * view;
    gl_PointSize = clamp(aSize * uPixelRatio * 19.0 / -view.z, 1.0, 38.0);
    vColor = aColor;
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
    float core = 1.0 - smoothstep(0.0, 0.28, d);
    float strength = (glow + core) * mix(0.055, 1.0, vActive);
    gl_FragColor = vec4(mix(vColor, vec3(1.0), core * 0.65), strength);
  }
`;

export function createGalaxy(records, pixelRatio) {
  const random = seededRandom(73);
  const positions = new Float32Array(records.length * 3);
  const colors = new Float32Array(records.length * 3);
  const sizes = new Float32Array(records.length);
  const active = new Float32Array(records.length).fill(1);
  const palette = categories.map(c => new THREE.Color(c.color));
  for (let i = 0; i < records.length; i++) {
    // Three curved arms, a dense center, and a thin vertical disk.
    const core = i % 5 === 0;
    const radius = core ? Math.pow(random(), 0.7) * 1.9 : Math.pow(random(), 0.72) * 8;
    const arm = (i % 3) * Math.PI * 2 / 3;
    const angle = core ? random() * Math.PI * 2
      : arm + radius * 0.68 + (random() - 0.5) * (0.5 + radius * 0.075);
    const spread = (random() - 0.5) * 0.32;
    positions.set([
      Math.cos(angle) * radius + spread,
      (random() - 0.5) * (0.22 + 1.25 * Math.exp(-radius * 0.7)),
      Math.sin(angle) * radius + spread
    ], i * 3);
    const categoryIndex = categories.findIndex(c => c.name === records[i].category);
    palette[Math.max(0, categoryIndex)].toArray(colors, i * 3);
    sizes[i] = 3.2 + random() * 4.2 + (random() > 0.985 ? 6 : 0);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aActive', new THREE.BufferAttribute(active, 1));
  const material = new THREE.ShaderMaterial({
    vertexShader, fragmentShader,
    uniforms: { uPixelRatio: { value: pixelRatio } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  });
  const points = new THREE.Points(geometry, material);
  return { points, geometry, material, active };
}

// A soft light at the center adds a luminous galactic core.
export function createCoreGlow() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(235,244,255,0.85)');
  gradient.addColorStop(0.13, 'rgba(145,178,255,0.38)');
  gradient.addColorStop(0.4, 'rgba(108,98,255,0.13)');
  gradient.addColorStop(1, 'rgba(72,67,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const material = new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(canvas), transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const glow = new THREE.Sprite(material);
  glow.scale.set(3.8, 3.8, 1);
  return glow;
}

// Decorative background stars have no associated records.
export function createBackdrop() {
  const random = seededRandom(99);
  const positions = [];
  for (let i = 0; i < 1800; i++) {
    positions.push((random() - 0.5) * 75, (random() - 0.5) * 45, (random() - 0.5) * 65);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return new THREE.Points(geometry, new THREE.PointsMaterial({
    color: 0x819bdb, size: 0.035, transparent: true, opacity: 0.65, depthWrite: false
  }));
}
