/**
 * UpdateChecker - Auto update component with version checking,
 * download progress, changelog display, and one-click install.
 */
import { useState, useEffect, useCallback } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { getVersion } from '@tauri-apps/api/app';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import {
  Download, RefreshCw, CheckCircle, AlertCircle, Rocket, GitBranch, Calendar, Package,
  WifiOff, ExternalLink,
} from 'lucide-react';

interface VersionInfo {
  version: string;
  date: string;
  size: string;
  mandatory: boolean;
  changelog: string[];
  downloadUrl?: string;
}

export function UpdateChecker() {
  const [currentVersion, setCurrentVersion] = useState('');
  const [hasUpdate, setHasUpdate] = useState(false);
  const [versionInfo, setVersionInfo] = useState<VersionInfo | null>(null);
  const [checking, setChecking] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [progress, setProgress] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [error, setError] = useState('');
  const [lastChecked, setLastChecked] = useState<string | null>(null);

  // Get current version on mount
  useEffect(() => {
    getVersion().then(setCurrentVersion).catch(() => setCurrentVersion('1.0.5'));
  }, []);

  // Auto check on startup (delay 8s to not affect startup speed)
  useEffect(() => {
    const timer = setTimeout(() => handleCheck(false), 8000);
    return () => clearTimeout(timer);
  }, []);

  // Progress animation during install
  useEffect(() => {
    if (!installing) return;
    const interval = setInterval(() => {
      setProgress((p) => {
        if (p >= 95) return 95;
        return p + Math.random() * 8;
      });
    }, 300);
    return () => clearInterval(interval);
  }, [installing]);

  const parseVersion = (v: string): number[] =>
    v.replace(/^v/, '').split('.').map(Number);

  const compareVersion = (a: string, b: string): number => {
    const av = parseVersion(a);
    const bv = parseVersion(b);
    for (let i = 0; i < Math.max(av.length, bv.length); i++) {
      const diff = (av[i] || 0) - (bv[i] || 0);
      if (diff !== 0) return diff;
    }
    return 0;
  };

  const handleCheck = useCallback(async (showLatest = true) => {
    setChecking(true);
    setError('');
    try {
      // Try Tauri native updater first
      const [hasNew, ver, changelog] = await invoke<[boolean, string, string]>('check_update');
      if (hasNew && compareVersion(ver, currentVersion) > 0) {
        setHasUpdate(true);
        setVersionInfo({
          version: ver,
          date: new Date().toISOString().slice(0, 10),
          size: '计算中...',
          mandatory: false,
          changelog: changelog ? changelog.split('\n').filter(Boolean) : ['性能优化', 'Bug 修复'],
        });
        setDialogOpen(true);
      } else {
        // Fallback: check via backend API
        await checkViaBackend(showLatest);
      }
    } catch {
      // Tauri updater not configured, use backend
      await checkViaBackend(showLatest);
    } finally {
      setChecking(false);
      setLastChecked(new Date().toLocaleTimeString('zh-CN'));
    }
  }, [currentVersion]);

  async function checkViaBackend(showLatest: boolean) {
    try {
      const resp = await fetch('http://127.0.0.1:3456/api/update/check?version=' + currentVersion);
      if (!resp.ok) throw new Error('Backend unreachable');
      const data = await resp.json();
      if (data.hasUpdate && compareVersion(data.latestVersion, currentVersion) > 0) {
        setHasUpdate(true);
        setVersionInfo({
          version: data.latestVersion,
          date: data.releaseDate || new Date().toISOString().slice(0, 10),
          size: data.size || 'Unknown',
          mandatory: data.mandatory || false,
          changelog: data.changelog || ['新版本可用'],
          downloadUrl: data.downloadUrl,
        });
        setDialogOpen(true);
      } else if (showLatest) {
        setHasUpdate(false);
        setDialogOpen(true);
      }
    } catch {
      if (showLatest) {
        setError('无法连接到更新服务器，请检查网络或后端服务');
        setDialogOpen(true);
      }
    }
  }

  async function handleInstall() {
    setInstalling(true);
    setProgress(5);
    try {
      await invoke('install_update');
      setProgress(100);
    } catch {
      // Fallback: open download URL
      if (versionInfo?.downloadUrl) {
        const { open } = await import('@tauri-apps/plugin-shell');
        await open(versionInfo.downloadUrl);
        setError('已打开浏览器下载，请手动安装新版本');
      } else {
        setError('自动安装失败，请前往官网手动下载');
      }
      setInstalling(false);
    }
  }

  const handleDismiss = () => {
    setDialogOpen(false);
    // If mandatory, warn again
    if (versionInfo?.mandatory) {
      setTimeout(() => setDialogOpen(true), 60000);
    }
  };

  return (
    <>
      {/* Inline check button */}
      <div className="flex items-center gap-3">
        <Button
          variant="outline"
          size="sm"
          onClick={() => handleCheck(true)}
          disabled={checking}
          className="border-zinc-700 text-zinc-300 hover:bg-zinc-800 hover:text-white"
        >
          {checking ? (
            <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <Download className="h-4 w-4 mr-2" />
          )}
          {checking ? 'Checking...' : 'Check Update'}
        </Button>
        {hasUpdate && versionInfo && (
          <button
            onClick={() => setDialogOpen(true)}
            className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium"
            style={{
              borderRadius: '6px',
              background: 'rgba(255,107,53,0.1)',
              border: '1px solid rgba(255,107,53,0.2)',
              color: '#FF6B35',
            }}
          >
            <Rocket className="w-3 h-3" />
            v{versionInfo.version} available
          </button>
        )}
        {lastChecked && !hasUpdate && (
          <span className="text-[10px]" style={{ color: '#64748B' }}>
            Last check: {lastChecked}
          </span>
        )}
      </div>

      {/* Update Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent
          className="text-white max-w-lg"
          style={{ background: '#0A0A0A', border: '1px solid #222222' }}
        >
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-[16px]">
              {hasUpdate && versionInfo ? (
                <>
                  <Rocket className="h-5 w-5" style={{ color: '#FF6B35' }} />
                  New Version Available
                </>
              ) : error ? (
                <>
                  <WifiOff className="h-5 w-5 text-amber-400" />
                  Update Check Failed
                </>
              ) : (
                <>
                  <CheckCircle className="h-5 w-5 text-emerald-400" />
                  Up to Date
                </>
              )}
            </DialogTitle>
          </DialogHeader>

          <DialogDescription className="text-zinc-400 space-y-4">
            {/* Current version info */}
            <div
              className="flex items-center justify-between p-3"
              style={{
                borderRadius: '10px',
                background: '#111111',
                border: '1px solid #1A1A1A',
              }}
            >
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4" style={{ color: '#64748B' }} />
                <span className="text-[12px] text-zinc-300">Current</span>
              </div>
              <span className="text-[12px] font-mono text-zinc-400">
                v{currentVersion}
              </span>
            </div>

            {/* Has update */}
            {hasUpdate && versionInfo && (
              <>
                {/* Arrow */}
                <div className="flex justify-center">
                  <div
                    className="w-6 h-6 flex items-center justify-center"
                    style={{
                      borderRadius: '50%',
                      background: 'rgba(255,107,53,0.1)',
                      border: '1px solid rgba(255,107,53,0.2)',
                    }}
                  >
                    <Download className="w-3 h-3" style={{ color: '#FF6B35' }} />
                  </div>
                </div>

                {/* New version card */}\n                <div
                  className="p-4 space-y-3"
                  style={{
                    borderRadius: '12px',
                    background: 'rgba(255,107,53,0.04)',
                    border: '1px solid rgba(255,107,53,0.15)',
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[18px] font-bold" style={{ color: '#FF6B35' }}>
                      v{versionInfo.version}
                    </span>
                    {versionInfo.mandatory && (
                      <span
                        className="text-[10px] px-2 py-0.5 font-medium"
                        style={{
                          borderRadius: '4px',
                          background: 'rgba(239,68,68,0.1)',
                          color: '#ef4444',
                        }}
                      >
                        Required
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-4 text-[11px]" style={{ color: '#64748B' }}>
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {versionInfo.date}
                    </span>
                    <span className="flex items-center gap-1">
                      <Package className="w-3 h-3" />
                      {versionInfo.size}
                    </span>
                  </div>
                </div>

                {/* Changelog */}
                <div>
                  <h4 className="text-[12px] font-medium text-zinc-300 mb-2 flex items-center gap-1.5">
                    <GitBranch className="w-3.5 h-3.5" style={{ color: '#64748B' }} />
                    Changelog
                  </h4>
                  <ul className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                    {versionInfo.changelog.map((item, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2 text-[12px]"
                        style={{ color: '#A0AEC0' }}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0"
                          style={{ background: '#FF6B35' }}
                        />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            )}

            {/* Error state */}
            {error && (
              <div
                className="p-3 flex items-start gap-2"
                style={{
                  borderRadius: '8px',
                  background: 'rgba(239,68,68,0.06)',
                  border: '1px solid rgba(239,68,68,0.12)',
                }}
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                <p className="text-[12px] text-amber-400">{error}</p>
              </div>
            )}

            {/* Up to date state */}
            {!hasUpdate && !error && (
              <div className="text-center py-4">
                <CheckCircle className="w-10 h-10 mx-auto mb-3 text-emerald-400" style={{ opacity: 0.6 }} />
                <p className="text-[13px] text-zinc-300">
                  You are running the latest version
                </p>
                <p className="text-[11px] mt-1" style={{ color: '#64748B' }}>
                  v{currentVersion} · Vision Engine
                </p>
              </div>
            )}

            {/* Download progress */}
            {installing && (
              <div className="space-y-2">
                <Progress value={Math.min(progress, 100)} className="h-2" />
                <p className="text-[11px] text-center" style={{ color: '#64748B' }}>
                  {progress < 100
                    ? `Downloading... ${Math.round(Math.min(progress, 100))}%`
                    : 'Installing, please wait...'}
                </p>
              </div>
            )}
          </DialogDescription>

          <DialogFooter className="gap-2">
            {hasUpdate && versionInfo && !installing && (
              <>
                <Button
                  variant="outline"
                  onClick={handleDismiss}
                  className="border-zinc-700 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                >
                  {versionInfo.mandatory ? 'Remind Later' : 'Skip'}
                </Button>
                <Button
                  onClick={handleInstall}
                  className="text-white"
                  style={{
                    background: 'linear-gradient(135deg, #FF6B35, #C41E3A)',
                  }}
                >
                  <Download className="h-4 w-4 mr-2" />
                  Update Now
                </Button>
              </>
            )}
            {(error || (!hasUpdate && !installing)) && (
              <div className="flex gap-2 w-full justify-end">
                {error && versionInfo?.downloadUrl && (
                  <Button
                    variant="outline"
                    onClick={async () => {
                      const { open } = await import('@tauri-apps/plugin-shell');
                      await open(versionInfo.downloadUrl!);
                    }}
                    className="border-zinc-700 text-zinc-400 hover:bg-zinc-800"
                  >
                    <ExternalLink className="h-4 w-4 mr-2" />
                    Manual Download
                  </Button>
                )}
                <Button
                  onClick={() => setDialogOpen(false)}
                  className="bg-zinc-800 hover:bg-zinc-700 text-white"
                >
                  Got it
                </Button>
              </div>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
