// Create a self-contained static site for GitHub Pages.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(root, 'docs');
const three = path.join(root, 'node_modules', 'three');

async function copy(from, to) {
  const destination = path.join(out, to);
  await fs.mkdir(path.dirname(destination), { recursive: true });
  await fs.copyFile(from, destination);
}

await fs.mkdir(out, { recursive: true });
// Relative paths also work under the repository name in a Pages URL.
for (const page of ['index.html', 'atlas.html', 'home.html']) {
  let html = await fs.readFile(path.join(root, page), 'utf8');
  html = html
    .replace('/node_modules/three/build/three.module.js', './vendor/three/three.module.js')
    .replace('/node_modules/three/examples/jsm/', './vendor/three/addons/')
    .replace('href="/style.css"', 'href="./style.css"')
    .replace('href="/landing.css"', 'href="./landing.css"')
    .replace('src="/src/main.js"', 'src="./src/main.js"')
    .replace('src="/src/landing.js"', 'src="./src/landing.js"');
  await fs.writeFile(path.join(out, page), html);
}
await fs.writeFile(path.join(out, '.nojekyll'), '');
await fs.writeFile(path.join(out, 'atlas-data.json'), '{"mode":"sample"}');
await copy(path.join(root, 'style.css'), 'style.css');
await copy(path.join(root, 'landing.css'), 'landing.css');
await copy(path.join(root, 'mark.svg'), 'mark.svg');
for (const file of ['main.js', 'landing.js', 'galaxy.js', 'data.js', 'shapes.js', 'atlas-layout.js', 'theme.js']) {
  await copy(path.join(root, 'src', file), 'src/' + file);
}
for (const file of ['three.module.js', 'three.core.js']) {
  await copy(path.join(three, 'build', file), 'vendor/three/' + file);
}
await copy(path.join(three, 'examples/jsm/controls/OrbitControls.js'),
  'vendor/three/addons/controls/OrbitControls.js');
await copy(path.join(three, 'LICENSE'), 'vendor/three/LICENSE');
console.log('Static Galaxy Brain site built in docs/');
