// Automatic updates from GitHub Releases (UmerJj/HUMAN_ATLAS).
// Every installed copy checks for a newer release at startup and every few
// hours, downloads it in the background, then offers to restart. The
// download is verified against the SHA-512 in the release's latest.yml.
const { app, dialog, BrowserWindow } = require('electron');
const { autoUpdater } = require('electron-updater');

const CHECK_EVERY_MS = 4 * 60 * 60 * 1000; // 4 hours
let prompted = false;

function log(...args) { console.log('[updater]', ...args); }

function initAutoUpdates() {
  // Only the installed app can update itself; dev runs and the portable .exe can't.
  if (!app.isPackaged || process.env.PORTABLE_EXECUTABLE_DIR) return;

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true; // if they pick "Later", it installs when they quit
  autoUpdater.allowPrerelease = false;
  autoUpdater.logger = { info: log, warn: log, error: log, debug: () => {} };

  autoUpdater.on('update-available', (info) => log('downloading', info.version));
  autoUpdater.on('update-not-available', () => log('up to date'));
  // Offline, GitHub down, no releases yet: never bother the user about it.
  autoUpdater.on('error', (err) => log('check failed:', err?.message || err));

  autoUpdater.on('update-downloaded', async (info) => {
    if (prompted) return;
    prompted = true;
    const win = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
    const { response } = await dialog.showMessageBox(win, {
      type: 'info',
      title: 'Update ready',
      message: `Somatlas ${info.version} is ready to install.`,
      detail: 'Restart now to use the new version, or it will be installed the next time you close the app.',
      buttons: ['Restart now', 'Later'],
      defaultId: 0,
      cancelId: 1,
      noLink: true,
    });
    if (response === 0) setImmediate(() => autoUpdater.quitAndInstall(false, true));
  });

  const check = () => autoUpdater.checkForUpdates().catch((err) => log('check failed:', err?.message || err));
  setTimeout(check, 5000); // let the app finish opening first
  setInterval(check, CHECK_EVERY_MS);
}

module.exports = { initAutoUpdates };
