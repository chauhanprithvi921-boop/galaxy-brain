// Local, deterministic topic suggestions. No chat text leaves the computer.
export const topicGroups = [
  { name: 'AI & models', color: '#ba91ff', words: 'ai artificial intelligence llm gpt claude codex chatbot model models neural machine learning prompt agents agent openai' },
  { name: 'Web & interfaces', color: '#59bbff', words: 'html css javascript typescript react three.js website web frontend ui ux browser dashboard nextjs tailwind' },
  { name: 'Programming', color: '#50e3c2', words: 'code coding programming python java cpp csharp function algorithm algorithms debug compiler developer software git github vscode node' },
  { name: 'Data & analytics', color: '#65e0ff', words: 'data dataset sql database analytics analysis statistics regression pandas excel visualization' },
  { name: 'Science & math', color: '#ffd477', words: 'math mathematics physics chemistry biology equation calculus geometry algebra quantum science space astronomy' },
  { name: 'Study & exams', color: '#ff9d68', words: 'study exam exams syllabus notes revision homework assignment semester college school learn learning education test marks' },
  { name: 'Design & media', color: '#ff83b8', words: 'design image video animation visual graphics art render blender figma photoshop logo 3d creative music' },
  { name: 'Writing & language', color: '#dba1ff', words: 'write writing essay email letter grammar translate translation language poem story resume cover' },
  { name: 'Career & work', color: '#84a8ff', words: 'career job interview internship work workplace cv portfolio recruitment professional company' },
  { name: 'Business & finance', color: '#a9e578', words: 'business finance money budget investment stock market revenue startup marketing sales tax profit' },
  { name: 'Health & wellbeing', color: '#ff8b91', words: 'health fitness exercise sleep diet nutrition medical wellness gym workout wellbeing' },
  { name: 'Devices & tools', color: '#9ed4df', words: 'laptop computer windows android phone hardware device software install setup terminal settings' },
  { name: 'Games & hobbies', color: '#f3a3e1', words: 'game gaming minecraft play hobby hobbies chess sports entertainment' },
  { name: 'Life & planning', color: '#c9bb91', words: 'life personal plan schedule travel relationship family routine goals daily advice' }
];
export const otherTopic = { name: 'Other topics', color: '#9baed4' };

const stop = new Set(('the and for that this with from have has had are was were will would could should can you your yours ' +
  'what when where which who why how about into then than them they their there here just also some more most ' +
  'like want need make made give get use using used create explain tell show help please thanks thank really ' +
  'not but all any one two three my our me it its is in on at to of a an as by if or we i do does did be ' +
  'been being so for from up out over under after before now new file files chat chats project projects ' +
  'good best better sure something thing things way like yes no hi hello okay ok').split(/\s+/));
export function tokens(text) {
  return (String(text || '').toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}+#.-]{2,}/gu) || [])
    .map(s => s.replace(/[.\-]+$/g, '')).filter(s => s.length >= 3 && !stop.has(s) && !/^\d+$/.test(s));
}

export function classify(title, prompts) {
  const titleWords = new Set(tokens(title));
  const body = new Set(tokens(prompts.join(' ').slice(0, 30000)));
  let best = otherTopic, bestScore = 0;
  for (const group of topicGroups) {
    let score = 0;
    for (const word of group.words.split(' ')) {
      if (titleWords.has(word)) score += 3;
      if (body.has(word)) score += 1;
    }
    if (score > bestScore) { best = group; bestScore = score; }
  }
  return best;
}

export function vectorize(texts) {
  const counts = texts.map(text => {
    const map = new Map();
    for (const word of tokens(text)) map.set(word, (map.get(word) || 0) + 1);
    return map;
  });
  const df = new Map();
  for (const map of counts) for (const word of map.keys()) df.set(word, (df.get(word) || 0) + 1);
  return counts.map(map => {
    const vector = new Map();
    let norm = 0;
    for (const [word, n] of map) {
      const weight = (1 + Math.log(n)) * (1 + Math.log((texts.length + 1) / (df.get(word) + 1)));
      vector.set(word, weight); norm += weight * weight;
    }
    norm = Math.sqrt(norm) || 1;
    for (const [word, weight] of vector) vector.set(word, weight / norm);
    return vector;
  });
}
export function similarity(a, b) {
  let dot = 0;
  for (const [word, weight] of a) dot += weight * (b.get(word) || 0);
  return dot;
}
export function keywords(vector) {
  return [...vector].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([word]) => word);
}

// Split uncategorized conversations into small, locally inferred niches.
export function clusterNiches(vectors, k) {
  if (!vectors.length) return [];
  k = Math.min(k, vectors.length);
  const centers = [new Map(vectors[0])];
  while (centers.length < k) {
    let best = 0, distance = Infinity;
    vectors.forEach((v, i) => {
      const nearest = Math.max(...centers.map(c => similarity(v, c)));
      if (nearest < distance) { distance = nearest; best = i; }
    });
    centers.push(new Map(vectors[best]));
  }
  let assignments = [];
  for (let round = 0; round < 14; round++) {
    assignments = vectors.map(v => {
      let best = 0, score = -1;
      centers.forEach((c, i) => {
        const s = similarity(v, c);
        if (s > score) { best = i; score = s; }
      });
      return best;
    });
    const sums = Array.from({ length: k }, () => new Map());
    vectors.forEach((v, i) => {
      const sum = sums[assignments[i]];
      for (const [word, weight] of v) sum.set(word, (sum.get(word) || 0) + weight);
    });
    sums.forEach((sum, i) => {
      const norm = Math.sqrt([...sum.values()].reduce((a, b) => a + b*b, 0));
      if (norm) centers[i] = new Map([...sum].map(([word, weight]) => [word, weight/norm]));
    });
  }
  const hues = ['#ef91d4','#7aabff','#6be0cc','#f4ba77','#b69aff','#86d2f5','#e7a28b','#b8d980'];
  const names = new Set();
  const groups = centers.map((c, i) => {
    const words = keywords(c).slice(0, 2);
    let name = words.map(w => w[0].toUpperCase() + w.slice(1)).join(' / ') || 'Unsorted';
    if (names.has(name)) name += ' ' + (i + 1);
    names.add(name);
    return { name, color: hues[i % hues.length] };
  });
  return assignments.map(i => groups[i]);
}
