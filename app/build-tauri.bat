@echo off
chcp 65001 >nul
title Vision Engine - Tauri 桌面版构建
color 0A
mode con: cols=72 lines=40

:: ============================================================================
:: Vision Engine Tauri 桌面版 - 一键构建脚本
:: 要求: 已安装 Rust + Node.js
:: 输出: src-tauri/target/release/bundle/nsis/Vision-Engine_*.exe
:: ============================================================================

echo.
echo  ╔══════════════════════════════════════════════════════════════╗
echo  ║                                                              ║
echo  ║         Vision Engine - Tauri 桌面版构建                     ║
echo  ║         生成 .exe 安装程序（~3MB，极速启动）                 ║
echo  ║                                                              ║
echo  ╚══════════════════════════════════════════════════════════════╝
echo.

:: 检查 Rust
echo  [检查] Rust ...
rustc --version >nul 2>&1
if %errorlevel% neq 0 (
    echo  [X] 未检测到 Rust
    echo.
    echo  请安装 Rust:
    echo  https://rustup.rs/
    echo  或运行: curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs ^| sh
    pause
    exit /b 1
)
for /f "tokens=*" %%v in ('rustc --version') do echo  [OK] Rust %%v

:: 检查 Node.js
echo  [检查] Node.js ...
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo  [X] 未检测到 Node.js
    echo  请从 https://nodejs.org/ 下载安装
    pause
    exit /b 1
)
for /f "tokens=*" %%v in ('node --version') do echo  [OK] Node.js %%v
echo.

:: 检查 Tauri CLI
echo  [检查] Tauri CLI ...
npx tauri --version >nul 2>&1
if %errorlevel% neq 0 (
    echo  [INFO] 安装 Tauri CLI ...
    cd /d "%~dp0"
    npm install -D @tauri-apps/cli@latest --legacy-peer-deps
)
echo  [OK] Tauri CLI 就绪
echo.

:: ============================================================================
:: 步骤1: 安装前端依赖
:: ============================================================================
echo  ══════════════════════════════════════════════════════════════
echo  [步骤 1/5] 安装前端依赖...
echo  ══════════════════════════════════════════════════════════════
echo.
cd /d "%~dp0"
if not exist "node_modules" (
    npm install --legacy-peer-deps
) else (
    echo  [跳过] 前端依赖已存在
)
echo.

:: ============================================================================
:: 步骤2: 安装后端依赖
:: ============================================================================
echo  ══════════════════════════════════════════════════════════════
echo  [步骤 2/5] 安装后端依赖...
echo  ══════════════════════════════════════════════════════════════
echo.
cd backend
if not exist "node_modules" (
    npm install
) else (
    echo  [跳过] 后端依赖已存在
)
cd ..
echo.

:: ============================================================================
:: 步骤3: 构建前端
:: ============================================================================
echo  ══════════════════════════════════════════════════════════════
echo  [步骤 3/5] 构建前端...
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
:: 步骤4: Rust 依赖检查
:: ============================================================================
echo  ══════════════════════════════════════════════════════════════
echo  [步骤 4/5] 检查 Rust 依赖...
echo  ══════════════════════════════════════════════════════════════
echo.
cd src-tauri
cargo fetch
cd ..
echo  [OK] Rust 依赖就绪
echo.

:: ============================================================================
:: 步骤5: 构建 Tauri 安装包
:: ============================================================================
echo  ══════════════════════════════════════════════════════════════
echo  [步骤 5/5] 构建 Tauri 桌面安装包...
echo  ══════════════════════════════════════════════════════════════
echo.
echo  首次构建需要编译 Rust 代码，约 5-10 分钟...
echo  后续构建会快很多（约 1-2 分钟）
echo.

npx tauri build

if %errorlevel% neq 0 (
    echo.
    echo  [X] Tauri 构建失败
    echo.
    echo  常见问题:
    echo  1. WebView2 未安装: https://developer.microsoft.com/microsoft-edge/webview2/
    echo  2. Rust 版本过低: rustup update
    echo  3. 缺少 Visual Studio Build Tools
    echo     https://visualstudio.microsoft.com/downloads/#build-tools-for-visual-studio-2022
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
echo  ║   [OK] Tauri 桌面版构建完成！                                ║
echo  ║                                                              ║
echo  ╚══════════════════════════════════════════════════════════════╝
echo.

:: 查找生成的安装包
for %%f in ("src-tauri\target\release\bundle\nsis\*.exe") do (
    echo  安装包: %%f
    for %%z in (%%f) do echo  大小: %%~zz bytes
    echo.
    echo  双击即可安装 Vision Engine 桌面版！
    echo  安装包特点:
    echo    - 体积小巧（~3MB，不含浏览器）
    echo    - 可安装到 D 盘
    echo    - 自动创建桌面快捷方式
    echo    - 打开软件自动启动后端服务
    echo.
    choice /c yo /n /m "  是否打开输出目录? [Y/n] " /t 5 /d y
    if !errorlevel! == 1 explorer "src-tauri\target\release\bundle\nsis"
    goto :done
)

echo  [?] 未找到 .exe 文件，检查以下目录:
explorer "src-tauri\target\release\bundle"

:done
echo.
pause
