// Somatlas desktop app: wraps the static atlas in an Electron window.
// Files are served over a private app:// scheme so fetch(), ES modules and
// DecompressionStream all behave exactly as they do on a web server.
const { app, BrowserWindow, protocol, net, shell, Menu, session } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const fs = require('node:fs');

const ROOT = path.join(__dirname, '..');
const CDN = 'https://cdn.jsdelivr.net/npm/three@0.170.0/';

// Only local files may run as script; the one remote resource is Google Fonts.
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'", // inline import map + the error panel's reload button
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const isWebUrl = (url) => { try { return ['http:', 'https:'].includes(new URL(url).protocol); } catch { return false; } };

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

function resolveFile(urlPath) {
  const rel = decodeURIComponent(urlPath).replace(/^\/+/, '') || 'index.html';
  const full = path.resolve(ROOT, rel);
  const inside = path.relative(ROOT, full);
  if (!inside || inside.startsWith('..') || path.isAbsolute(inside)) return null; // block path traversal
  return full;
}

function registerAppProtocol() {
  protocol.handle('app', async (request) => {
    const { pathname } = new URL(request.url);
    const file = resolveFile(pathname);
    if (!file || !fs.existsSync(file)) return new Response('Not found', { status: 404 });

    if (file === path.join(ROOT, 'index.html')) {
      // Point the import map at the bundled copy of Three.js (vendor/three) so it works offline.
      const html = fs.readFileSync(file, 'utf8').split(CDN).join('app://atlas/vendor/three/');
      return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': CSP } });
    }
    return net.fetch(pathToFileURL(file).toString());
  });
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 800,
    minHeight: 560,
    backgroundColor: '#0b0d10',
    title: 'Somatlas',
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
  });

  // External links (licences, sources) open in the user's normal browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isWebUrl(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (url.startsWith('app://atlas/')) return;
    e.preventDefault();
    if (isWebUrl(url)) shell.openExternal(url); // never hand file:, ms-*: or other schemes to the OS
  });

  win.loadURL('app://atlas/index.html');
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  registerAppProtocol();
  // The atlas needs no camera, microphone, location, notifications, etc.
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

// Refuse any webview or extra window, whatever the page asks for.
app.on('web-contents-created', (_e, contents) => {
  contents.on('will-attach-webview', (ev) => ev.preventDefault());
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
