// A seeded generator makes the visual layout repeatable on each visit.
export function seededRandom(seed = 42) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Public fallback. The local server can supply a private imported atlas instead.
export function createDemoAtlas() {
  const topics = [
    { name: 'AI & models', color: '#ba91ff' },
    { name: 'Web & interfaces', color: '#59bbff' },
    { name: 'Science & math', color: '#ffd477' },
    { name: 'Design & media', color: '#ff83b8' },
    { name: 'Study & exams', color: '#50e3c2' }
  ];
  const records = [], edges = [], hubs = [];
  for (let chatId = 0; chatId < 15; chatId++) {
    const topic = topics[chatId % topics.length];
    const hub = records.length;
    hubs.push(hub);
    records.push({ id: hub+1, chatId, kind: 'chat', category: topic.name,
      title: topic.name + ' example ' + (chatId+1), text: 'A fictional sample conversation.',
      tags: [topic.name], promptCount: 6 });
    for (let n = 0; n < 6; n++) {
      const i = records.length;
      records.push({ id: i+1, chatId, kind: 'prompt', category: topic.name,
        title: 'Sample question ' + (n+1), text: 'Explore an example about ' + topic.name + '.',
        reply: 'This is a fictional sample response.', tags: [topic.name] });
      edges.push({ a: hub, b: i, kind: 'prompt' });
    }
    if (chatId >= topics.length) edges.push({ a: hubs[chatId-topics.length], b: hub, kind: 'topic' });
  }
  for (const topic of topics) {
    topic.chats = records.filter(r => r.category === topic.name && r.kind === 'chat').length;
    topic.records = records.filter(r => r.category === topic.name).length;
  }
  return { mode: 'sample', topics, records, edges, chatCount: hubs.length };
}
