import * as THREE from 'three';
import { seededRandom } from './data.js';

// Lay out topic neighborhoods, conversation hubs and their prompt stars.
export function createKnowledgeShape(records, topics, count) {
  const random = seededRandom(414);
  const positions = new Float32Array(count * 3), colors = new Float32Array(count * 3);
  const anchors = topics.map((topic, i) => {
    const radius = 5.05 * Math.sqrt((i + 0.65) / topics.length);
    const angle = i * 2.399963;
    return { name: topic.name, color: topic.color, position: new THREE.Vector3(
      radius * Math.cos(angle), radius * Math.sin(angle) * 0.67,
      -radius * Math.sin(angle) * 0.32
    ) };
  });
  const anchorByName = new Map(anchors.map(a => [a.name, a]));
  const colorByName = new Map(topics.map(t => [t.name, new THREE.Color(t.color)]));
  const hubs = new Map(), topicHubIndex = new Map(), promptGroups = new Map();
  const hubTotals = new Map();
  for (const r of records) if (r.kind === 'chat') hubTotals.set(r.category, (hubTotals.get(r.category) || 0) + 1);
  const groupKey = r => r.chatId + ':' + r.category;
  for (const r of records) if (r.kind === 'prompt') {
    const key = groupKey(r);
    promptGroups.set(key, { total: (promptGroups.get(key)?.total || 0) + 1, next: 0 });
  }
  function put(i, x, y, z, color, brightness) {
    positions.set([x, y, z], i * 3);
    colors.set([color.r * brightness, color.g * brightness, color.b * brightness], i * 3);
  }
  records.forEach((r, i) => {
    const anchor = anchorByName.get(r.category)?.position || new THREE.Vector3();
    const color = colorByName.get(r.category) || new THREE.Color(0x82b9ff);
    if (r.kind === 'chat') {
      const n = topicHubIndex.get(r.category) || 0;
      topicHubIndex.set(r.category, n + 1);
      const angle = n * 2.399963;
      const radius = 0.83 * Math.sqrt((n + 0.4) / (hubTotals.get(r.category) || 1));
      const p = anchor.clone().add(new THREE.Vector3(
        radius * Math.cos(angle), radius * Math.sin(angle) * 0.7, (random() - 0.5) * 0.65));
      hubs.set(r.chatId, { position: p, category: r.category });
      put(i, p.x, p.y, p.z, color.clone().lerp(new THREE.Color(0xffffff), 0.4), 1.2);
    } else {
      const hub = hubs.get(r.chatId);
      const center = hub?.category === r.category ? hub.position : anchor.clone().add(
        new THREE.Vector3(Math.cos(r.chatId * 2.399963) * 0.55,
          Math.sin(r.chatId * 2.399963) * 0.4, 0));
      const block = promptGroups.get(groupKey(r));
      const n = block ? block.next++ : 0;
      const branch = Math.floor(n / 32), within = n % 32;
      const branches = Math.ceil((block?.total || 1) / 32);
      const branchAngle = branch * 2.399963;
      const branchRadius = branches > 1 ? 0.3 + 1.9 * Math.sqrt(branch / (branches - 1)) : 0.22;
      const angle = within * 2.399963 + random() * 0.25;
      const radius = within === 0 ? 0 : 0.055 * Math.sqrt(within);
      put(i, center.x + Math.cos(branchAngle) * branchRadius + Math.cos(angle) * radius,
        center.y + Math.sin(branchAngle) * branchRadius * 0.7 + Math.sin(angle) * radius * 0.7,
        center.z + (random() - 0.5) * 0.3, color, 0.55 + random() * 0.65);
    }
  });
  // Decorative dust fills the scene without pretending to be a chat.
  const dust = new THREE.Color(0x75a9e8);
  for (let i = records.length; i < count; i++) {
    const anchor = anchors[Math.floor(random() * anchors.length)]?.position || new THREE.Vector3();
    const a = random() * Math.PI * 2, r = Math.pow(random(), 0.65) * (0.35 + random() * 1.6);
    put(i, anchor.x + Math.cos(a) * r, anchor.y + Math.sin(a) * r * 0.6,
      anchor.z + (random() - 0.5) * 1.3, dust, 0.12 + random() * 0.35);
  }
  return { positions, colors, anchors };
}

// Morton order places nearby particles near one another in the target form.
// This keeps many graph strings local as the same memory nodes move.
function spatialOrder(positions, count) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i++) {
    const axis = i % 3;
    min[axis] = Math.min(min[axis], positions[i]);
    max[axis] = Math.max(max[axis], positions[i]);
  }
  const codes = new Uint32Array(count);
  for (let i = 0; i < count; i++) {
    const xyz = [0, 1, 2].map(axis => Math.floor(1023 * (positions[i*3+axis] - min[axis]) /
      (max[axis] - min[axis] || 1)));
    let code = 0;
    for (let bit = 0; bit < 10; bit++) for (let axis = 0; axis < 3; axis++) {
      code |= ((xyz[axis] >> bit) & 1) << (bit * 3 + axis);
    }
    codes[i] = code;
  }
  return Array.from({ length: count }, (_, i) => i).sort((a, b) => codes[a] - codes[b]);
}

export function alignShapes(shapes, reference, count) {
  const destination = spatialOrder(reference.positions, count);
  for (const shape of Object.values(shapes)) {
    const source = spatialOrder(shape.positions, count);
    for (const key of ['positions', 'colors']) {
      const original = shape[key], aligned = new Float32Array(original.length);
      source.forEach((from, i) => aligned.set(original.subarray(from*3, from*3+3), destination[i]*3));
      shape[key] = aligned;
    }
  }
}
