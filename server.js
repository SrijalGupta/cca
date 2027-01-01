const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const ROOT = __dirname;
const PORT = 3000;
const isWin = process.platform === 'win32';
const exe = path.join(ROOT, isWin ? 'rescue_network.exe' : 'rescue_network');

function compile() {
  if (fs.existsSync(exe)) return;
  const result = spawnSync('g++', ['-std=c++17', '-Wall', '-Wextra', path.join(ROOT,'rescue_network.cpp'), '-o', exe], { encoding:'utf8' });
  if (result.status !== 0) throw new Error(result.stderr || 'C++ compilation failed. Install a C++ compiler (g++).');
}
function runCpp(action, id, units) {
  compile();
  const input = `${action} ${Number(id)||0} ${units.length}\n` + units.map(u => `${Number(u.id)} ${u.active?1:0}`).join('\n') + '\n';
  const result = spawnSync(exe, [], { input, encoding:'utf8', timeout:5000 });
  if (result.status !== 0) throw new Error(result.stderr || 'C++ program failed.');
  return JSON.parse(result.stdout);
}
const types = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8'};
const server = http.createServer((req,res) => {
  if (req.url === '/api/action' && req.method === 'POST') {
    let body=''; req.on('data',c=>body+=c);
    req.on('end',()=>{ try { const data=JSON.parse(body); const result=runCpp(data.action,data.id,data.units||[]); res.writeHead(200,{'Content-Type':'application/json'}); res.end(JSON.stringify(result)); } catch(e) { res.writeHead(500,{'Content-Type':'application/json'}); res.end(JSON.stringify({error:e.message})); } });
    return;
  }
  const pathname = req.url === '/' ? '/index.html' : decodeURIComponent(req.url.split('?')[0]);
  const file = path.join(ROOT, pathname.replace(/^\//,''));
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(file,(err,data)=>{ if(err){res.writeHead(404);return res.end('Not found');} res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'}); res.end(data); });
});
server.listen(PORT,()=>console.log(`RescueLink running at http://localhost:${PORT}`));
