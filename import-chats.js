// Import a ChatGPT export locally using only Node's built-in modules.
import fs from 'node:fs/promises';
import path from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { classify, vectorize, similarity, keywords, clusterNiches, otherTopic } from './src/topics.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const input = process.argv[2];
if (!input) {
  console.error('Usage: node import-chats.js "path/to/chats.zip"');
  process.exit(1);
}

// Read only conversation JSON entries. Other export files are left untouched.
function conversationFiles(zip) {
  let end = -1;
  for (let i = zip.length - 22; i >= Math.max(0, zip.length - 65557); i--) {
    if (zip.readUInt32LE(i) === 0x06054b50) { end = i; break; }
  }
  if (end < 0) throw new Error('ZIP directory not found.');
  const count = zip.readUInt16LE(end + 10);
  let cursor = zip.readUInt32LE(end + 16);
  const files = [];
  for (let n = 0; n < count; n++) {
    if (zip.readUInt32LE(cursor) !== 0x02014b50) throw new Error('Invalid ZIP directory.');
    const method = zip.readUInt16LE(cursor + 10);
    const size = zip.readUInt32LE(cursor + 20);
    const nameLength = zip.readUInt16LE(cursor + 28);
    const extraLength = zip.readUInt16LE(cursor + 30);
    const commentLength = zip.readUInt16LE(cursor + 32);
    const localOffset = zip.readUInt32LE(cursor + 42);
    const name = zip.toString('utf8', cursor + 46, cursor + 46 + nameLength);
    if (/(^|\/)conversations(?:-\d+)?\.json$/i.test(name)) {
      if (zip.readUInt32LE(localOffset) !== 0x04034b50) throw new Error('Invalid ZIP entry.');
      const start = localOffset + 30 + zip.readUInt16LE(localOffset + 26) + zip.readUInt16LE(localOffset + 28);
      const data = zip.subarray(start, start + size);
      if (method !== 0 && method !== 8) throw new Error('Unsupported ZIP compression.');
      files.push({ name, json: JSON.parse((method === 8 ? inflateRawSync(data) : data).toString('utf8')) });
    }
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  return files.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}
function visibleMessages(chat) {
  const mapping = chat.mapping || {};
  let node = chat.current_node, chain = [];
  const seen = new Set();
  while (node && mapping[node] && !seen.has(node)) {
    seen.add(node);
    chain.push(mapping[node]);
    node = mapping[node].parent;
  }
  if (chain.length) chain.reverse();
  else chain = Object.values(mapping).sort((a, b) => (a.message?.create_time || 0) - (b.message?.create_time || 0));
  return chain.flatMap(({ message: m }) => {
    if (!m || !['user', 'assistant'].includes(m.author?.role)) return [];
    if (m.metadata?.is_visually_hidden_from_conversation || m.recipient && m.recipient !== 'all') return [];
    if (m.channel && !['final', 'commentary'].includes(m.channel)) return [];
    if (!['text', 'multimodal_text'].includes(m.content?.content_type)) return [];
    const text = (m.content.parts || []).filter(p => typeof p === 'string').join('\n').trim();
    return text ? [{ role: m.author.role, text, time: m.create_time }] : [];
  });
}
function date(seconds) {
  if (!Number.isFinite(seconds)) return null;
  const d = new Date(seconds * 1000);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
const short = (text, length = 90) => text.replace(/\s+/g, ' ').trim().slice(0, length);
const files = conversationFiles(await fs.readFile(input));
if (!files.length) throw new Error('No conversations JSON found in the ZIP.');
const chats = files.flatMap(file => file.json).filter(chat => chat && chat.mapping).map(chat => {
  const turns = [];
  for (const msg of visibleMessages(chat)) {
    if (msg.role === 'user') turns.push({ text: msg.text, reply: '', date: date(msg.time) });
    else if (turns.length) turns.at(-1).reply += (turns.at(-1).reply ? '\n\n' : '') + msg.text;
  }
  const title = String(chat.title || 'Untitled conversation');
  const topic = classify(title, turns.map(t => t.text));
  return { title, turns, topic, date: date(chat.create_time) };
});
const vectors = vectorize(chats.map(c => c.title + ' ' + c.turns.map(t => t.text).join(' ')));
const unknown = chats.map((c, i) => c.topic.name === otherTopic.name ? i : -1).filter(i => i >= 0);
const niches = clusterNiches(unknown.map(i => vectors[i]), 8);
unknown.forEach((chatIndex, i) => { chats[chatIndex].topic = niches[i]; });
const records = [], edges = [], hubs = [], topicDetails = new Map();
function rememberTopic(topic) { topicDetails.set(topic.name, topic.color); }
chats.forEach((chat, chatId) => {
  rememberTopic(chat.topic);
  const tags = keywords(vectors[chatId]);
  const hub = records.length;
  hubs.push(hub);
  records.push({ id: hub + 1, chatId, kind: 'chat', category: chat.topic.name,
    title: chat.title, text: chat.turns[0]?.text || '', date: chat.date, tags,
    promptCount: chat.turns.length });
  const branches = new Map();
  for (const turn of chat.turns) {
    const inferred = classify(short(turn.text, 90), [turn.text]);
    const topic = inferred.name === otherTopic.name ? chat.topic : inferred;
    rememberTopic(topic);
    const branch = branches.get(topic.name) || { count: 0, root: hub };
    branches.set(topic.name, branch);
    const index = records.length;
    records.push({ id: index + 1, chatId, kind: 'prompt', category: topic.name,
      title: short(turn.text), text: turn.text, reply: turn.reply, date: turn.date || chat.date,
      tags, chatTitle: chat.title });
    // Long conversations fan into small topic branches to keep the graph readable.
    if (branch.count % 32 === 0) {
      edges.push({ a: hub, b: index, kind: 'prompt' });
      branch.root = index;
    } else edges.push({ a: branch.root, b: index, kind: 'prompt' });
    branch.count++;
  }
});
const pairs = new Set();
function connect(a, b, kind) {
  if (a === b) return;
  const key = [Math.min(a,b), Math.max(a,b)].join(':');
  if (!pairs.has(key)) { pairs.add(key); edges.push({ a, b, kind }); }
}
chats.forEach((chat, i) => {
  const ranked = chats.map((_, j) => ({ j, score: j === i ? -1 : similarity(vectors[i], vectors[j]) }))
    .filter(x => x.j !== i).sort((a, b) => b.score - a.score);
  for (const { j, score } of ranked.slice(0, 3)) {
    if (score >= 0.12) connect(hubs[i], hubs[j], 'similar');
  }
  const peer = ranked.find(x => chats[x.j].topic.name === chat.topic.name);
  if (peer) connect(hubs[i], hubs[peer.j], 'topic');
});
const topics = [...topicDetails].map(([name, color]) => ({ name, color }));
for (const topic of topics) {
  topic.chats = new Set(records.filter(r => r.category === topic.name).map(r => r.chatId)).size;
  topic.records = records.filter(r => r.category === topic.name).length;
}
topics.sort((a, b) => b.chats - a.chats);
const output = { mode: 'personal', topics, records, edges, chatCount: chats.length };
await fs.mkdir(path.join(root, 'local'), { recursive: true });
await fs.writeFile(path.join(root, 'local', 'memories.json'), JSON.stringify(output), 'utf8');
console.log(`Imported ${chats.length} conversations and ${records.length} memory nodes into local/memories.json.`);
