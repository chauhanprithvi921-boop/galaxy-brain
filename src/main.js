import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createDemoAtlas } from './data.js';
import { topicTone } from './theme.js';
import { forms as shapeForms } from './shapes.js';
import { createMorphCloud, createBackdrop, createCoreGlow, createEarthSurface, createEventHorizon } from './galaxy.js';

const $ = id => document.getElementById(id);
let atlas;
try {
  const response = await fetch(new URL('../atlas-data.json', import.meta.url), { cache: 'no-store' });
  const data = await response.json();
  atlas = data.mode === 'personal' && Array.isArray(data.records) ? data : createDemoAtlas();
} catch { atlas = createDemoAtlas(); }
const { records, edges } = atlas;
const topics = atlas.topics.map((topic, i) => ({ ...topic, color: topicTone(i) }));
const personal = atlas.mode === 'personal';
if (!personal) {
  document.querySelector('label[for="search"]').textContent = 'Search sample memories';
  document.querySelector('.intro').textContent = 'Explore the sample topics and conversations behind the stars.';
}
const forms = [
  { id: 'knowledge', label: 'Niches', description: 'Blue neighborhoods group related conversations and their prompts.' },
  ...shapeForms
];
const topicByName = new Map(topics.map(t => [t.name, t]));
const hubs = new Map(), prompts = new Map();
records.forEach((r, i) => {
  if (r.kind === 'chat') hubs.set(r.chatId, i);
  else {
    if (!prompts.has(r.chatId)) prompts.set(r.chatId, []);
    prompts.get(r.chatId).push(i);
  }
});
const related = new Map();
for (const e of edges.filter(e => e.kind !== 'prompt')) {
  if (!related.has(e.a)) related.set(e.a, []);
  if (!related.has(e.b)) related.set(e.b, []);
  related.get(e.a).push({ index: e.b, kind: e.kind });
  related.get(e.b).push({ index: e.a, kind: e.kind });
}

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 150);
let renderer;
try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true }); }
catch {
  $('error').hidden = false;
  $('error').textContent = 'WebGL is unavailable. Try a browser with 3D graphics enabled.';
  throw new Error('WebGL unavailable');
}
const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.7);
renderer.setPixelRatio(pixelRatio);
renderer.setClearColor(0x000000, 0);
$('stage').appendChild(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 8;
controls.maxDistance = 65;
const cloud = createMorphCloud({ ...atlas, topics }, pixelRatio);
const group = new THREE.Group();
group.add(cloud.points, cloud.lines, cloud.focusLines, cloud.trails);
group.scale.setScalar(1.25);
scene.add(group, createBackdrop());
const coreGlow = createCoreGlow(), transitionGlow = createCoreGlow();
const earthSurface = createEarthSurface(), eventHorizon = createEventHorizon();
const transitionHorizon = createEventHorizon();
group.add(coreGlow, transitionGlow, earthSurface, eventHorizon, transitionHorizon);
const ring = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.17, 48),
  new THREE.MeshBasicMaterial({ color: 0xc9e4ff, transparent: true, side: THREE.DoubleSide }));
ring.visible = false;
ring.renderOrder = 10;
scene.add(ring);

let formIndex = 0, topic = 'All', selected = -1, tab = 'topics', limit = 35;
let spinning = !matchMedia('(prefers-reduced-motion: reduce)').matches;
const reducedMotion = !spinning;
let touring = false, tourTime = 0, spinTime = 0, showLinks = true, focus = null, blackHoleMorph = false;
const tourOrder = [0, 1, 5, 2, 4, 3];
const searchText = records.map(r => [r.title, r.text, r.reply, r.category, ...(r.tags || [])].join(' ').toLowerCase());
let matches = records.map((_, i) => i);

