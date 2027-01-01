// Desktop (Steam) wrapper: runs the web game in its own fullscreen window.
//   npm start            play the game
//   npm run shots        render Steam store images, achievement icons and the app icon
//   npm run trailer      record the trailer and social clips (needs ffmpeg)
const { app, BrowserWindow, ipcMain, Menu, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const pkg = require('../package.json');

const ROOT = path.join(__dirname, '..');
const SHOTS = process.argv.includes('--shots');
const TRAILER = process.argv.includes('--trailer');
const DEMO = !!pkg.demo;
const STEAM = pkg.steam || {};
// KSA_STEAM_APP_ID overrides the configured ID for testing (480 = Valve's public test app "Spacewar").
const APP_ID = Number(process.env.KSA_STEAM_APP_ID || (DEMO ? STEAM.demoAppId : STEAM.appId)) || 0;

// ---------- error log (userData/logs/kartoffel.log) ----------
function log(...parts) {
  try {
    const dir = path.join(app.getPath('userData'), 'logs');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, 'kartoffel.log');
    if (fs.existsSync(file) && fs.statSync(file).size > 1_000_000) fs.renameSync(file, file + '.old');
    fs.appendFileSync(file, `[${new Date().toISOString()}] ${parts.map(p => (p && p.stack) || String(p)).join(' ')}\n`);
  } catch (e) { /* logging must never crash the game */ }
}
process.on('uncaughtException', e => log('main crash:', e));
ipcMain.on('log:error', (e, msg) => log('game error:', String(msg).slice(0, 4000)));

// ---------- Steamworks (achievements, cloud saves, overlay) ----------
let steam = null;
if (APP_ID && !SHOTS && !TRAILER) {
  try {
    const sw = require('steamworks.js');
    if (app.isPackaged && APP_ID !== 480 && sw.restartAppIfNecessary(APP_ID)) app.exit(0);
    steam = sw.init(APP_ID);
    sw.electronEnableSteamOverlay();
    log('steam ready, app', APP_ID);
  } catch (e) { steam = null; log('steam not available:', e); }
} else {
  // Lets the Steam overlay draw on top of the window even without steamworks.
  if (process.platform === 'win32') {
    app.commandLine.appendSwitch('in-process-gpu');
    app.commandLine.appendSwitch('disable-direct-composition');
  }
}
// Macs need a menu bar for Cmd+Q, copy and paste; elsewhere the game has its own buttons.
Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([
  { role: 'appMenu' }, { role: 'editMenu' }, { label: 'Window', submenu: [{ role: 'minimize' }, { role: 'togglefullscreen' }, { role: 'close' }] },
]) : null);

ipcMain.on('app:info', e => {
  let deck = false;
  try { deck = !!(steam && steam.utils.isSteamRunningOnSteamDeck()); } catch (err) {}
  e.returnValue = { demo: DEMO, steam: !!steam, deck, fullAppId: Number(STEAM.appId) || 0, version: pkg.version };
});
ipcMain.on('steam:achievement', (e, name) => {
  try { if (steam && !steam.achievement.isActivated(name)) steam.achievement.activate(name); } catch (err) { log('achievement failed', name, err); }
});
ipcMain.on('steam:cloudRead', e => {
  try { e.returnValue = steam && steam.cloud.isEnabledForApp() && steam.cloud.fileExists('save.json') ? steam.cloud.readFile('save.json') : null; }
  catch (err) { e.returnValue = null; }
});
ipcMain.on('steam:cloudWrite', (e, json) => {
  try { if (steam && steam.cloud.isEnabledForApp() && typeof json === 'string') steam.cloud.writeFile('save.json', json); } catch (err) { log('cloud write failed', err); }
});
ipcMain.on('steam:openStore', () => {
  const id = Number(STEAM.appId) || 0;
  try { if (steam && id) return steam.overlay.activateToStore(id, 0); } catch (err) {}
  if (id) shell.openExternal(`https://store.steampowered.com/app/${id}/`);
});

