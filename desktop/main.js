const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('path');
const http = require('http');
const fs = require('fs');
const { spawn } = require('child_process');

const IS_PACKAGED = app.isPackaged;
const RESOURCE_ROOT = IS_PACKAGED ? process.resourcesPath : path.resolve(__dirname, '..');
const SERVER_ENTRY = path.join(RESOURCE_ROOT, 'server', 'src', 'index.js');
const CLIENT_DIST = path.join(RESOURCE_ROOT, 'client', 'dist');
const AI_SCRIPT = path.join(RESOURCE_ROOT, 'ai-service', 'app.py');

const PORT = process.env.FOUNDIT_PORT || '5000';
const APP_URL = process.env.FOUNDIT_APP_URL || `http://localhost:${PORT}`;
const API_HEALTH_URL = `${APP_URL}/api/health`;

let mainWindow = null;
let ownedChildren = [];

function checkUrl(url) {
  return new Promise((resolve) => {
    const req = http.get(url, { timeout: 1200 }, (res) => {
      res.resume();
      resolve(res.statusCode >= 200 && res.statusCode < 500);
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function waitForUrl(url, maxAttempts = 40) {
  for (let i = 0; i < maxAttempts; i++) {
    if (await checkUrl(url)) return true;
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

function getPersistentDirs() {
  if (!IS_PACKAGED) {
    return {
      dataDir: path.join(RESOURCE_ROOT, 'server', 'data'),
      uploadsDir: path.join(RESOURCE_ROOT, 'server', 'uploads'),
    };
  }
  const userRoot = app.getPath('userData');
  const dataDir = path.join(userRoot, 'data');
  const uploadsDir = path.join(userRoot, 'uploads');
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(uploadsDir, { recursive: true });
  return { dataDir, uploadsDir };
}

function startLocalServer() {
  const { dataDir, uploadsDir } = getPersistentDirs();

  // Optional Python AI service (automatically skipped safely if Python isn't installed)
  if (fs.existsSync(AI_SCRIPT)) {
    try {
      const py = spawn('python', [AI_SCRIPT], {
        cwd: path.dirname(AI_SCRIPT),
        stdio: 'ignore',
        windowsHide: true,
      });
      py.on('error', () => {}); // gracefully fall back to built-in JS AI engine
      ownedChildren.push(py);
    } catch {
      // built-in JS AI engine handles matching automatically
    }
  }

  // Launch Express + Socket.IO + built React app using Electron's own built-in Node runtime!
  const env = {
    ...process.env,
    ELECTRON_RUN_AS_NODE: '1',
    PORT,
    FOUNDIT_CLIENT_DIST: CLIENT_DIST,
    FOUNDIT_DATA_DIR: dataDir,
    FOUNDIT_UPLOADS_DIR: uploadsDir,
  };

  const serverProc = spawn(process.execPath, [SERVER_ENTRY], {
    cwd: path.join(RESOURCE_ROOT, 'server'),
    env,
    stdio: 'ignore',
    windowsHide: true,
  });
  ownedChildren.push(serverProc);
}

async function ensureAppReady() {
  if (await checkUrl(API_HEALTH_URL)) return true;
  startLocalServer();
  return waitForUrl(API_HEALTH_URL, 40);
}

function buildAppMenu() {
  const template = [
    {
      label: 'FOUNDIT!',
      submenu: [
        { label: 'Home', click: () => mainWindow?.loadURL(APP_URL) },
        { label: 'Browse & Map', click: () => mainWindow?.loadURL(`${APP_URL}/browse`) },
        { label: 'Report Lost Item', click: () => mainWindow?.loadURL(`${APP_URL}/report?type=lost`) },
        { label: 'Report Found Item', click: () => mainWindow?.loadURL(`${APP_URL}/report?type=found`) },
        { label: 'AI Matches', click: () => mainWindow?.loadURL(`${APP_URL}/matches`) },
        { label: 'Messages', click: () => mainWindow?.loadURL(`${APP_URL}/chat`) },
        { type: 'separator' },
        { role: 'reload' },
        { role: 'togglefullscreen' },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 420,
    minHeight: 640,
    title: 'FOUNDIT! — AI-Powered Smart Lost & Found',
    icon: path.join(__dirname, 'icon.png'),
    backgroundColor: '#0F2537',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(APP_URL)) return { action: 'allow' };
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.loadURL(
    `data:text/html;charset=utf-8,${encodeURIComponent(`
      <html>
        <body style="margin:0;height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#0F2537;color:#fff;font-family:system-ui,sans-serif">
          <div style="font-size:38px;font-weight:800;letter-spacing:-0.03em">FOUNDIT<span style="color:#2DD4BF">!</span></div>
          <p style="color:#94A3B8;font-size:14px;margin-top:8px">Opening FOUNDIT!…</p>
        </body>
      </html>
    `)}`
  );

  const ready = await ensureAppReady();
  if (ready) {
    mainWindow.loadURL(APP_URL);
  } else {
    mainWindow.loadURL(
      `data:text/html;charset=utf-8,${encodeURIComponent(`
        <html>
          <body style="margin:0;height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#0F2537;color:#fff;font-family:system-ui,sans-serif;text-align:center;padding:24px">
            <div style="font-size:28px;font-weight:800">FOUNDIT<span style="color:#2DD4BF">!</span></div>
            <p style="color:#fca5a5;font-size:14px;margin-top:12px">Could not start the built-in local service on port ${PORT}. Please close any conflicting app and relaunch.</p>
          </body>
        </html>
      `)}`
    );
  }
}

app.whenReady().then(() => {
  buildAppMenu();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('before-quit', () => {
  for (const child of ownedChildren) {
    try {
      child.kill();
    } catch {
      // ignore
    }
  }
  ownedChildren = [];
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
