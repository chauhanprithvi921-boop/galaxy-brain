import * as THREE from 'three';
import { createDemoAtlas } from './data.js';
import { topicTone } from './theme.js';
import { createMorphCloud, createBackdrop, createCoreGlow, createEventHorizon, createEarthSurface } from './galaxy.js';

const forms = [
  { id: 'brain', name: 'Brain' },
  { id: 'blackhole', name: 'Black hole' },
  { id: 'galaxy', name: 'Galaxy' },
  { id: 'dna', name: 'DNA' },
  { id: 'earth', name: 'Earth' }
];
const host = document.getElementById('hero-canvas');
const art = document.getElementById('hero-art');
const label = document.getElementById('hero-form');
const number = document.getElementById('form-number');
const buttons = document.getElementById('hero-forms');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let index = 0, sinceChange = 0, manualUntil = 0;

function selectForm(next, cloud, manual = false) {
  index = next;
  sinceChange = 0;
  if (manual) manualUntil = performance.now() + 16000;
  cloud?.changeShape(forms[index].id, reduced);
  label.textContent = forms[index].name;
  number.textContent = String(index + 1).padStart(2, '0') + ' / 05';
  [...buttons.children].forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
}

function start() {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
  renderer.setClearColor(0x000000, 0);
  host.append(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(43, 1, 0.1, 150);
  camera.position.set(0, 1.2, 16.5);
  camera.lookAt(0, 0, 0);
  const atlas = createDemoAtlas();
  atlas.topics = atlas.topics.map((topic, i) => ({ ...topic, color: topicTone(i) }));
  const cloud = createMorphCloud(atlas, renderer.getPixelRatio());
  const group = new THREE.Group();
  const horizon = createEventHorizon(), earth = createEarthSurface(), glow = createCoreGlow();
  group.add(cloud.points, cloud.lines, cloud.focusLines, cloud.trails, horizon, earth, glow);
  scene.add(group, createBackdrop());
  cloud.changeShape(forms[0].id, true);
  forms.forEach((form, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', 'Preview ' + form.name);
    button.addEventListener('click', () => selectForm(i, cloud, true));
    buttons.append(button);
  });
  selectForm(0, cloud);
  function resize() {
    const width = host.clientWidth, height = host.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  let pointerX = 0, pointerY = 0, visible = true, last = 0;
  const visibility = new IntersectionObserver(entries => { visible = entries[0].isIntersecting; });
  visibility.observe(art);
  window.addEventListener('pointermove', event => {
    pointerX = (event.clientX / innerWidth - 0.5) * 0.2;
    pointerY = (event.clientY / innerHeight - 0.5) * 0.12;
  }, { passive: true });
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
    last = now;
    if (!visible || document.hidden) return;
    sinceChange += dt;
    if (!reduced && sinceChange > 7 && now > manualUntil) selectForm((index + 1) % forms.length, cloud);
    cloud.update(dt);
    const time = now / 1000;
    group.rotation.x = 0.1 + (reduced ? 0 : Math.sin(time * 0.22) * 0.05 + pointerY);
    group.rotation.y = 0.18 + (reduced ? 0 : Math.sin(time * 0.2) * 0.16 + pointerX);
    group.rotation.z = reduced ? 0 : Math.sin(time * 0.13) * 0.025;
    horizon.visible = forms[index].id === 'blackhole' && cloud.isSettled();
    earth.visible = forms[index].id === 'earth' && cloud.isSettled();
    glow.visible = forms[index].id === 'galaxy' && cloud.isSettled();
    renderer.render(scene, camera);
  }
  art.classList.add('ready');
  requestAnimationFrame(frame);
}

try { start(); }
catch (error) {
  console.warn('3D preview unavailable', error);
  art.classList.remove('ready');
  document.querySelector('.form-indicator').hidden = true;
}
