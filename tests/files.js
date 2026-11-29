// Every file the game loads is where the page, the service worker and the deploy step say it is.
// usage: node tests/files.js
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('F', m); } };
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), sw = fs.readFileSync(path.join(root, 'offline.js'), 'utf8'), yml = fs.readFileSync(path.join(root, '.github/workflows/pages.yml'), 'utf8');
const core = eval(sw.match(/var CORE = (\[[\s\S]*?\]);/)[1]).filter(u => u !== './');
core.forEach(u => ok(fs.existsSync(path.join(root, u)), 'offline.js lists a file that is not there: ' + u));
const loaded = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]).concat([...html.matchAll(/url\(([^)]+\.woff2)\)/g)].map(m => m[1]), [...html.matchAll(/href="([^"#]+\.(?:png|svg|webmanifest))"/g)].map(m => m[1]));
loaded.forEach(u => { ok(fs.existsSync(path.join(root, u)), 'index.html loads a file that is not there: ' + u); ok(core.includes(u), 'offline.js does not cache ' + u); });
fs.readdirSync(path.join(root, 'assets')).filter(f => f.endsWith('.glb')).forEach(f => ok(core.includes('assets/' + f), 'offline.js does not cache assets/' + f));
const cp = yml.match(/cp -r ([^\n]+) _site\//)[1].split(/\s+/);
[...new Set(core.concat(loaded).map(u => u.split('/')[0]))].forEach(top => ok(cp.some(c => c === top || (c.includes('*') && new RegExp('^' + c.replace(/[.]/g, '\\.').replace(/\*/g, '.*') + '$').test(top))), 'the deploy step does not copy ' + top));
ok(/var VERSION = 'shmoove-v\d+'/.test(sw), 'offline.js has a version');
console.log('files', core.length, 'fails', fails); if (fails) process.exitCode = 1;
