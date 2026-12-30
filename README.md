# Prithvi Chauhan · Galaxy Brain

An interactive Three.js atlas of conversations. Your local ChatGPT export is imported into blue topic neighborhoods against a black and navy background. The same memory nodes move through a brain, DNA, Earth, a spiral galaxy and a black hole. The static website uses fictional examples.

## Run in VS Code

Install Node.js 20 or newer. Open this project folder in VS Code and choose **Terminal → New Terminal**. Run

```powershell
npm install
npm start
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). Keep the terminal open while using the atlas. Press Ctrl+C to stop the server. If the server is already running, open the address directly. To use another port, set `$env:PORT = 3001` before `npm start` and open the matching address.

The home page opens the interactive atlas directly. Select the **Galaxy Brain** brand to visit the introduction. The local explorer loads your imported data when available. The public site uses fictional examples.

## Use the atlas

- **Niches** shows topic neighborhoods in shades of blue. Select a label or a topic in the left panel to browse its memories.
- Select **Brain**, **DNA**, **Earth**, **Galaxy** or **Black hole** to morph the same nodes into another form. **Cinematic tour** cycles through the forms automatically.
- Drag to orbit, scroll to zoom, or pinch on a touch screen. **Pause drift** stops the gentle rotation. **Reset view** restores the camera.
- Select a star or a result to open its card. Conversation cards list prompts. Prompt cards show the saved prompt and its associated response when available. **Focus star** moves the camera toward that node.
- Search titles, prompts, responses and topic tags. **Clear filter** clears the search and topic selection. **Links on/off** controls the strings.
- On smaller screens the panels adapt to the available space. The interface respects the system reduced-motion preference for shape changes.

## Import your own export

The supplied archive has already been imported on this computer. To import a newer ChatGPT export, run

```powershell
node import-chats.js "path/to/chats.zip"
```

The importer reads the conversation JSON files in the ZIP and writes `local/memories.json`. Reimporting replaces that file. Refresh the page after import. The importer follows each conversation's current branch, retaining visible text from user and assistant messages. It skips hidden messages, tool messages and non-text attachments. It does not retrieve chats from an account.

Topics are suggestions generated locally from keywords and, for otherwise uncategorized conversations, clusters of shared terms. Prompts can receive a different topic from their conversation. Some labels and connections may be imperfect. Chat links reflect shared terms or a common topic, and prompt branches represent membership in a conversation. The same nodes and connections persist across forms.

## How the animation works

1. `import-chats.js` creates a node for each conversation and each visible user prompt. It attaches the corresponding assistant text and builds links between related conversations and prompt branches.
2. `src/atlas-layout.js` places nodes in topic neighborhoods. It uses spatial ordering to match nearby nodes to positions in the other forms, keeping many strings relatively local.
3. `src/shapes.js` generates the target coordinates for the five forms. These are procedural illustrations, including an approximate brain and globe.
4. `src/galaxy.js` renders glowing points and line segments with Three.js and a custom shader. During a morph, nodes move through a rotating disk. Short light trails, a camera change and a growing dark core emphasize black-hole transitions.
5. `src/main.js` handles camera controls, picking, search, cards, topic labels and the tour. The browser projects each selectable star onto the screen to find the one nearest the pointer.

The extra background dust is decorative and cannot be opened as a memory. The black hole is an artistic effect, and the strings represent the imported graph rather than physical connections.

## Files

| File | Purpose |
| --- | --- |
| `index.html`, `style.css` | Atlas interface and responsive styling |
| `home.html`, `landing.css`, `src/landing.js` | Project introduction and live preview |
| `atlas.html` | Redirect for older atlas links |
| `src/main.js` | Controls, search, cards and scene animation |
| `src/galaxy.js` | Point shaders, strings, trails and background |
| `src/shapes.js` | Procedural shape coordinates |
| `src/atlas-layout.js` | Topic layout and spatial matching |
| `src/topics.js` | Local topic classification and similarity |
| `src/theme.js` | Blue tones and star brightness mapping |
| `src/data.js` | Fictional public examples and seeded randomness |
| `import-chats.js` | ZIP import using built-in Node.js modules |
| `server.js` | Local server and private atlas loading |
| `build.js`, `docs/` | Static build for hosting the fictional example |
| `make-share.ps1`, `share/` | Portable ZIP builder and standalone server |

## Privacy and publishing

`local/` and `work/` are excluded by `.gitignore`. The local server binds to `127.0.0.1`. Your chat text is read locally and displayed in the browser. Avoid sharing the local data file, screenshots or the original export if they contain private information.

Run `npm run build` to regenerate `docs/`. The build writes a sample marker and never copies `local/memories.json`. GitHub Pages can serve `docs/` as the fictional example. The existing [public demo](https://chauhanprithvi921-boop.github.io/galaxy-brain/) does not contain your imported chats. Review changes before publishing.

## Share a portable copy

From the project folder in PowerShell, run `./make-share.ps1` to build a ZIP of the fictional sample. Send `galaxy-brain-share.zip` from the parent folder. The recipient extracts it, installs Node.js 20 or newer, runs `node server.js` in the extracted folder and opens `http://127.0.0.1:3000`.

To deliberately include your complete imported chat text, run `./make-share.ps1 -IncludePrivateChats`. This creates a separate `galaxy-brain-private-share.zip`. Anyone receiving it can read the included prompts and responses. Review the archive and share it only with someone you trust. The default ZIP excludes private chats.

See [How it works](HOW-IT-WORKS.md) for a detailed explanation of the rendering, graph and transitions.
