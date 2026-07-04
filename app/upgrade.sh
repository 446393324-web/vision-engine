#!/bin/bash
# ============================================
# Vision Engine - One-Click Upgrade (Linux/Mac)
# Backs up, pulls latest, rebuilds
# Usage: ./upgrade.sh [--check-only]
# ============================================

set -e

CURRENT_VERSION=$(cat .version 2>/dev/null || echo "unknown")
echo "========================================"
echo "  Vision Engine - Upgrade"
echo "  Current: $CURRENT_VERSION"
echo "========================================"
echo ""

# Parse args
CHECK_ONLY=false
if [ "$1" = "--check-only" ]; then
    CHECK_ONLY=true
fi

# Step 1: Backup
echo "[Step 1/5] Creating backup..."
BACKUP_DIR=".backups/backup-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$BACKUP_DIR"
cp -r src backend src-tauri package.json .version "$BACKUP_DIR/" 2>/dev/null || true
echo "[OK] Backup: $BACKUP_DIR"
echo ""

if [ "$CHECK_ONLY" = true ]; then
    echo "Backup created. Use ./upgrade.sh to perform upgrade."
    exit 0
fi

# Step 2: Git pull
echo "[Step 2/5] Checking for updates..."
if [ -d ".git" ]; then
    git pull origin main 2>/dev/null || echo "[INFO] Git pull skipped"
else
    echo "[INFO] Not a git repo. Download latest tar.gz and extract here."
fi
echo ""

# Step 3: Dependencies
echo "[Step 3/5] Installing dependencies..."
npm install --legacy-peer-deps --no-package-lock
cd backend && npm install --no-package-lock && cd ..
echo "[OK] Dependencies installed"
echo ""

# Step 4: Build frontend
echo "[Step 4/5] Building frontend..."
npm run build
echo "[OK] Frontend built"
echo ""

# Step 5: Build Tauri
echo "[Step 5/5] Building Tauri desktop app..."
echo "This takes 5-10 minutes on first build..."
cd src-tauri && cargo tauri build && cd ..

echo ""
echo "========================================"
echo "[OK] Upgrade complete!"
echo "========================================"
echo ""
echo "Installer:"
ls src-tauri/target/release/bundle/nsis/*.exe 2>/dev/null || true
echo ""
echo "To rollback: ./rollback.sh"
echo ""
