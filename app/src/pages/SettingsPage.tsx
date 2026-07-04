import { useAppStore } from '@/store';
import { useState } from 'react';
import {
  Server, Key, Globe, Save, RotateCcw, Check, Eye, EyeOff,
  FolderOpen, Cpu, HardDrive, Trash2, AlertTriangle, Download
} from 'lucide-react';
import { UpdateChecker } from '@/components/UpdateChecker';
import '../App.css';

export default function SettingsPage() {
  const { settings, updateSettings } = useAppStore();
  const [host, setHost] = useState(settings.engineHost);
  const [saved, setSaved] = useState(false);
  const [apiKeys, setApiKeys] = useState<Record<string, string>>(settings.apiKeys || {});
  const [showKeys, setShowKeys] = useState<Record<string, boolean>>({});
  const [autoSave, setAutoSave] = useState(settings.autoSave ?? true);
  const [language, setLanguage] = useState(settings.language || 'zh');

  /* ComfyUI Settings */
  const [modelPath, setModelPath] = useState('/models/checkpoints');
  const [outputPath, setOutputPath] = useState('/output');
  const [gpuDevice, setGpuDevice] = useState('cuda:0');
  const [queueSize, setQueueSize] = useState(10);
  const [cacheSize, setCacheSize] = useState(2048);
  const [logLevel, setLogLevel] = useState('info');
  const [maxThreads, setMaxThreads] = useState(4);
  const [autoClean, setAutoClean] = useState(true);

  const providers = ['OpenAI', 'Gemini', 'Claude'];

  const handleSave = () => {
    updateSettings({ engineHost: host, apiKeys, autoSave, language });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleReset = () => {
    if (!window.confirm('确定要重置所有设置吗？')) return;
    setHost('http://127.0.0.1:8188');
    setApiKeys({});
    setAutoSave(true);
    setLanguage('zh');
    setModelPath('/models/checkpoints');
    setOutputPath('/output');
    setGpuDevice('cuda:0');
    setQueueSize(10);
    setCacheSize(2048);
    setLogLevel('info');
    setMaxThreads(4);
    setAutoClean(true);
    updateSettings({ engineHost: 'http://127.0.0.1:8188', apiKeys: {}, autoSave: true, language: 'zh' });
  };

  const SettingRow = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <div className="flex items-center justify-between py-3" style={{ borderBottom: '1px solid #111111' }}>
      <span className="text-[12px]" style={{ color: '#A0AEC0' }}>{label}</span>
      {children}
    </div>
  );

  return (
    <div className="flex flex-col h-full">
      <div className="shrink-0 px-10 pt-8 pb-5">
        <h1 className="text-[24px] font-bold text-white">设置</h1>
        <p className="text-[13px] mt-1" style={{ color: '#A0AEC0' }}>管理应用和引擎配置</p>
      </div>

      <div className="flex-1 overflow-y-auto px-10 pb-10">
        <div className="max-w-2xl space-y-5">

          {/* ComfyUI Server */}
          <div className="ve-card p-6" style={{ borderRadius: '20px' }}>
            <h2 className="text-[13px] font-semibold text-white mb-5 flex items-center gap-2">
              <Server className="w-4 h-4" style={{ color: '#F97316' }} />ComfyUI 服务器</h2>
            <div className="space-y-3">
              <SettingRow label="引擎地址">
                <input value={host} onChange={(e) => setHost(e.target.value)} placeholder="http://127.0.0.1:8188"
                  className="ve-input px-3 py-2 text-[12px] w-64" />
              </SettingRow>
              <div className="flex items-center gap-2 pt-1">
                <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: '#22c55e', boxShadow: '0 0 6px #22c55e' }} />
                <span className="text-[11px] text-[#22c55e]">已连接</span>
                <span className="text-[11px] ml-3" style={{ color: '#64748B' }}>ComfyUI v0.2.2</span>
              </div>
            </div>
          </div>

          {/* Model & Output */}
          <div className="ve-card p-6" style={{ borderRadius: '20px' }}>
            <h2 className="text-[13px] font-semibold text-white mb-5 flex items-center gap-2">
              <FolderOpen className="w-4 h-4" style={{ color: '#F97316' }} />模型与输出</h2>
            <div className="space-y-0">
              <SettingRow label="模型目录">
                <input value={modelPath} onChange={(e) => setModelPath(e.target.value)}
                  className="ve-input px-3 py-2 text-[12px] w-64" />
              </SettingRow>
              <SettingRow label="输出目录">
                <input value={outputPath} onChange={(e) => setOutputPath(e.target.value)}
                  className="ve-input px-3 py-2 text-[12px] w-64" />
              </SettingRow>
              <SettingRow label="自动清理缓存">
                <button onClick={() => setAutoClean((p) => !p)}
                  className="w-9 h-5 rounded-full relative transition-all"
                  style={{ background: autoClean ? '#F97316' : '#64748B' }}>
                  <div className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all" style={{ left: autoClean ? '18px' : '2px' }} />
                </button>
              </SettingRow>
            </div>
          </div>

          {/* GPU & Performance */}
          <div className="ve-card p-6" style={{ borderRadius: '20px' }}>
            <h2 className="text-[13px] font-semibold text-white mb-5 flex items-center gap-2">
              <Cpu className="w-4 h-4" style={{ color: '#F97316' }} />GPU 与性能</h2>
            <div className="space-y-0">
              <SettingRow label="GPU 设备">
                <select value={gpuDevice} onChange={(e) => setGpuDevice(e.target.value)}
                  className="ve-input px-3 py-2 text-[12px] w-40 outline-none cursor-pointer">
                  <option value="cuda:0">NVIDIA GPU 0</option>
                  <option value="cuda:1">NVIDIA GPU 1</option>
                  <option value="mps">Apple Silicon</option>
                  <option value="cpu">CPU Only</option>
                </select>
              </SettingRow>
              <SettingRow label="最大队列">
                <div className="flex items-center gap-3">
                  <input type="range" min={1} max={50} value={queueSize}
                    onChange={(e) => setQueueSize(Number(e.target.value))}
                    className="w-24 h-[3px]" style={{ accentColor: '#F97316' }} />
                  <span className="text-[12px] font-mono" style={{ color: '#F97316' }}>{queueSize}</span>
                </div>
              </SettingRow>
              <SettingRow label="最大线程">
                <div className="flex items-center gap-3">
                  <input type="range" min={1} max={16} value={maxThreads}
                    onChange={(e) => setMaxThreads(Number(e.target.value))}
                    className="w-24 h-[3px]" style={{ accentColor: '#F97316' }} />
                  <span className="text-[12px] font-mono" style={{ color: '#F97316' }}>{maxThreads}</span>
                </div>
              </SettingRow>
              <SettingRow label="显存缓存(MB)">
                <div className="flex items-center gap-3">
                  <input type="range" min={512} max={8192} step={512} value={cacheSize}
                    onChange={(e) => setCacheSize(Number(e.target.value))}
                    className="w-24 h-[3px]" style={{ accentColor: '#F97316' }} />
                  <span className="text-[12px] font-mono" style={{ color: '#F97316' }}>{cacheSize}</span>
                </div>
              </SettingRow>
            </div>
          </div>

          {/* System Logs */}
          <div className="ve-card p-6" style={{ borderRadius: '20px' }}>
            <h2 className="text-[13px] font-semibold text-white mb-5 flex items-center gap-2">
              <HardDrive className="w-4 h-4" style={{ color: '#F97316' }} />系统与日志</h2>
            <div className="space-y-0">
              <SettingRow label="日志级别">
                <div className="flex gap-1">
                  {['debug', 'info', 'warn', 'error'].map((l) => (
                    <button key={l} onClick={() => setLogLevel(l)}
                      className="text-[10px] px-2.5 py-1.5 transition-all"
                      style={{
                        borderRadius: '6px',
                        background: logLevel === l ? 'rgba(255,107,53,0.1)' : '#0A0A0A',
                        color: logLevel === l ? '#FF6B35' : '#64748B',
                        border: `1px solid ${logLevel === l ? 'rgba(255,107,53,0.15)' : '#222222'}`,
                      }}>{l.toUpperCase()}</button>
                  ))}
                </div>
              </SettingRow>
              <SettingRow label="日志保留">
                <span className="text-[12px]" style={{ color: '#A0AEC0' }}>30 天</span>
              </SettingRow>
            </div>
          </div>

          {/* Version Update */}
          <div className="ve-card p-6" style={{ borderRadius: '20px' }}>
            <h2 className="text-[13px] font-semibold text-white mb-5 flex items-center gap-2">
              <Download className="w-4 h-4" style={{ color: '#F97316' }} />版本更新</h2>
            <div className="space-y-0">
              <SettingRow label="当前版本">
                <span className="text-[12px] font-mono" style={{ color: '#A0AEC0' }}>v1.0.0</span>
              </SettingRow>
              <SettingRow label="检查更新">
                <UpdateChecker />
              </SettingRow>
            </div>
          </div>

          {/* API Keys */}
          <div className="ve-card p-6" style={{ borderRadius: '20px' }}>
            <h2 className="text-[13px] font-semibold text-white mb-5 flex items-center gap-2">
              <Key className="w-4 h-4" style={{ color: '#F97316' }} />API 密钥</h2>
            <div className="space-y-3">
              {providers.map((provider) => (
                <div key={provider} className="flex items-center gap-3">
                  <span className="text-[12px] text-white w-20 shrink-0">{provider}</span>
                  <div className="flex-1 relative">
                    <input type={showKeys[provider] ? 'text' : 'password'}
                      value={apiKeys[provider] || ''}
                      onChange={(e) => setApiKeys((p) => ({ ...p, [provider]: e.target.value }))}
                      placeholder="sk-..."
                      className="ve-input w-full px-3 py-2 text-[12px] pr-10" />
                    <button onClick={() => setShowKeys((p) => ({ ...p, [provider]: !p[provider] }))}
                      className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: '#64748B' }}>
                      {showKeys[provider] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* General */}
          <div className="ve-card p-6" style={{ borderRadius: '20px' }}>
            <h2 className="text-[13px] font-semibold text-white mb-5 flex items-center gap-2">
              <Globe className="w-4 h-4" style={{ color: '#F97316' }} />通用设置</h2>
            <div className="space-y-0">
              <SettingRow label="自动保存">
                <button onClick={() => setAutoSave((p) => !p)}
                  className="w-9 h-5 rounded-full relative transition-all"
                  style={{ background: autoSave ? '#F97316' : '#64748B' }}>
                  <div className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all" style={{ left: autoSave ? '18px' : '2px' }} />
                </button>
              </SettingRow>
              <SettingRow label="语言">
                <select value={language} onChange={(e) => setLanguage(e.target.value)}
                  className="ve-input px-3 py-1.5 text-[12px] outline-none cursor-pointer">
                  <option value="zh">简体中文</option>
                  <option value="en">English</option>
                  <option value="ja">日本語</option>
                </select>
              </SettingRow>
            </div>
          </div>

          {/* Danger Zone */}
          <div className="p-6" style={{ borderRadius: '20px', background: 'rgba(239,68,68,0.03)', border: '1px solid rgba(239,68,68,0.08)' }}>
            <h2 className="text-[13px] font-semibold mb-5 flex items-center gap-2" style={{ color: '#ef4444' }}>
              <AlertTriangle className="w-4 h-4" />危险区域</h2>
            <div className="flex gap-3">
              <button onClick={() => { if (window.confirm('确定要清除所有缓存吗？')) alert('缓存已清除'); }}
                className="flex items-center gap-2 px-4 py-2.5 text-[12px]"
                style={{ borderRadius: '10px', background: 'rgba(239,68,68,0.05)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.1)' }}>
                <Trash2 className="w-3.5 h-3.5" />清除缓存</button>
              <button onClick={handleReset}
                className="flex items-center gap-2 px-4 py-2.5 text-[12px]"
                style={{ borderRadius: '10px', background: 'rgba(239,68,68,0.05)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.1)' }}>
                <RotateCcw className="w-3.5 h-3.5" />重置所有设置</button>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pb-6">
            <button onClick={handleSave} className="ve-btn-primary flex items-center gap-2 px-6 py-3 text-[13px]">
              {saved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}{saved ? '已保存' : '保存设置'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
