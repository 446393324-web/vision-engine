@echo off
chcp 65001 >nul
title Vision Engine 一键升级
echo ==========================================
echo   Vision Engine 一键升级工具
echo ==========================================
echo.

:: 设置路径
set "APP_DIR=%~dp0"
set "BACKUP_DIR=%APP_DIR%backup"
set "NEW_VERSION_FILE=%~1"
set "TIMESTAMP=%date:~0,4%%date:~5,2%%date:~8,2%_%time:~0,2%%time:~3,2%%time:~6,2%"
set "TIMESTAMP=%TIMESTAMP: =0%"

:: 如果没有提供新版本文件，提示
if "%NEW_VERSION_FILE%"=="" (
  echo 用法: upgrade.bat ^<新版本tar.gz路径^>
  echo 示例: upgrade.bat D:\\下载\\ve-desktop-v1.0.4.tar.gz
  echo.
  echo 或者将 tar.gz 文件拖拽到 upgrade.bat 上
  pause
  exit /b 1
)

:: 检查新版本文件是否存在
if not exist "%NEW_VERSION_FILE%" (
  echo [错误] 找不到新版本文件: %NEW_VERSION_FILE%
  pause
  exit /b 1
)

echo [1/6] 创建备份目录...
if not exist "%BACKUP_DIR%" mkdir "%BACKUP_DIR%"
set "BACKUP_PATH=%BACKUP_DIR%\backup_%TIMESTAMP%"
mkdir "%BACKUP_PATH%"

echo [2/6] 备份当前版本（保留用户数据）...
:: 备份后端数据
copy "%APP_DIR%backend\.env" "%BACKUP_PATH%\" >nul 2>&1
xcopy /e /i /y "%APP_DIR%backend\uploads" "%BACKUP_PATH%\uploads\" >nul 2>&1
xcopy /e /i /y "%APP_DIR%backend\data" "%BACKUP_PATH%\data\" >nul 2>&1
:: 备份配置文件
copy "%APP_DIR%src-tauri\tauri.conf.json" "%BACKUP_PATH%\" >nul 2>&1
echo   备份完成: %BACKUP_PATH%

echo [3/6] 解压新版本...
:: 备份当前代码到临时目录
mkdir "%APP_DIR%temp_old_%TIMESTAMP%"
xcopy /e /i /y "%APP_DIR%src" "%APP_DIR%temp_old_%TIMESTAMP%\src\" >nul 2>&1
xcopy /e /i /y "%APP_DIR%src-tauri" "%APP_DIR%temp_old_%TIMESTAMP%\src-tauri\" >nul 2>&1
copy "%APP_DIR%package.json" "%APP_DIR%temp_old_%TIMESTAMP%\" >nul 2>&1
copy "%APP_DIR%tsconfig*.json" "%APP_DIR%temp_old_%TIMESTAMP%\" >nul 2>&1
:: 解压新版本
tar -xzf "%NEW_VERSION_FILE%" -C "%APP_DIR%temp_extract_%TIMESTAMP%"
if errorlevel 1 (
  echo [错误] 解压失败
  goto :rollback
)

echo [4/6] 覆盖更新文件...
xcopy /e /i /y "%APP_DIR%temp_extract_%TIMESTAMP%\app\src" "%APP_DIR%src\" >nul 2>&1
xcopy /e /i /y "%APP_DIR%temp_extract_%TIMESTAMP%\app\src-tauri" "%APP_DIR%src-tauri\" >nul 2>&1
copy /y "%APP_DIR%temp_extract_%TIMESTAMP%\app\package.json" "%APP_DIR%\" >nul 2>&1
copy /y "%APP_DIR%temp_extract_%TIMESTAMP%\app\tsconfig*.json" "%APP_DIR%\" >nul 2>&1
:: 恢复用户数据
copy /y "%BACKUP_PATH%\.env" "%APP_DIR%backend\" >nul 2>&1
xcopy /e /i /y "%BACKUP_PATH%\uploads" "%APP_DIR%backend\uploads\" >nul 2>&1
xcopy /e /i /y "%BACKUP_PATH%\data" "%APP_DIR%backend\data\" >nul 2>&1

echo [5/6] 安装依赖并重新编译...
cd /d "%APP_DIR%"
call npm install --no-package-lock
if errorlevel 1 (
  echo [错误] npm install 失败
  goto :rollback
)
cd /d "%APP_DIR%src-tauri"
call cargo tauri build
if errorlevel 1 (
  echo [错误] cargo tauri build 失败
  goto :rollback
)

echo [6/6] 清理临时文件...
rmdir /s /q "%APP_DIR%temp_old_%TIMESTAMP%" 2>nul
rmdir /s /q "%APP_DIR%temp_extract_%TIMESTAMP%" 2>nul

echo.
echo ==========================================
echo   升级成功！
echo   版本: %NEW_VERSION_FILE%
echo   备份: %BACKUP_PATH%
echo ==========================================
echo.
pause
exit /b 0

:rollback
echo.
echo [回滚] 恢复旧版本...
xcopy /e /i /y "%APP_DIR%temp_old_%TIMESTAMP%\src" "%APP_DIR%src\" >nul 2>&1
xcopy /e /i /y "%APP_DIR%temp_old_%TIMESTAMP%\src-tauri" "%APP_DIR%src-tauri\" >nul 2>&1
copy /y "%APP_DIR%temp_old_%TIMESTAMP%\package.json" "%APP_DIR%\" >nul 2>&1
copy /y "%APP_DIR%temp_old_%TIMESTAMP%\tsconfig*.json" "%APP_DIR%\" >nul 2>&1
rmdir /s /q "%APP_DIR%temp_old_%TIMESTAMP%" 2>nul
rmdir /s /q "%APP_DIR%temp_extract_%TIMESTAMP%" 2>nul
echo   已恢复到升级前状态
echo.
pause
exit /b 1
