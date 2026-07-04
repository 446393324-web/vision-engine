@echo off
REM ============================================
REM Vision Engine - Rollback to previous version
REM Usage: Double-click when upgrade breaks something
REM ============================================

echo ============================================
echo  Vision Engine - Rollback
echo ============================================
echo.

REM Find latest backup
if not exist ".backups\" (
    echo [X] No backups found
    pause
    exit /b 1
)

echo Available backups:
dir ".backups\" /b /ad | findstr "backup-"
echo.

set /p BACKUP_NAME="Enter backup folder name (e.g., backup-20250702-143000): "

set BACKUP_PATH=.backups\%BACKUP_NAME%
if not exist "%BACKUP_PATH%" (
    echo [X] Backup not found: %BACKUP_PATH%
    pause
    exit /b 1
)

echo.
echo [INFO] Rolling back from: %BACKUP_PATH%
echo [INFO] This will overwrite current files. Continue?
choice /c yn /n /m "[Y/n]: " /t 10 /d y
if %errorlevel% neq 1 (
    echo Cancelled.
    pause
    exit /b 0
)

REM Restore files
xcopy /E /I /Y "%BACKUP_PATH%\src\" "src\" >nul 2>nul
xcopy /E /I /Y "%BACKUP_PATH%\backend\" "backend\" >nul 2>nul
xcopy /E /I /Y "%BACKUP_PATH%\src-tauri\" "src-tauri\" >nul 2>nul
copy "%BACKUP_PATH%\package.json" ".\" >nul 2>nul
copy "%BACKUP_PATH%\.version" ".\" >nul 2>nul

echo.
echo [OK] Rollback complete!
echo Restart your application.
echo.
pause