function setTour(value) {
  touring = value;
  tourTime = 0;
  $('tour').textContent = touring ? 'Stop tour' : 'Cinematic tour';
  $('tour').setAttribute('aria-pressed', String(touring));
  $('source-status').textContent = personal
    ? (touring ? 'Local · cinematic tour' : 'Private local atlas')
    : (touring ? 'Sample · cinematic tour' : 'Sample atlas');
}
function selectForm(index) {
  blackHoleMorph = forms[index].id === 'blackhole' || forms[formIndex].id === 'blackhole';
  formIndex = index;
  const form = forms[index];
  cloud.changeShape(form.id, reducedMotion);
  $('form-index').textContent = 'FORM ' + String(index + 1).padStart(2, '0') + ' / ' + String(forms.length).padStart(2, '0');
  $('form-name').textContent = form.label;
  $('form-description').textContent = form.description;
  for (const b of $('form-buttons').children) b.setAttribute('aria-pressed', String(Number(b.dataset.index) === index));
  tourTime = 0;
}
forms.forEach((form, i) => {
  const b = document.createElement('button');
  b.textContent = form.label; b.dataset.index = i;
  b.addEventListener('click', () => { setTour(false); selectForm(i); });
  $('form-buttons').append(b);
});
selectForm(0);
setTour(false);
$('tour').addEventListener('click', () => { closeCard(); setTour(!touring); });
$('links').addEventListener('click', () => {
  showLinks = !showLinks; cloud.setLinks(showLinks);
  $('links').textContent = showLinks ? 'Links on' : 'Links off';
  $('links').setAttribute('aria-pressed', String(showLinks));
});
function spinButton() {
  $('spin').textContent = spinning ? 'Pause drift' : 'Resume drift';
  $('spin').setAttribute('aria-pressed', String(spinning));
}
$('spin').addEventListener('click', () => { spinning = !spinning; spinButton(); });
spinButton();

function resetView() {
  focus = null;
  const mobile = innerWidth <= 700;
  const distance = mobile ? Math.max(17, 15 / (2 * Math.tan(26 * Math.PI / 180) * camera.aspect)) : 16;
  camera.position.set(0, distance * 0.1, distance);
  controls.target.set(0, 0, 0);
  controls.update();
  group.position.x = mobile ? 0 : 2.1;
  spinTime = 0;
}
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  resetView();
}
addEventListener('resize', resize);
controls.addEventListener('start', () => { focus = null; });
resize();
$('reset').addEventListener('click', resetView);

function textElement(tag, text, className) {
  const el = document.createElement(tag);
  el.textContent = text;
  if (className) el.className = className;
  return el;
}
function resultButton(index, subtitle) {
  const r = records[index], b = document.createElement('button');
  b.className = 'result';
  b.textContent = r.title || 'Untitled';
  b.append(textElement('small', subtitle || r.category));
  b.addEventListener('click', () => { setTour(false); showCard(index); });
  return b;
}
function closeCard() {
  selected = -1; $('card').hidden = true; ring.visible = false; cloud.setSelected(-1);
}
$('close').addEventListener('click', closeCard);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeCard(); });
function focusStar() {
  if (selected < 0) return;
  group.updateMatrixWorld(true);
  const goal = new THREE.Vector3().fromBufferAttribute(cloud.geometry.attributes.position, selected)
    .applyMatrix4(cloud.points.matrixWorld);
  const offset = camera.position.clone().sub(controls.target).normalize().multiplyScalar(11);
  focus = { from: camera.position.clone(), fromTarget: controls.target.clone(), goal,
    end: goal.clone().add(offset), elapsed: 0 };
  spinning = false; spinButton(); setTour(false);
}
function showCard(index) {
  selected = index;
  cloud.setSelected(index);
  const r = records[index], hub = hubs.get(r.chatId);
  const when = r.date ? new Date(r.date).toLocaleDateString() : 'Date unavailable';
  $('card-meta').textContent = (r.kind === 'chat' ? 'CONVERSATION' : 'PROMPT') + ' / ' + when;
  $('card-title').textContent = r.title;
  $('card-tags').replaceChildren(...[r.category, ...(r.tags || []).slice(0, 4)]
    .map(t => textElement('span', t, 'tag')));
  const body = $('card-body');
  body.replaceChildren();
  const actions = textElement('div', '', 'card-actions');
  const focusButton = textElement('button', 'Focus star');
  focusButton.addEventListener('click', focusStar);
  actions.append(focusButton);
  if (r.kind === 'prompt' && hub !== undefined) {
    const back = textElement('button', 'Open conversation');
    back.addEventListener('click', () => showCard(hub));
    actions.append(back);
  }
  body.append(actions);
  if (r.kind === 'prompt') {
    body.append(textElement('h3', 'YOUR PROMPT'), textElement('p', r.text, 'message-text'));
    if (r.reply) body.append(textElement('h3', 'ASSISTANT RESPONSE'), textElement('p', r.reply, 'message-text'));
  } else {
    const list = prompts.get(r.chatId) || [];
    body.append(textElement('h3', 'PROMPTS · ' + list.length));
    for (const i of list.slice(0, 20)) body.append(resultButton(i, 'Prompt'));
    if (list.length > 20) {
      const more = textElement('button', 'Show all ' + list.length + ' prompts');
      more.addEventListener('click', () => { more.remove(); for (const i of list.slice(20)) body.append(resultButton(i, 'Prompt')); });
      body.append(more);
    }
  }
  const links = related.get(hub) || [];
  if (links.length) {
    body.append(textElement('h3', 'CONNECTED CONVERSATIONS'));
    for (const link of links) body.append(resultButton(link.index, link.kind === 'similar' ? 'Shared terms' : 'Same niche'));
  }
  $('card').hidden = false;
  $('card').scrollTop = 0;
  ring.visible = true;
}

