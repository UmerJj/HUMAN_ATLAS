// Renders electron/splash.html to build/splash.bmp: the still image the
// portable .exe shows while it unpacks, before the app itself starts.
// Run with: npx electron electron/make-splash.js
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

app.whenReady().then(async () => {
  const W = 480, H = 300;
  const win = new BrowserWindow({ width: W, height: H, show: false, frame: false, useContentSize: true, webPreferences: { offscreen: true } });
  await win.loadFile(path.join(__dirname, 'splash.html'));
  await win.webContents.executeJavaScript(`document.body.classList.add('still'); document.getElementById('status').textContent = 'Starting…'`);
  await new Promise((r) => setTimeout(r, 400));
  const img = (await win.webContents.capturePage()).resize({ width: W, height: H });
  const { width, height } = img.getSize();
  const bgra = img.toBitmap();

  // 24-bit bottom-up BMP.
  const row = Math.ceil((width * 3) / 4) * 4, size = 54 + row * height;
  const out = Buffer.alloc(size);
  out.write('BM', 0); out.writeUInt32LE(size, 2); out.writeUInt32LE(54, 10);
  out.writeUInt32LE(40, 14); out.writeInt32LE(width, 18); out.writeInt32LE(height, 22);
  out.writeUInt16LE(1, 26); out.writeUInt16LE(24, 28); out.writeUInt32LE(row * height, 34);
  for (let y = 0; y < height; y++) {
    const dst = 54 + (height - 1 - y) * row;
    for (let x = 0; x < width; x++) {
      const s = (y * width + x) * 4;
      out[dst + x * 3] = bgra[s]; out[dst + x * 3 + 1] = bgra[s + 1]; out[dst + x * 3 + 2] = bgra[s + 2];
    }
  }
  const file = path.join(__dirname, '..', 'build', 'splash.bmp');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, out);
  console.log(`Wrote ${file} (${width}x${height})`);
  app.quit();
});
