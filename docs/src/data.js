// Seeded randomness makes the visual layout repeatable.
export function seededRandom(seed = 42) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Entirely fictional examples for the public site. No imported chats are used.
const subjects = [
  ['AI & models', 'Computing', 'Language models|Neural networks|Model evaluation|Embeddings|AI assistants'],
  ['Programming', 'Computing', 'JavaScript|Python functions|Data structures|Algorithms|Code organization'],
  ['Web & interfaces', 'Computing', 'Responsive layouts|Navigation|Accessible forms|CSS grids|Web components'],
  ['Data & analytics', 'Computing', 'Data cleaning|Charts|Statistics|Dashboards|Data tables'],
  ['Science & math', 'Science', 'Geometry|Calculus|Physics|Probability|Linear algebra'],
  ['Space & astronomy', 'Science', 'Spiral galaxies|Black holes|Planetary orbits|Stars|The solar system'],
  ['Biology', 'Science', 'DNA structure|Cells|Evolution|Ecosystems|Human anatomy'],
  ['Study & exams', 'Learning', 'Revision plans|Practice questions|Note taking|Study schedules|Exam preparation'],
  ['Writing & language', 'Learning', 'Essay structure|Clear sentences|Story planning|Vocabulary|Editing'],
  ['Research methods', 'Learning', 'Source notes|Research questions|Comparisons|Summaries|Reading plans'],
  ['Design & media', 'Creative', 'Visual hierarchy|Motion design|Color theory|Typography|Image composition'],
  ['3D & animation', 'Creative', 'Particle systems|Camera paths|3D lighting|Mesh shapes|Keyframes'],
  ['Art & illustration', 'Creative', 'Sketching|Perspective|Shapes|Texture|Composition'],
  ['Music & sound', 'Creative', 'Rhythm|Melody|Harmony|Sound texture|Arrangement'],
  ['Business & finance', 'Work', 'Budget planning|Market research|Business models|Pricing|Forecasts'],
  ['Career & work', 'Work', 'Portfolio planning|Interview practice|Project updates|Team notes|Goal setting'],
  ['Product design', 'Work', 'User journeys|Prototypes|Feedback|Feature planning|Design reviews'],
  ['Devices & tools', 'Everyday', 'Workspace setup|Keyboard shortcuts|File organization|Note apps|Displays'],
  ['Games & hobbies', 'Everyday', 'Game mechanics|Puzzle design|Board games|Hobby planning|Game worlds'],
  ['Life & planning', 'Everyday', 'Weekly routines|Travel planning|Personal goals|Habit tracking|Reading lists']
];

const prompts = [
  ['Introduce {s} for a beginner.', 'Start with the central idea of {s}, then connect it to one familiar example.'],
  ['Make a short learning plan for {s}.', 'Divide {s} into small sessions, with a review after each session.'],
  ['What should I learn first about {s}?', 'Begin with the basic terms and build toward a simple example of {s}.'],
  ['Create a checklist for {s}.', 'Define the goal, list the key steps, and check the result.'],
  ['Give me a practical example of {s}.', 'Choose a small case of {s} and describe its inputs and outcome.'],
  ['Explain {s} in three steps.', 'Introduce the idea, show it in action, then summarize the result.'],
  ['Compare two approaches to {s}.', 'Compare their goals, required effort and possible limitations.'],
  ['Suggest questions to review {s}.', 'Ask what the idea means, how it works, and where it applies.'],
  ['Outline a presentation on {s}.', 'Use an introduction, one worked example, and a closing summary.'],
  ['What mistakes are common when learning {s}?', 'Watch for skipped definitions and examples that hide assumptions.'],
  ['Write a short summary of {s}.', 'Summarize the central idea, an example, and one takeaway.'],
  ['Plan a small project about {s}.', 'Choose a clear outcome and build a small first version.'],
  ['Make flashcards about {s}.', 'Put a key term on each front and a short explanation on the back.'],
  ['Describe a visual diagram for {s}.', 'Place the main idea in the center and connect its parts.'],
  ['How can I practice {s}?', 'Work through a simple example, review it, and try a variation.'],
  ['Give a real-world use for {s}.', 'Identify a situation where {s} helps explain or organize a problem.'],
  ['Break {s} into smaller topics.', 'Separate the foundational ideas, examples, and applications.'],
  ['Prepare review notes on {s}.', 'Record the main terms, a worked example, and open questions.'],
  ['Suggest a follow-up question about {s}.', 'Ask how the idea changes when one assumption changes.'],
  ['Create a final review for {s}.', 'Recap the key ideas and test them with a new example.']
];

export function createDemoAtlas() {
  const topics = subjects.map(([name]) => ({ name }));
  const records = [], edges = [], hubs = [];
  subjects.forEach(([category, domain, list], topicIndex) => {
    list.split('|').forEach((subject, subjectIndex) => {
      const chatId = topicIndex * 5 + subjectIndex;
      const hub = records.length;
      hubs.push(hub);
      const tags = [category, domain, subject];
      records.push({ id: hub + 1, chatId, kind: 'chat', category, title: subject + ' study session',
        text: 'A fictional conversation about ' + subject + '.', tags, promptCount: prompts.length });
      let branch = hub;
      prompts.forEach(([question, answer], turn) => {
        const i = records.length;
        const fill = text => text.replaceAll('{s}', subject);
        records.push({ id: i + 1, chatId, kind: 'prompt', category, title: fill(question),
          text: fill(question), reply: fill(answer), tags });
        edges.push({ a: turn % 32 === 0 ? hub : branch, b: i, kind: 'prompt' });
        if (turn % 32 === 0) branch = i;
      });
    });
  });
  subjects.forEach(([, domain], topicIndex) => {
    for (let i = 0; i < 5; i++) {
      const a = hubs[topicIndex * 5 + i], b = hubs[topicIndex * 5 + (i + 1) % 5];
      edges.push({ a, b, kind: 'topic' });
    }
    const next = subjects.findIndex((s, i) => i > topicIndex && s[1] === domain);
    if (next >= 0) edges.push({ a: hubs[topicIndex * 5], b: hubs[next * 5], kind: 'similar' });
  });
  for (const topic of topics) {
    topic.chats = 5;
    topic.records = 5 * (prompts.length + 1);
  }
  return { mode: 'sample', topics, records, edges, chatCount: hubs.length };
}
