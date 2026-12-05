// Copies the parts of Three.js the atlas imports into vendor/three so the
// desktop app can run offline (electron-builder drops node_modules/**/examples).
const fs = require('node:fs');
const path = require('node:path');
const src = path.join(__dirname, '..', 'node_modules', 'three');
const dst = path.join(__dirname, '..', 'vendor', 'three');
fs.rmSync(dst, { recursive: true, force: true });
for (const dir of ['build', 'examples/jsm']) fs.cpSync(path.join(src, dir), path.join(dst, dir), { recursive: true });
fs.copyFileSync(path.join(src, 'LICENSE'), path.join(dst, 'LICENSE'));
console.log('Three.js copied to vendor/three');
