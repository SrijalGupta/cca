const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 3000;
const isWin = process.platform === 'win32';
const exe = path.join(ROOT, isWin ? 'rescue_network.exe' : 'rescue_network');
const source = path.join(ROOT, 'rescue_network.cpp');

function compile() {
  const sourceTime = fs.statSync(source).mtimeMs;
  const exeTime = fs.existsSync(exe) ? fs.statSync(exe).mtimeMs : 0;
  if (exeTime >= sourceTime) return;
  const result = spawnSync('g++', ['-std=c++17', '-Wall', '-Wextra', source, '-o', exe], { encoding: 'utf8' });
  if (result.status !== 0) throw new Error(result.stderr || 'C++ compilation failed. Install g++ and try again.');
}

function runCpp(action, id, position, units) {
  compile();
  const safeUnits = Array.isArray(units) ? units : [];
  if (safeUnits.length > 10000 || safeUnits.some((unit) => !Number.isInteger(Number(unit.id)) || Number(unit.id) <= 0 || Number(unit.id) > 2147483647)) {
    throw new Error('Unit IDs must be unique positive 32-bit integers.');
  }
  if (new Set(safeUnits.map((unit) => Number(unit.id))).size !== safeUnits.length) throw new Error('Unit IDs must be unique.');
  if (!Number.isInteger(Number(id) || 0) || Number(id) > 2147483647) throw new Error('The requested unit ID is invalid.');
  const input = `${action} ${Number(id) || 0} ${Number(position) || 0} ${safeUnits.length}\n` +
    safeUnits.map((unit) => `${Number(unit.id)} ${unit.active ? 1 : 0}`).join('\n') + '\n';
  const result = spawnSync(exe, [], { input, encoding: 'utf8', timeout: 5000, cwd: ROOT });
  if (result.status !== 0) throw new Error(result.stderr || 'C++ operation failed. Check the unit data and try again.');
  return JSON.parse(result.stdout);
}

const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (url.pathname === '/api/action') {
    if (req.method !== 'POST') {
      res.writeHead(405, { Allow: 'POST', 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Method not allowed.' }));
    }
    let body = '';
    req.on('data', (chunk) => { body += chunk; if (body.length > 1_000_000) req.destroy(); });
    req.on('end', () => {
      try {
        const data = JSON.parse(body);
        const result = runCpp(String(data.action || ''), data.id, data.position, data.units);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(result));
      } catch (error) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: error.message || 'Invalid request.' }));
      }
    });
    return;
  }

  const requested = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
  const file = path.resolve(ROOT, requested);
  if (!file.startsWith(ROOT + path.sep) && file !== ROOT) {
    res.writeHead(403); return res.end('Forbidden');
  }
  fs.readFile(file, (error, data) => {
    if (error) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});

server.listen(PORT, () => console.log(`RescueLink running at http://localhost:${PORT}`));
