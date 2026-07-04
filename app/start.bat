@echo off
chcp 65001 >nul
title Vision Engine 一键启动
echo ==========================================
echo   Vision Engine - AI Video & Image Studio
echo   一键启动（后端 + 桌面版）
echo ==========================================
echo.

:: 设置路径
set "APP_DIR=%~dp0"
set "BACKEND_DIR=%APP_DIR%backend"
set "DESKTOP_EXE=%APP_DIR%src-tauri\target\release\vision-engine.exe"

:: 检查后端目录
if not exist "%BACKEND_DIR%\package.json" (
  echo [错误] 找不到后端目录: %BACKEND_DIR%
  echo 请确认 backend 文件夹存在。
  pause
  exit /b 1
)

:: 检查桌面程序
if not exist "%DESKTOP_EXE%" (
  echo [错误] 找不到桌面程序: %DESKTOP_EXE%
  echo 请先运行 cargo tauri build 编译桌面版。
  pause
  exit /b 1
)

echo [1/3] 正在启动后端服务（端口 3456）...
cd /d "%BACKEND_DIR%"
start "Vision Engine 后端" cmd /k "npm start"

echo [2/3] 等待后端启动（3秒）...
timeout /t 3 /nobreak >nul

echo [3/3] 正在启动桌面版...
cd /d "%APP_DIR%"
start "" "%DESKTOP_EXE%"

echo.
echo ==========================================
echo   启动完成！
echo   后端服务: http://127.0.0.1:3456
echo   桌面版已打开
echo ==========================================
echo.
echo 提示：
echo   - 后端窗口可以最小化，不要关闭
echo   - 关闭桌面版后，记得关闭后端窗口
echo.
pause