function setTab(value) {
  tab = value; limit = 35;
  $('topic-tab').setAttribute('aria-pressed', String(tab === 'topics'));
  $('memory-tab').setAttribute('aria-pressed', String(tab === 'memories'));
  $('topic-list').hidden = tab !== 'topics';
  $('results').hidden = tab !== 'memories';
  $('list-title').textContent = tab === 'topics' ? 'Topic neighborhoods' : 'Matching memories';
  renderList();
}
function chooseTopic(name) {
  topic = name; $('search').value = ''; setTour(false); closeCard();
  updateFilters(); setTab('memories');
}
function renderList() {
  $('topic-list').replaceChildren();
  for (const t of topics) {
    const b = document.createElement('button'); b.className = 'topic-row';
    const dot = textElement('i', '', 'dot'); dot.style.background = t.color; dot.style.color = t.color;
    b.append(dot, textElement('span', t.name, 'name'), textElement('small', t.chats + ' chats'));
    b.addEventListener('click', () => chooseTopic(t.name));
    $('topic-list').append(b);
  }
  $('results').replaceChildren();
  if (tab === 'memories') {
    for (const i of matches.slice(0, limit)) $('results').append(resultButton(i, records[i].category + ' · ' + records[i].kind));
    if (!matches.length) $('results').append(textElement('p', 'No matching memories.'));
  }
  $('more').hidden = tab !== 'memories' || matches.length <= limit;
  $('clear-filter').hidden = topic === 'All' && !$('search').value.trim();
  if (topic !== 'All') $('list-title').textContent = topic;
}
function updateFilters() {
  const query = $('search').value.trim().toLowerCase();
  matches = [];
  records.forEach((r, i) => {
    const ok = (topic === 'All' || r.category === topic) && searchText[i].includes(query);
    cloud.active[i] = ok ? 1 : 0;
    if (ok) matches.push(i);
  });
  const filtering = topic !== 'All' || !!query;
  for (let i = records.length; i < cloud.active.length; i++) cloud.active[i] = filtering ? 0.12 : 1;
  cloud.geometry.attributes.aActive.needsUpdate = true;
  cloud.setFiltered(filtering);
  if (selected >= 0 && !cloud.active[selected]) closeCard();
  renderList();
}
$('topic-tab').addEventListener('click', () => setTab('topics'));
$('memory-tab').addEventListener('click', () => setTab('memories'));
$('clear-filter').addEventListener('click', () => { topic = 'All'; $('search').value = ''; updateFilters(); });
let searchTimer;
$('search').addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => { tab = 'memories'; updateFilters(); setTab('memories'); }, 120);
});
$('more').addEventListener('click', () => { limit += 35; renderList(); });
$('chat-count').textContent = atlas.chatCount.toLocaleString();
$('star-count').textContent = records.length.toLocaleString();
$('topic-count').textContent = topics.length.toLocaleString();
updateFilters(); setTab('topics');

