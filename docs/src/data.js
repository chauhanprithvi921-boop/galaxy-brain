// Deterministic demo records. Replace this function with your own imported data.
export const categories = [
  { name: 'Claude', color: '#a78bfa' },
  { name: 'Codex', color: '#69a9ff' },
  { name: 'Antigravity', color: '#e0eeff' },
  { name: 'Files', color: '#6ce5ed' }
];

export function seededRandom(seed = 42) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const topics = ['Dashboard', 'Study notes', 'Portfolio', 'Game prototype',
  'Data chart', 'Reading list', 'Physics demo', 'Design system', 'Space scene'];
const tasks = ['Plan the structure', 'Refine the layout', 'Explain the approach',
  'Add an example', 'Improve the animation', 'Review the result'];

export function createRecords(count = 12000) {
  return Array.from({ length: count }, (_, i) => {
    const category = categories[i % categories.length].name;
    const topic = topics[Math.floor(i / 4) % topics.length];
    const task = tasks[Math.floor(i / (4 * topics.length)) % tasks.length];
    const isFile = category === 'Files';
    return {
      id: i + 1,
      category,
      title: isFile ? topic.toLowerCase().replaceAll(' ', '-') + '-' + (i + 1) + '.js'
        : topic + ' · ' + task + ' #' + (i + 1),
      text: isFile ? 'Example file associated with the ' + topic.toLowerCase() + ' project.'
        : task + ' for the ' + topic.toLowerCase() + ' project. This is a sample prompt.'
    };
  });
}
