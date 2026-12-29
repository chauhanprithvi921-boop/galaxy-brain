import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { categories, createRecords } from './data.js';
import { createGalaxy, createBackdrop, createCoreGlow } from './galaxy.js';

const $ = id => document.getElementById(id);
const records = createRecords();
const stage = $('stage');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 150);
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
} catch {
  $('error').hidden = false;
  $('error').textContent = 'WebGL is unavailable. Try a browser with 3D graphics enabled.';
  throw new Error('WebGL unavailable');
}
const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
renderer.setPixelRatio(pixelRatio);
renderer.setClearColor(0x000000, 0);
stage.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 9;
controls.maxDistance = 65;
const galaxy = createGalaxy(records, pixelRatio);
const group = new THREE.Group();
group.add(galaxy.points);
group.add(createCoreGlow());
scene.add(group);
scene.add(createBackdrop());

// A small ring marks the selected record as the galaxy rotates.
const ring = new THREE.Mesh(
  new THREE.RingGeometry(0.12, 0.145, 48),
  new THREE.MeshBasicMaterial({ color: 0xd4e3ff, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthTest: false })
);
ring.visible = false;
ring.renderOrder = 10;
scene.add(ring);
let selected = -1;
let category = 'All';
let matches = records.map((_, i) => i);
let spinning = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function updateSpinButton() {
  $('spin').textContent = spinning ? 'Pause rotation' : 'Resume rotation';
  $('spin').setAttribute('aria-pressed', String(spinning));
}
function resetView() {
  const mobile = window.innerWidth <= 700;
  const distance = mobile ? Math.max(22, 17 / (2 * Math.tan(26 * Math.PI / 180) * camera.aspect)) : 21;
  camera.position.set(0, distance * 0.53, distance * 0.85);
  controls.target.set(0, 0, 0);
  controls.update();
  group.position.x = mobile ? 0 : 2.2;
  group.rotation.y = 0;
}
function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  resetView();
}
window.addEventListener('resize', resize);
resize();

function showCard(index) {
  selected = index;
  const record = records[index];
  $('card-meta').textContent = record.category + ' / MEMORY ' + String(record.id).padStart(5, '0');
  $('card-title').textContent = record.title;
  $('card-text').textContent = record.text;
  $('card').hidden = false;
  ring.visible = true;
}
function closeCard() {
  selected = -1;
  $('card').hidden = true;
  ring.visible = false;
}
$('close').addEventListener('click', closeCard);
$('browse').addEventListener('click', () => {
  const expanded = document.querySelector('.panel').classList.toggle('expanded');
  $('browse').setAttribute('aria-expanded', String(expanded));
  $('browse').textContent = expanded ? 'Hide matches' : 'Browse matches';
});
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeCard(); });

function updateFilters() {
  const query = $('search').value.trim().toLowerCase();
  matches = [];
  records.forEach((record, i) => {
    const match = (category === 'All' || record.category === category) &&
      (record.title + ' ' + record.text + ' ' + record.category).toLowerCase().includes(query);
    galaxy.active[i] = match ? 1 : 0;
    if (match) matches.push(i);
  });
  galaxy.geometry.attributes.aActive.needsUpdate = true;
  $('visible').textContent = matches.length.toLocaleString();
  if (selected !== -1 && !galaxy.active[selected]) closeCard();
  $('results').replaceChildren();
  for (const i of matches.slice(0, 6)) {
    const button = document.createElement('button');
    button.className = 'result';
    button.textContent = records[i].title;
    const detail = document.createElement('small');
    detail.textContent = records[i].category;
    button.append(detail);
    button.addEventListener('click', () => showCard(i));
    $('results').append(button);
  }
  if (!matches.length) $('results').textContent = 'No matching memories.';
}
function makeFilters() {
  for (const item of [{ name: 'All' }, ...categories]) {
    const button = document.createElement('button');
    if (item.color) {
      const dot = document.createElement('span');
      dot.className = 'dot';
      dot.style.background = item.color;
      button.append(dot);
    }
    button.append(item.name);
    button.dataset.category = item.name;
    button.setAttribute('aria-pressed', String(item.name === category));
    button.addEventListener('click', () => {
      category = item.name;
      for (const other of $('filters').children) {
        other.setAttribute('aria-pressed', String(other.dataset.category === category));
      }
      updateFilters();
    });
    $('filters').append(button);
  }
}
$('search').addEventListener('input', updateFilters);
$('total').textContent = records.length.toLocaleString();
makeFilters();
updateFilters();
$('spin').addEventListener('click', () => { spinning = !spinning; updateSpinButton(); });
$('reset').addEventListener('click', resetView);
updateSpinButton();

// Project stars to the screen on a click and choose the closest visible one.
// This avoids creating a separate mesh for every record.
const projected = new THREE.Vector3();
const world = new THREE.Vector3();
const positions = galaxy.geometry.attributes.position;
let pointerStart = null;
renderer.domElement.addEventListener('pointerdown', event => {
  if (event.isPrimary) pointerStart = [event.clientX, event.clientY];
});
renderer.domElement.addEventListener('pointerup', event => {
  if (!event.isPrimary || !pointerStart) return;
  const movement = Math.hypot(event.clientX - pointerStart[0], event.clientY - pointerStart[1]);
  pointerStart = null;
  if (movement > 5) return;
  const rect = renderer.domElement.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  group.updateMatrixWorld(true);
  camera.updateMatrixWorld();
  let best = -1;
  let distance = event.pointerType === 'touch' ? 22 : 12;
  for (const i of matches) {
    projected.fromBufferAttribute(positions, i).applyMatrix4(galaxy.points.matrixWorld).project(camera);
    if (projected.z < -1 || projected.z > 1) continue;
    const dx = (projected.x + 1) * rect.width / 2 - x;
    const dy = (1 - projected.y) * rect.height / 2 - y;
    const d = Math.hypot(dx, dy);
    if (d < distance) { distance = d; best = i; }
  }
  if (best >= 0) showCard(best);
});
renderer.domElement.addEventListener('pointercancel', () => { pointerStart = null; });

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (spinning) group.rotation.y += dt * 0.055;
  controls.update();
  if (selected >= 0) {
    group.updateMatrixWorld(true);
    world.fromBufferAttribute(positions, selected).applyMatrix4(galaxy.points.matrixWorld);
    ring.position.copy(world);
    ring.quaternion.copy(camera.quaternion);
  }
  renderer.render(scene, camera);
}
animate();