// ---------- save backup on disk ----------
const backupFile = () => path.join(app.getPath('userData'), 'save-backup.json');
ipcMain.on('save:read', e => {
  try { e.returnValue = fs.readFileSync(backupFile(), 'utf8'); } catch (err) { e.returnValue = null; }
});
ipcMain.handle('save:write', (e, json) => {
  if (typeof json !== 'string' || json.length > 5_000_000) return false;
  try {
    fs.writeFileSync(backupFile() + '.tmp', json);
    fs.renameSync(backupFile() + '.tmp', backupFile());
    return true;
  } catch (err) { log('save failed', err); return false; }
});
ipcMain.on('app:quit', () => app.quit());
ipcMain.on('app:fullscreen', e => {
  const w = BrowserWindow.fromWebContents(e.sender);
  if (w) w.setFullScreen(!w.isFullScreen());
});

function createGameWindow() {
  const win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 800, minHeight: 600,
    fullscreen: true, backgroundColor: '#6fae4a', title: DEMO ? 'Kartoffel Spank Ass Demo' : 'Kartoffel Spank Ass',
    icon: path.join(ROOT, 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, sandbox: true, devTools: !app.isPackaged,
      backgroundThrottling: false,
    },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.on('render-process-gone', (e, d) => { log('renderer gone:', d.reason, d.exitCode); if (d.reason !== 'clean-exit') win.reload(); });
  win.webContents.on('unresponsive', () => log('window unresponsive'));
  win.loadFile(path.join(ROOT, 'index.html'));
}

// ---------- marketing material (offscreen) ----------
function makeOffscreen(query, outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const win = new BrowserWindow({
    width: 1920, height: 1080, show: false, useContentSize: true, transparent: true, backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'), contextIsolation: true, backgroundThrottling: false,
      offscreen: TRAILER ? { useSharedTexture: true } : true, // the trailer records from the canvas, so skip the slow CPU copy
      autoplayPolicy: 'no-user-gesture-required',
    },
  });
  win.webContents.setFrameRate(60);
  win.webContents.on('paint', e => { if (e.texture) e.texture.release(); });
  ipcMain.handle('shots:resize', (e, w, h) => { win.setContentSize(w, h); return true; });
  ipcMain.handle('shots:capture', async (e, name, transparent) => {
    const img = await win.webContents.capturePage();
    const file = path.join(outDir, name + '.png');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, img.toPNG());
    console.log('saved', name, img.getSize());
    return true;
  });
  ipcMain.handle('shots:saveFile', (e, name, bytes) => {
    const file = path.join(outDir, name);
    fs.writeFileSync(file, Buffer.from(bytes));
    console.log('saved', name, bytes.byteLength);
    return file;
  });
  win.webContents.on('console-message', e => { if (e.level === 'error' || e.level === 'warning') console.log('[page]', e.message); });
  win.loadFile(path.join(ROOT, 'index.html'), { query });
  return win;
}
function runShots() {
  const win = makeOffscreen({ shots: '1', event: 'none' }, path.join(ROOT, 'steam', 'images'));
  ipcMain.handle('shots:transparent', (e, on) => { win.setBackgroundColor(on ? '#00000000' : '#6fae4a'); return true; });
  ipcMain.on('shots:done', async () => {
    const iconWin = new BrowserWindow({ width: 512, height: 512, show: false, useContentSize: true, transparent: true, frame: false, backgroundColor: '#00000000', webPreferences: { offscreen: true } });
    await iconWin.loadFile(path.join(ROOT, 'icon.svg'));
    await new Promise(r => setTimeout(r, 400));
    const icon = await iconWin.webContents.capturePage();
    fs.mkdirSync(path.join(ROOT, 'build'), { recursive: true });
    fs.writeFileSync(path.join(ROOT, 'build', 'icon.png'), icon.resize({ width: 512, height: 512 }).toPNG());
    console.log('saved icon');
    app.quit();
  });
}
function runTrailer() {
  makeOffscreen({ trailer: '1', event: 'none' }, path.join(ROOT, 'steam', 'video'));
  ipcMain.on('shots:done', () => app.quit());
}

app.whenReady().then(() => (SHOTS ? runShots() : TRAILER ? runTrailer() : createGameWindow()));
app.on('window-all-closed', () => app.quit());
