// Maliyyə — Windows proqramı. maliyye.pilothayat.az panelini ayrıca pəncərədə açır;
// giriş yadda qalır, xarici linklər brauzerdə açılır, internet olmayanda xəbərdarlıq göstərir.
const { app, BrowserWindow, shell, Menu, session } = require('electron');
const path = require('path');
const URL_ = 'https://maliyye.pilothayat.az/';
const ALLOWED = ['maliyye.pilothayat.az', 'avqchschbbltnnasabdm.supabase.co', 'cdnjs.cloudflare.com', 'cdn.jsdelivr.net'];
let win;

if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.setAppUserModelId('az.pilothayat.maliyye');

function create() {
  win = new BrowserWindow({
    width: 1360, height: 900, minWidth: 900, minHeight: 600, show: false,
    backgroundColor: '#f5f5f2', title: 'Maliyyə', icon: path.join(__dirname, 'build', 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: { partition: 'persist:maliyye', contextIsolation: true, sandbox: true, spellcheck: false }
  });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Fayl', submenu: [{ label: 'Yenilə', accelerator: 'F5', click: () => win.reload() }, { label: 'Çap et', accelerator: 'Ctrl+P', click: () => win.webContents.print() }, { type: 'separator' }, { label: 'Çıxış', role: 'quit' }] },
    { label: 'Görünüş', submenu: [{ label: 'Böyüt', role: 'zoomIn' }, { label: 'Kiçilt', role: 'zoomOut' }, { label: 'Normal ölçü', role: 'resetZoom' }, { label: 'Tam ekran', role: 'togglefullscreen' }] }
  ]));
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => {
    try { const h = new URL(url).hostname; if (ALLOWED.includes(h)) return { action: 'allow' }; } catch (_) {}
    shell.openExternal(url); return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    try { if (!ALLOWED.includes(new URL(url).hostname) && !url.startsWith('file:')) { e.preventDefault(); shell.openExternal(url); } } catch (_) {}
  });
  win.webContents.on('did-fail-load', (_e, code, _d, url) => { if (code !== -3 && url.startsWith('https://maliyye')) win.loadFile(path.join(__dirname, 'offline.html')); });
  // Excel faylı yükləmələri "Yükləmələr" qovluğuna düşür
  session.fromPartition('persist:maliyye').on('will-download', (_e, item) => { item.setSavePath(path.join(app.getPath('downloads'), item.getFilename())); item.once('done', (_x, st) => { if (st === 'completed') shell.showItemInFolder(item.getSavePath()); }); });
  win.loadURL(URL_);
}
app.whenReady().then(create);
app.on('window-all-closed', () => app.quit());
