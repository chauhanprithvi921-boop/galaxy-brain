# How Galaxy Brain works

## The idea

Galaxy Brain is an interactive 3D knowledge atlas. Each conversation has a hub star, and each visible user prompt has its own star. A prompt card can also show the assistant's saved response. The stars retain their identities when the scene changes shape.

The local atlas displays counts for the imported conversations, prompts and suggested topic neighborhoods. The remaining points are decorative dust. Topic labels are estimates and can be imperfect. The public website uses fictional examples.

## What it is made of

| Technology | Role |
| --- | --- |
| HTML | Defines the page, controls, search and cards |
| CSS | Styles the dark interface and adapts the panels to small screens |
| JavaScript | Loads memories, handles interaction and updates the animation |
| Three.js | Places objects in 3D and renders them through WebGL |
| GLSL shaders | Draw soft glowing points efficiently on the graphics processor |
| Node.js | Runs the local server and imports the ZIP without additional packages |

The scene uses black, navy and a range of blues. Brighter icy-blue stars stand out against the navy haze. Labels and positions distinguish neighborhoods alongside subtle differences in blue tones.

## From chats to stars

1. `import-chats.js` reads the conversation JSON files in the export ZIP. It follows the current branch of each conversation and keeps visible user and assistant text. Attachments, hidden messages and tool messages are skipped.
2. The importer creates a conversation hub and a node for each user prompt. It associates subsequent assistant text with the prompt.
3. `src/topics.js` compares keywords and groups some uncategorized conversations using shared terms. A prompt may be assigned a different topic from its conversation. This is a local approximation of a subject, so check the actual card when a label seems wrong.
4. The importer links prompt branches to their conversation. It also connects conversation hubs when they share terms or a topic. A link suggests that relationship, and it cannot establish that two ideas mean the same thing.
5. The result is written to `local/memories.json`. The local server supplies it to the browser. The public build instead uses fictional examples.

For conversation similarity, the importer weights words by how informative they are across the archive. It compares the resulting word vectors with cosine similarity. This finds shared vocabulary and can miss connections expressed with different words.

## How the 3D scene is drawn

`src/atlas-layout.js` places topic neighborhoods in 3D and positions each hub and prompt near its neighborhood. Every node has an X, Y and Z coordinate. Links are pairs of node indices, so their endpoints can follow the same stars throughout the animation.

`src/shapes.js` generates target coordinates for a stylized brain, a DNA helix, Earth, a spiral galaxy and a black-hole disk. The brain uses a folded surface and a smaller cerebellum and stem. Earth uses approximate continent outlines. The black hole is an artistic illustration of an accretion disk and dark center.

`src/galaxy.js` stores point positions and brightness in buffers. Three.js sends those buffers to the graphics processor. A shader draws a soft glow around each point. Line segments join the graph nodes, and the background adds faint stars and a procedural haze.

Each position is a triple such as `(2, 1, -3)`. X moves left and right, Y moves up and down, and Z gives the scene depth. The camera projects those coordinates onto the screen. The app uses a shared point buffer to draw many stars together. The dim background dust has no chat record attached to it.

The theme is applied to both the scene and the interface. `src/theme.js` maps shape brightness into cool blue starlight and assigns a small range of blue tones to topic neighborhoods. The labels and cards identify topics even when their tones look similar.

## How the transitions work

The app stores a target position for every star in every form. Spatial ordering helps nearby stars land near one another in the next form. When you choose a shape, the animation saves the current positions and moves them over roughly 3.6 seconds.

The movement passes through a tilted, rotating disk. A smooth timing curve accelerates and slows the motion. Short trails show the direction of travel. The camera's field of view changes slightly, and a dark sphere grows during a black-hole transition. The line endpoints update along with their stars. The result is a continuous morph of the same graph.

For each frame, the app calculates how far the transition has progressed. It blends the current coordinates toward the disk during the first half and toward the target shape during the second half. A rotation and depth wave curve the path. This is an artistic animation and does not simulate the physics of a real black hole. If you choose another form mid-transition, the next movement starts from the stars' current positions.

## How to interact

- Select a form at the top or use **Cinematic tour** to cycle through them.
- Drag to orbit and scroll to zoom. On a touch screen, drag or pinch.
- Search the text or choose a niche to dim unrelated stars.
- Select a star or a result to open its card. **Focus star** moves the camera toward it.
- **Links on/off** shows or hides the strings. **Pause drift** stops the slow scene rotation.

`src/main.js` connects these controls to the scene. When you click, it projects selectable stars onto the screen and finds the closest one to the pointer.

Search checks the saved titles, prompt text, responses and topic tags. Matching stars stay bright while other stars dim. Selecting a result or star opens its card, and the highlighted strings show its graph connections. The browser can show related conversations based on shared words or a common topic.

## How to share

Run `./make-share.ps1` in the project folder to create a portable ZIP of fictional sample data. Send the ZIP to the recipient. They extract it, install Node.js 20 or newer, run `node server.js` in the extracted folder and open `http://127.0.0.1:3000`. The included Three.js files work without installing project dependencies.

For a trusted recipient who should see your actual chats, run `./make-share.ps1 -IncludePrivateChats` instead. This produces a separate private ZIP containing the imported text. Anyone with that ZIP can read the prompts and responses. Review what you are sharing first.

A hosted version can be shared with a normal web link. `npm run build` creates the fictional static site in `docs/` for hosting. The existing GitHub Pages link may show an earlier version until the updated build is published. The private local address only works on your own computer.