const labelItems = cloud.anchors.map(anchor => {
  const b = document.createElement('button'); b.className = 'map-label';
  const dot = document.createElement('i'); dot.style.background = anchor.color;
  b.append(dot, document.createTextNode(anchor.name));
  b.style.visibility = 'hidden';
  b.addEventListener('click', () => chooseTopic(anchor.name));
  $('map-labels').append(b);
  return { ...anchor, element: b };
});
const projected = new THREE.Vector3(), world = new THREE.Vector3();
let labelFrame = 0;
function positionLabels() {
  const occupied = [];
  for (const el of document.querySelectorAll('.panel,.forms,.topbar,.toolbar,.card:not([hidden]),.scene-note')) {
    const r = el.getBoundingClientRect(); occupied.push({ l: r.left-5, r: r.right+5, t: r.top-5, b: r.bottom+5 });
  }
  group.updateMatrixWorld(true); camera.updateMatrixWorld();
  for (const item of labelItems) {
    const el = item.element;
    if (formIndex !== 0 || !cloud.isSettled()) { el.style.visibility = 'hidden'; continue; }
    projected.copy(item.position).applyMatrix4(group.matrixWorld).project(camera);
    const x = (projected.x + 1) * innerWidth / 2, y = (1 - projected.y) * innerHeight / 2;
    const w = el.offsetWidth, h = el.offsetHeight;
    const box = { l: x-w/2-4, r: x+w/2+4, t: y-h/2-4, b: y+h/2+4 };
    const overlaps = occupied.some(o => box.l < o.r && box.r > o.l && box.t < o.b && box.b > o.t);
    if (overlaps || box.l < 0 || box.r > innerWidth || box.t < 0 || box.b > innerHeight) {
      el.style.visibility = 'hidden'; continue;
    }
    el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.visibility = 'visible';
    occupied.push(box);
  }
}
let pointerStart = null;
renderer.domElement.addEventListener('pointerdown', e => { if (e.isPrimary) pointerStart = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointercancel', () => { pointerStart = null; });
renderer.domElement.addEventListener('pointerup', e => {
  if (!e.isPrimary || !pointerStart) return;
  const moved = Math.hypot(e.clientX-pointerStart[0], e.clientY-pointerStart[1]);
  pointerStart = null;
  if (moved > 5) return;
  group.updateMatrixWorld(true); camera.updateMatrixWorld();
  let best = -1, distance = e.pointerType === 'touch' ? 22 : 13;
  for (const i of matches) {
    projected.fromBufferAttribute(cloud.geometry.attributes.position, i).applyMatrix4(cloud.points.matrixWorld);
    if (earthSurface.visible && world.copy(projected).sub(group.position).dot(
      projected.clone().subVectors(camera.position, projected)) < 0) continue;
    projected.fromBufferAttribute(cloud.geometry.attributes.position, i).applyMatrix4(cloud.points.matrixWorld).project(camera);
    if (projected.z < -1 || projected.z > 1) continue;
    const d = Math.hypot((projected.x+1)*innerWidth/2-e.clientX, (1-projected.y)*innerHeight/2-e.clientY);
    if (d < distance) { distance = d; best = i; }
  }
  if (best >= 0) { setTour(false); showCard(best); }
});

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const elapsed = clock.getDelta(), dt = Math.min(elapsed, 0.05);
  if (spinning) spinTime += dt;
  if (touring && (tourTime += elapsed) > 6.6) {
    selectForm(tourOrder[(tourOrder.indexOf(formIndex) + 1) % tourOrder.length]);
  }
  cloud.update(elapsed);
  const surge = cloud.getSurge();
  group.rotation.set(0.08 + surge*0.06, 0.22 + Math.sin(spinTime*0.23)*0.22 + surge*0.42,
    Math.sin(spinTime*0.16)*0.045 + surge*0.12);
  const fov = 52 - surge*3;
  if (Math.abs(camera.fov-fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  coreGlow.visible = forms[formIndex].id === 'galaxy' && cloud.isSettled();
  transitionGlow.visible = surge > 0.02; transitionGlow.material.opacity = 0.1*surge;
  transitionGlow.scale.set(7+surge*3, 7+surge*3, 1);
  earthSurface.visible = forms[formIndex].id === 'earth' && cloud.isSettled();
  eventHorizon.visible = forms[formIndex].id === 'blackhole' && cloud.isSettled();
  transitionHorizon.visible = blackHoleMorph && !cloud.isSettled() && surge > 0.42;
  transitionHorizon.scale.setScalar(Math.max(0.001, (surge - 0.42) / 0.58 * 0.85));
  if (focus) {
    focus.elapsed = Math.min(1, focus.elapsed + elapsed / 1.2);
    const t = focus.elapsed**2 * (3 - 2*focus.elapsed);
    camera.position.lerpVectors(focus.from, focus.end, t);
    controls.target.lerpVectors(focus.fromTarget, focus.goal, t);
    if (focus.elapsed === 1) focus = null;
  }
  controls.update();
  if (selected >= 0) {
    group.updateMatrixWorld(true);
    world.fromBufferAttribute(cloud.geometry.attributes.position, selected).applyMatrix4(cloud.points.matrixWorld);
    ring.position.copy(world); ring.quaternion.copy(camera.quaternion);
  }
  if (labelFrame++ % 4 === 0) positionLabels();
  renderer.render(scene, camera);
}
animate();
