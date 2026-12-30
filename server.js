import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
  catch { res.writeHead(400).end(); return; }
  // Only the local server reads the private import. Static builds use a sample marker.
  if (pathname === '/atlas-data.json') {
    fs.readFile(path.join(root, 'local', 'memories.json'), (error, contents) => {
      if (error && error.code !== 'ENOENT') { res.writeHead(500).end('Unable to read local atlas'); return; }
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(error ? '{"mode":"sample"}' : contents);
    });
    return;
  }
  const file = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
  if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  fs.readFile(file, (error, contents) => {
    if (error) { res.writeHead(404).end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    res.end(contents);
  });
});
const port = Number(process.env.PORT || 3000);
server.listen(port, '127.0.0.1', () => console.log('Galaxy Brain: http://127.0.0.1:' + port));
