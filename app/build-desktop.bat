@echo off
chcp 65001 >nul
title Vision Engine - 构建桌面安装包
color 0A
mode con: cols=72 lines=35

:: ============================================================================
:: Vision Engine 桌面版构建脚本
:: 一键构建出 .exe 安装程序（不需要 Rust！）
:: 需要: Node.js >= 18
:: 输出: dist_electron/Vision Engine Setup 1.0.0.exe
:: ============================================================================

echo.
echo  ╔══════════════════════════════════════════════════════════════╗
echo  ║                                                              ║
echo  ║         Vision Engine 桌面版构建                             ║
echo  ║         将生成 .exe 安装程序                                 ║
echo  ║                                                              ║
echo  ╚══════════════════════════════════════════════════════════════╝
echo.

:: 检查 Node.js
echo  [检查] Node.js ...
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo  [X] 未检测到 Node.js
    echo.
    echo  请先安装 Node.js v20:
    echo  https://nodejs.org/dist/v20.11.0/node-v20.11.0-x64.msi
    echo.
    pause
    exit /b 1
)
for /f "tokens=*" %%v in ('node --version') do echo  [OK] Node.js %%v

:: 检查 npm
echo  [检查] npm ...
npm --version >nul 2>&1
if %errorlevel% neq 0 (
    echo  [X] npm 未找到
    pause
    exit /b 1
)
for /f "tokens=*" %%v in ('npm --version') do echo  [OK] npm %%v
echo.

:: ============================================================================
:: 步骤1: 安装 Electron 依赖
:: ============================================================================
echo  ══════════════════════════════════════════════════════════════
echo  [步骤 1/4] 安装 Electron 和 electron-builder...
echo  ══════════════════════════════════════════════════════════════
echo.
echo  首次构建需要下载 Electron，约 100MB，请耐心等待...
echo.

cd /d "%~dp0"
npm install electron@33 electron-builder@25 --save-dev --legacy-peer-deps
if %errorlevel% neq 0 (
    echo  [重试] 使用普通模式安装...
    npm install electron@33 electron-builder@25 --save-dev
)

echo  [OK] Electron 安装完成
echo.

:: ============================================================================
:: 步骤2: 安装后端依赖
:: ============================================================================
echo  ══════════════════════════════════════════════════════════════
echo  [步骤 2/4] 安装后端依赖...
echo  ══════════════════════════════════════════════════════════════
echo.

cd backend
if not exist "node_modules" (
    npm install
) else (
    echo  [跳过] 后端依赖已存在
)
cd ..

echo  [OK] 后端依赖就绪
echo.

:: ============================================================================
:: 步骤3: 构建前端
:: ============================================================================
echo  ══════════════════════════════════════════════════════════════
echo  [步骤 3/4] 构建前端...
echo  ══════════════════════════════════════════════════════════════
echo.

npm run build
if %errorlevel% neq 0 (
    echo  [X] 前端构建失败
    pause
    exit /b 1
)

echo  [OK] 前端构建完成
echo.

:: ============================================================================
:: 步骤4: 构建桌面安装包
:: ============================================================================
echo  ══════════════════════════════════════════════════════════════
echo  [步骤 4/4] 构建 .exe 安装包...
echo  ══════════════════════════════════════════════════════════════
echo.
echo  这可能需要几分钟，请等待...
echo.

npm run build:exe

if %errorlevel% neq 0 (
    echo.
    echo  [X] 构建失败
    echo  常见原因：
    echo  1. 网络问题（Electron 下载失败）
    echo  2. 磁盘空间不足（需要至少 500MB）
    echo.
    echo  可以尝试设置镜像加速：
    echo  npm config set electron_mirror https://npmmirror.com/mirrors/electron/
    echo  然后重新运行此脚本
    echo.
    pause
    exit /b 1
)

:: ============================================================================
:: 完成
:: ============================================================================
echo.
echo  ╔══════════════════════════════════════════════════════════════╗
echo  ║                                                              ║
echo  ║   [OK] 桌面版构建完成！                                      ║
echo  ║                                                              ║
echo  ╚══════════════════════════════════════════════════════════════╝
echo.

:: 查找生成的安装包
for %%f in ("dist_electron\*.exe") do (
    echo  安装包: %%f
    echo  大小: %%~zf bytes
    echo.
    echo  双击即可安装 Vision Engine 桌面版！
    echo.
    choice /c yo /n /m "  是否打开输出目录? [Y/n] " /t 5 /d y
    if !errorlevel! == 1 explorer "dist_electron"
    goto :done
)

echo  [?] 未找到 .exe 文件
explorer "dist_electron"

:done
echo.
pause
