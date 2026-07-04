/**
 * Vision Engine - Electron Main Process
 * 打包前端 dist/ 为桌面应用，自动启动后端服务
 */

const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const { spawn } = require('child_process');
const fs = require('fs');
const http = require('http');

// 保持窗口对象全局引用，防止被垃圾回收
let mainWindow;
let backendProcess = null;
let backendPort = 3456;

// 判断是否是开发模式
const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

// 获取后端目录路径
function getBackendPath() {
  if (isDev) {
    return path.join(__dirname, '..', 'backend');
  }
  // 打包后：resources/backend/
  return path.join(process.resourcesPath, 'backend');
}

// 获取前端页面路径
function getFrontendPath() {
  if (isDev) {
    return 'http://localhost:5173';
  }
  // 打包后：加载本地文件或让后端serve
  return `http://127.0.0.1:${backendPort}`;
}

// 查找可用端口
function findFreePort(startPort) {
  return new Promise((resolve) => {
    const server = require('net').createServer();
    server.listen(startPort, '127.0.0.1', () => {
      const port = server.address().port;
      server.close(() => resolve(port));
    });
    server.on('error', () => resolve(findFreePort(startPort + 1)));
  });
}

// 检查后端是否已就绪
function waitForBackend(port, maxRetries = 60) {
  return new Promise((resolve) => {
    let retries = 0;
    const check = () => {
      const req = http.get(`http://127.0.0.1:${port}/api/health`, (res) => {
        if (res.statusCode === 200) {
          resolve(true);
        } else {
          retry();
        }
      });
      req.on('error', retry);
      req.setTimeout(1000, () => { req.destroy(); retry(); });
    };
    const retry = () => {
      retries++;
      if (retries >= maxRetries) {
        resolve(false);
        return;
      }
      setTimeout(check, 500);
    };
    check();
  });
}

// 启动后端服务
async function startBackend() {
  const backendDir = getBackendPath();
  const serverJs = path.join(backendDir, 'src', 'server.js');

  // 检查后端文件是否存在
  if (!fs.existsSync(serverJs)) {
    console.log('[Electron] Backend not found at:', serverJs);
    console.log('[Electron] Will use frontend-only mode');
    return false;
  }

  // 检查 node_modules
  if (!fs.existsSync(path.join(backendDir, 'node_modules'))) {
    console.log('[Electron] Installing backend dependencies...');
    await new Promise((resolve) => {
      const npm = spawn('npm', ['install'], {
        cwd: backendDir,
        stdio: 'pipe',
        shell: true,
      });
      npm.on('close', resolve);
    });
  }

  // 查找可用端口
  backendPort = await findFreePort(3456);

  // 启动后端进程
  console.log('[Electron] Starting backend on port', backendPort);
  backendProcess = spawn('node', ['src/server.js'], {
    cwd: backendDir,
    env: { ...process.env, VE_PORT: String(backendPort) },
    stdio: 'pipe',
    shell: false,
    detached: false,
  });

  backendProcess.stdout.on('data', (data) => {
    console.log('[Backend]', data.toString().trim());
  });
  backendProcess.stderr.on('data', (data) => {
    console.error('[Backend Error]', data.toString().trim());
  });

  backendProcess.on('exit', (code) => {
    console.log('[Electron] Backend exited with code', code);
    backendProcess = null;
  });

  // 等待后端就绪
  const ready = await waitForBackend(backendPort, 60);
  if (ready) {
    console.log('[Electron] Backend ready at port', backendPort);
    return true;
  } else {
    console.log('[Electron] Backend startup timeout');
    return false;
  }
}

// 停止后端
function stopBackend() {
  if (backendProcess) {
    console.log('[Electron] Stopping backend...');
    backendProcess.kill('SIGTERM');
    setTimeout(() => {
      if (backendProcess && !backendProcess.killed) {
        backendProcess.kill('SIGKILL');
      }
    }, 3000);
  }
}

// 创建主窗口
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 640,
    title: 'Vision Engine - AI Video & Image Studio',
    icon: path.join(__dirname, '..', 'public', 'favicon.ico'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.cjs'),
      webSecurity: false, // 允许跨域访问本地后端
    },
    show: false, // 先不显示，等加载完成
    center: true,
  });

  // 加载前端页面
  const frontendUrl = getFrontendPath();
  console.log('[Electron] Loading:', frontendUrl);
  mainWindow.loadURL(frontendUrl);

  // 开发工具
  if (isDev) {
    mainWindow.webContents.openDevTools();
  }

  // 窗口准备好后显示
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    mainWindow.focus();
  });

  // 处理外部链接，用系统浏览器打开
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// ===== IPC 通信 =====

// 获取后端端口
ipcMain.handle('get-backend-port', () => backendPort);

// 检查后端健康
ipcMain.handle('check-backend', async () => {
  try {
    const res = await new Promise((resolve) => {
      const req = http.get(`http://127.0.0.1:${backendPort}/api/health`, (res) => {
        resolve(res.statusCode === 200);
      });
      req.on('error', () => resolve(false));
      req.setTimeout(2000, () => { req.destroy(); resolve(false); });
    });
    return res;
  } catch {
    return false;
  }
});

// 选择文件对话框
ipcMain.handle('select-file', async (_event, options = {}) => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile', ...(options.multiple ? ['multiSelections'] : [])],
    filters: options.filters || [{ name: 'All Files', extensions: ['*'] }],
  });
  return result.filePaths || [];
});

// 打开外部链接
ipcMain.handle('open-external', async (_event, url) => {
  await shell.openExternal(url);
});

// ===== 应用生命周期 =====

app.whenReady().then(async () => {
  console.log('[Electron] App ready');

  // 启动后端
  if (!isDev) {
    await startBackend();
  }

  // 创建窗口
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  stopBackend();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  stopBackend();
});

// 单实例锁
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}
