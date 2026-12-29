# Galaxy Brain

## Public website

Explore the published demo at [Galaxy Brain on GitHub Pages](https://chauhanprithvi921-boop.github.io/galaxy-brain/).

To update the static website after changing the source, run `npm run build` and commit the updated `docs/` folder along with your changes. GitHub Pages publishes the `/docs` folder from `main`. The local development commands below remain available.

A local, interactive 3D memory galaxy built with JavaScript and Three.js. Each of the 12,000 colored stars represents a **sample** prompt or file. The tiny background stars and central glow are decorative.

## Run locally

Install Node.js 20 or newer, then open a terminal in this folder.

```sh
npm install
npm start
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000) in a browser with WebGL enabled. Press Ctrl+C in the terminal to stop the server. If port 3000 is busy, set `PORT` before starting. In PowerShell use `$env:PORT=3001; npm start` and open port 3001.

Drag to orbit, scroll or pinch to zoom, and click or tap a star to open its card. Search or choose a category to dim nonmatching stars. The first six matching records are also available as buttons on desktop. On mobile, tap Browse matches to see them. Pause rotation for easier selection. Reset view restores the starting camera.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page structure and Three.js import map |
| `style.css` | Dark interface and mobile layout |
| `server.js` | Local HTTP server using Node's built-in modules |
| `src/data.js` | Categories and generated sample records |
| `src/galaxy.js` | Star positions, colors, glow shaders and backdrop |
| `src/main.js` | Camera, animation, selection, search and filters |
| `package.json` | Start command and the only dependency, Three.js |
| `package-lock.json` | Locked dependency version |

## How it works

1. **Records.** Each entry has an ID, category, title and text. The record's array index corresponds to its star's index.
2. **Galaxy.** A repeatable random generator places stars along three curved arms and in a dense central core. Each star has an X, Y and Z position.
3. **Rendering.** Three.js sends position, size, color and visibility arrays to the GPU. One `Points` object draws the record stars. Small shaders give them soft glowing edges.
4. **Camera.** OrbitControls moves the camera as you drag or zoom. The galaxy slowly rotates in the animation loop.
5. **Selection.** On a click, the program projects matching stars onto the screen and selects the nearest one within a small radius. A ring follows the selected star.
6. **Search.** The interface compares the query and category against each record. A GPU attribute dims nonmatches, and the matching count and list update.

## Use your own memories

This version does not access your Claude, Codex or Antigravity accounts. To use your own data, replace `createRecords` in `src/data.js` with a function returning an array of records in this format.

```js
export function createRecords() {
  return [
    { id: 1, category: 'Claude', title: 'Study plan', text: 'Explain the study plan.' },
    { id: 2, category: 'Files', title: 'notes.txt', text: 'Notes for the project.' }
  ];
}
```

Keep category names in the `categories` array. Only include content you want displayed in the browser. The local server binds to the loopback address. The demo has no account integration or automatic chat importer.

## Improve it in stages

1. **Personalize.** Replace demo records with an export you choose. Add project names or dates to cards and search.
2. **Visuals.** Tune arm curvature, star size and core glow in `src/galaxy.js`. Add optional shape transitions after the basic view feels right.
3. **Performance.** Test on your target phone and computer. Reduce the record count or pixel ratio in `src/main.js` if rendering is slow. For much larger archives, consider spatial indexing for selection and search.
4. **Polish.** Add an accessible paginated record list on mobile and a camera focus action for selected records.

The current star selection checks matching records on each click. It is suited to the demo scale. Very dense overlapping stars can be difficult to select precisely, so use search or pause rotation when needed. Reduced-motion preferences disable automatic rotation initially.
