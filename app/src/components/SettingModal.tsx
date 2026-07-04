import { useState, useEffect, useCallback } from 'react';
import {
  X, Server, Key, Globe, Cpu, Save, Check, Eye, EyeOff, AlertTriangle,
  Cloud, Monitor, Plus, Trash2, Edit3, Sparkles, ExternalLink,
  RefreshCw, Wand2, Bell, Database, Keyboard, Shield, Image, Clapperboard,
  Zap, HardDrive, Download, Upload, RotateCcw,
  CheckCircle, Copy, Moon, Sun, Wifi, Volume2,
  Film, Layers, Megaphone, Palette, Settings2, TrendingUp, ShoppingCart,
  Loader2
} from 'lucide-react';
import { useAppStore } from '@/store';
import type { ApiModelConfig } from '@/store';
import { getCapcutHost, setCapcutHost, checkCapcutConnection } from '@/services/capcutMateApi';

/* ===== Tabs ===== */
const tabs = [
  { id: 'server', label: '服务器', icon: Server },
  { id: 'api', label: 'API模型', icon: Key },
  { id: 'generation', label: '生成', icon: Wand2 },
  { id: 'integration', label: '集成', icon: Layers },
  { id: 'appearance', label: '外观', icon: Palette },
  { id: 'shortcuts', label: '快捷键', icon: Keyboard },
  { id: 'notification', label: '通知', icon: Bell },
  { id: 'performance', label: '性能', icon: Zap },
  { id: 'data', label: '数据', icon: Database },
  { id: 'privacy', label: '安全', icon: Shield },
  { id: 'advanced', label: '高级', icon: Cpu },
];

/* ===== Provider templates ===== */
const providerTemplates = [
  { id: 'openai', label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', docsUrl: 'https://platform.openai.com/docs' },
  { id: 'gemini', label: 'Google Gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1', docsUrl: 'https://ai.google.dev/gemini-api/docs' },
  { id: 'claude', label: 'Anthropic Claude', baseUrl: 'https://api.anthropic.com/v1', docsUrl: 'https://docs.anthropic.com' },
  { id: 'deepseek', label: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', docsUrl: 'https://platform.deepseek.com/docs' },
  { id: 'custom', label: '自定义 / Custom', baseUrl: '', docsUrl: '' },
];

const staticModels: Record<string, string[]> = {
  claude: ['claude-sonnet-4-20250514', 'claude-3-5-sonnet-20241022', 'claude-3-5-haiku-20241022', 'claude-3-opus-20240229', 'claude-3-sonnet-20240229'],
};

async function fetchModelsFromApi(providerId: string, apiKey: string, baseUrl: string): Promise<string[]> {
  try {
    if (providerId === 'gemini') {
      const url = `${baseUrl.replace(/\/+$/, '')}/models?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url);
      if (!res.ok) { const err = await res.json().catch(() => ({})); throw new Error(err.error?.message || `HTTP ${res.status}`); }
      const data = await res.json();
      if (!data.models || !Array.isArray(data.models)) return [];
      return data.models.map((m: any) => (m.name || '').replace(/^models\//, '')).filter((n: string) => n.startsWith('gemini')).sort();
    }
    if (providerId === 'openai' || providerId === 'deepseek' || providerId === 'custom') {
      const url = `${baseUrl.replace(/\/+$/, '')}/models`;
      const res = await fetch(url, { headers: { Authorization: `Bearer ${apiKey}` } });
      if (!res.ok) { const err = await res.json().catch(() => ({})); throw new Error(err.error?.message || `HTTP ${res.status}`); }
      const data = await res.json();
      if (!data.data || !Array.isArray(data.data)) return [];
      return data.data.map((m: any) => m.id || '').filter((n: string) => n && !n.includes('dall') && !n.includes('whisper') && !n.includes('tts') && !n.includes('embedding')).sort();
    }
    return staticModels[providerId] || [];
  } catch (err: any) { throw new Error(err.message || '网络请求失败'); }
}

/* ===== Toggle component ===== */
function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!value)} className="relative w-10 h-5.5 transition-all"
      style={{ borderRadius: '12px', background: value ? '#FF6B35' : '#333333' }}>
      <div className="absolute top-0.5 w-4.5 h-4.5 rounded-full bg-white transition-all"
        style={{ left: value ? 'calc(100% - 20px)' : '2px' }} />
    </button>
  );
}

/* ===== Section header ===== */
function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h4 className="text-[12px] font-semibold text-white mt-5 mb-3 flex items-center gap-2">{children}</h4>;
}

/* ===== Setting row ===== */
function SettingRow({ label, desc, children }: { label: string; desc?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between py-3" style={{ borderBottom: '1px solid #1A1A1A' }}>
      <div>
        <p className="text-[12px] text-white">{label}</p>
        {desc && <p className="text-[10px] mt-0.5" style={{ color: '#64748B' }}>{desc}</p>}
      </div>
      {children}
    </div>
  );
}

export default function SettingModal({ onClose }: { onClose: () => void }) {
  const {
    settings, updateSettings, servers, activeServerId, setActiveServer, updateServerStatus,
    apiModels, addApiModel, updateApiModel, removeApiModel,
  } = useAppStore();

  const [activeTab, setActiveTab] = useState('server');
  const [saved, setSaved] = useState(false);
  const [showKeys, setShowKeys] = useState<Record<string, boolean>>({});

  /* Server */
  const [host, setHost] = useState(settings.engineHost);
  const [rhKey, setRhKey] = useState(servers.find((s) => s.id === 'rh-48g')?.apiKey || '');
  const [checkingComfy, setCheckingComfy] = useState(false);

  /* Real ComfyUI health check */
  const checkLocalComfyUI = useCallback(async () => {
    setCheckingComfy(true);
    updateServerStatus('local', 'connecting');
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3000);
      const res = await fetch(`${host}/system_stats`, {
        method: 'GET',
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (res.ok) {
        updateServerStatus('local', 'connected');
      } else {
        updateServerStatus('local', 'disconnected');
      }
    } catch {
      updateServerStatus('local', 'disconnected');
    }
    setCheckingComfy(false);
  }, [host, updateServerStatus]);

  useEffect(() => {
    if (activeTab === 'server') {
      checkLocalComfyUI();
    }
  }, [activeTab, checkLocalComfyUI]);

  /* General → Appearance */
  const [autoSave, setAutoSave] = useState(settings.autoSave ?? true);
  const [language, setLanguage] = useState(settings.language || 'zh');
  const [theme, setTheme] = useState(settings.theme || 'dark');
  const [fontSize, setFontSize] = useState(settings.fontSize || 'medium');
  const [animations, setAnimations] = useState(settings.animations ?? true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(settings.sidebarCollapsed ?? false);

  /* Generation */
  const [defaultWorkflow, setDefaultWorkflow] = useState(settings.defaultWorkflow || 'video');
  const [defaultQuality, setDefaultQuality] = useState(settings.defaultQuality || 'high');
  const [parallelGen, setParallelGen] = useState(settings.parallelGen || 1);
  const [autoExport, setAutoExport] = useState(settings.autoExport ?? false);
  const [exportFormat, setExportFormat] = useState(settings.exportFormat || 'mp4');
  const [defaultResolution, setDefaultResolution] = useState(settings.defaultResolution || '1080p');
  const [defaultDuration, setDefaultDuration] = useState(settings.defaultDuration || 5);

  /* Integration */
  const [capcutHost, setCapcutHostLocal] = useState(getCapcutHost());
  const [capcutConnected, setCapcutConnected] = useState<boolean | null>(null);
  const [tiktokToken, setTiktokToken] = useState(settings.tiktokToken || '');
  const [showTiktokKey, setShowTiktokKey] = useState(false);

  /* Shortcuts */
  const [shortcuts] = useState<Record<string, string>>(settings.shortcuts || {
    'new-project': 'Ctrl+N', 'save': 'Ctrl+S', 'undo': 'Ctrl+Z', 'redo': 'Ctrl+Y',
    'play': 'Space', 'split': 'C', 'export': 'Ctrl+E', 'ai-generate': 'Ctrl+G',
    'toggle-chat': 'Ctrl+/',
  });

  /* Notification */
  const [notifGenComplete, setNotifGenComplete] = useState(settings.notifGenComplete ?? true);
  const [notifExportComplete, setNotifExportComplete] = useState(settings.notifExportComplete ?? true);
  const [notifTaskError, setNotifTaskError] = useState(settings.notifTaskError ?? true);
  const [notifNewTrend, setNotifNewTrend] = useState(settings.notifNewTrend ?? false);
  const [notifSound, setNotifSound] = useState(settings.notifSound ?? true);
  const [notifDesktop, setNotifDesktop] = useState(settings.notifDesktop ?? false);

  /* Performance */
  const [cacheSize, setCacheSize] = useState(settings.cacheSize || 500);
  const [previewQuality, setPreviewQuality] = useState(settings.previewQuality || 'medium');
  const [hardwareAccel, setHardwareAccel] = useState(settings.hardwareAccel ?? true);
  const [webgpu, setWebgpu] = useState(settings.webgpu ?? false);
  const [autoCleanup, setAutoCleanup] = useState(settings.autoCleanup ?? true);

  /* Data */
  const [exportingData, setExportingData] = useState(false);

  /* Privacy */
  const [maskApiKeys, setMaskApiKeys] = useState(settings.maskApiKeys ?? true);
  const [clearOnExit, setClearOnExit] = useState(settings.clearOnExit ?? false);

  /* API Model */
  const [showAddModel, setShowAddModel] = useState(false);
  const [editingModel, setEditingModel] = useState<ApiModelConfig | null>(null);
  const [fetchingModels, setFetchingModels] = useState<string | null>(null);
  const [fetchedModels, setFetchedModels] = useState<Record<string, string[]>>({});
  const [formProvider, setFormProvider] = useState('openai');
  const [formBaseUrl, setFormBaseUrl] = useState('');
  const [formApiKey, setFormApiKey] = useState('');
  const [formModelName, setFormModelName] = useState('');
  const [formImageInput, setFormImageInput] = useState(true);
  const [formToolCall, setFormToolCall] = useState(false);
  const [formReasoning, setFormReasoning] = useState(false);
  const [formInputTokens, setFormInputTokens] = useState('128K');
  const [formOutputTokens, setFormOutputTokens] = useState('16K');
  const [showFormKey, setShowFormKey] = useState(false);

  /* ===== Save ===== */
  const handleSave = () => {
    updateSettings({
      engineHost: host, autoSave, language, theme, fontSize, animations, sidebarCollapsed,
      defaultWorkflow, defaultQuality, parallelGen, autoExport, exportFormat, defaultResolution, defaultDuration,
      tiktokToken, shortcuts,
      notifGenComplete, notifExportComplete, notifTaskError, notifNewTrend, notifSound, notifDesktop,
      cacheSize, previewQuality, hardwareAccel, webgpu, autoCleanup,
      maskApiKeys, clearOnExit,
    });
    setCapcutHost(capcutHost);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  /* ===== Server handlers ===== */
  const handleConnectRH = () => {
    updateServerStatus('rh-48g', 'connecting');
    setTimeout(() => { updateServerStatus('rh-48g', 'connected', rhKey || 'rh-****-key'); setActiveServer('rh-48g'); }, 1500);
  };
  const handleDisconnectRH = () => { updateServerStatus('rh-48g', 'disconnected'); setActiveServer('local'); };

  /* ===== Model CRUD ===== */
  const resetForm = () => {
    setFormProvider('openai'); setFormBaseUrl(providerTemplates[0].baseUrl); setFormApiKey('');
    setFormModelName(''); setFormImageInput(true); setFormToolCall(false);
    setFormReasoning(false); setFormInputTokens('128K'); setFormOutputTokens('16K');
  };
  const openAddModel = () => { resetForm(); setEditingModel(null); setShowAddModel(true); };
  const openEditModel = (m: ApiModelConfig) => {
    setEditingModel(m); setFormProvider(m.providerId); setFormBaseUrl(m.baseUrl);
    setFormApiKey(m.apiKey); setFormModelName(m.modelName); setFormImageInput(m.imageInput);
    setFormToolCall(m.toolCall); setFormReasoning(m.reasoning);
    setFormInputTokens(m.inputTokens); setFormOutputTokens(m.outputTokens); setShowAddModel(true);
  };
  const handleSaveModel = () => {
    if (!formApiKey.trim()) { alert('请输入 API Key'); return; }
    if (!formModelName.trim()) { alert('请选择或输入模型名称'); return; }
    const tmpl = providerTemplates.find((p) => p.id === formProvider);
    const newModel: ApiModelConfig = {
      id: editingModel?.id || `m-${Date.now()}`, providerId: formProvider,
      providerLabel: tmpl?.label || '自定义', baseUrl: formBaseUrl || tmpl?.baseUrl || '',
      apiKey: formApiKey, modelName: formModelName, imageInput: formImageInput,
      toolCall: formToolCall, reasoning: formReasoning,
      inputTokens: formInputTokens, outputTokens: formOutputTokens,
    };
    editingModel ? updateApiModel(editingModel.id, newModel) : addApiModel(newModel);
    setShowAddModel(false); resetForm();
  };
  const handleFetchModels = async () => {
    if (!formApiKey.trim()) { alert('请先输入 API Key'); return; }
    setFetchingModels(formProvider);
    try {
      const models = await fetchModelsFromApi(formProvider, formApiKey, formBaseUrl);
      setFetchedModels((p) => ({ ...p, [formProvider]: models }));
      if (models.length > 0) { if (!formModelName) setFormModelName(models[0]); }
      else alert('未获取到可用模型，请检查 API Key 和接口地址');
    } catch (err: any) {
      alert(`获取模型列表失败：${err.message}\n\n请检查 API Key、接口地址和网络连接`);
    } finally { setFetchingModels(null); }
  };
  useEffect(() => { const tmpl = providerTemplates.find((p) => p.id === formProvider); if (tmpl && !editingModel) setFormBaseUrl(tmpl.baseUrl); }, [formProvider]);

  /* ===== CapCut check ===== */
  useEffect(() => {
    if (activeTab === 'integration') {
      checkCapcutConnection().then(setCapcutConnected).catch(() => setCapcutConnected(false));
    }
  }, [activeTab]);

  /* ===== Data export/import ===== */
  const handleExportData = () => {
    setExportingData(true);
    const data = localStorage.getItem('ve-v3-storage');
    if (data) {
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `vision-engine-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click(); URL.revokeObjectURL(url);
    }
    setTimeout(() => setExportingData(false), 500);
  };
  const handleImportData = () => {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = '.json';
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const data = JSON.parse(ev.target?.result as string);
          if (window.confirm('导入将覆盖当前所有数据，确定继续？')) {
            localStorage.setItem('ve-v3-storage', JSON.stringify(data));
            window.location.reload();
          }
        } catch { alert('文件格式错误'); }
      };
      reader.readAsText(file);
    };
    input.click();
  };

  /* ===== ESC close ===== */
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  /* ===== Toggle key show helper ===== */
  const toggleKey = (id: string) => setShowKeys((p) => ({ ...p, [id]: !p[id] }));

  const workflowOptions = [
    { id: 'video', label: '视频生成 (Wan 2.7 I2V)', icon: Film },
    { id: 'image', label: '商品套图 (FLUX)', icon: Image },
    { id: '3d', label: '3D模型 (Tripo 3.1)', icon: Sparkles },
  ];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)' }}>
      <div className="flex w-[780px] max-h-[88vh]" style={{ borderRadius: '20px', background: '#0A0A0A', border: '1px solid #222222', boxShadow: '0 20px 60px rgba(0,0,0,0.8)', overflow: 'hidden' }}>

        {/* LEFT: Tab nav */}
        <div className="w-[170px] shrink-0 p-3 space-y-0.5" style={{ borderRight: '1px solid #222222', background: '#050505' }}>
          <div className="px-3 py-3 mb-2">
            <h3 className="text-[14px] font-bold text-white flex items-center gap-2">
              <Settings2 className="w-4 h-4" style={{ color: '#FF6B35' }} />设置
            </h3>
            <p className="text-[10px] mt-1" style={{ color: '#64748B' }}>Vision Engine 配置</p>
          </div>
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <button key={t.id} onClick={() => setActiveTab(t.id)}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-[12px] transition-all"
                style={{ borderRadius: '10px', background: activeTab === t.id ? 'rgba(255,107,53,0.08)' : 'transparent', color: activeTab === t.id ? '#FF6B35' : '#A0AEC0', borderLeft: activeTab === t.id ? '2px solid #FF6B35' : '2px solid transparent' }}>
                <Icon className="w-3.5 h-3.5" />{t.label}
              </button>
            );
          })}
        </div>

        {/* RIGHT: Content */}
        <div className="flex-1 flex flex-col min-w-0">
          <div className="shrink-0 px-5 py-4 flex items-center justify-between" style={{ borderBottom: '1px solid #222222' }}>
            <h3 className="text-[14px] font-semibold text-white">{tabs.find((t) => t.id === activeTab)?.label}</h3>
            <button onClick={onClose} className="p-1 transition-colors hover:text-white" style={{ color: '#64748B' }}><X className="w-4 h-4" /></button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-1 scrollbar-none">

            {/* ===== SERVER TAB ===== */}
            {activeTab === 'server' && (
              <div>
                <SectionTitle><Monitor className="w-3.5 h-3.5" style={{ color: '#FF6B35' }} />算力服务器</SectionTitle>
                <div className="space-y-2">
                  {servers.map((s) => (
                    <div key={s.id} onClick={() => setActiveServer(s.id)}
                      className="flex items-center gap-3 p-4 cursor-pointer transition-all"
                      style={{ borderRadius: '14px', background: activeServerId === s.id ? 'rgba(255,107,53,0.04)' : '#111111', border: `1px solid ${activeServerId === s.id ? 'rgba(255,107,53,0.15)' : '#222222'}` }}>
                      <div className="w-10 h-10 flex items-center justify-center" style={{ borderRadius: '12px', background: s.id === 'local' ? 'rgba(34,197,94,0.08)' : 'rgba(59,130,246,0.08)' }}>
                        {s.id === 'local' ? <Monitor className="w-5 h-5" style={{ color: '#22c55e' }} /> : <Cloud className="w-5 h-5" style={{ color: '#3B82F6' }} />}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[12px] font-medium text-white">{s.name}</span>
                          {s.gpu && <span className="text-[9px] px-1.5 py-0.5" style={{ borderRadius: '4px', background: 'rgba(59,130,246,0.08)', color: '#3B82F6' }}>{s.gpu}</span>}
                        </div>
                        <span className="text-[10px]" style={{ color: '#64748B' }}>{s.id === 'local' ? settings.engineHost : 'https://runninghub.ai'}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full" style={{ background: s.status === 'connected' ? '#22c55e' : s.status === 'connecting' ? '#eab308' : '#374151', boxShadow: s.status === 'connected' ? '0 0 6px #22c55e' : 'none' }} />
                        <span className="text-[10px]" style={{ color: s.status === 'connected' ? '#22c55e' : s.status === 'connecting' ? '#eab308' : '#64748B' }}>
                          {s.status === 'connected' ? '已连接' : s.status === 'connecting' ? '连接中' : '未连接'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <SectionTitle><Cloud className="w-3.5 h-3.5" style={{ color: '#3B82F6' }} />RunningHub 云端算力</SectionTitle>
                <div className="p-4" style={{ borderRadius: '14px', background: '#111111', border: '1px solid #222222' }}>
                  <p className="text-[11px] mb-3" style={{ color: '#A0AEC0' }}>RTX 4090 48G 显存 · 高速推理 · 无需本地配置</p>
                  <div className="relative mb-3">
                    <input type={showKeys['rh'] ? 'text' : 'password'} value={rhKey} onChange={(e) => setRhKey(e.target.value)}
                      placeholder="输入 RunningHub API Key" className="ve-input w-full px-3 py-2 pr-10 text-[12px]" />
                    <button onClick={() => toggleKey('rh')} className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: '#64748B' }}>
                      {showKeys['rh'] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <div className="flex gap-2">
                    {servers.find((s) => s.id === 'rh-48g')?.status === 'connected' ? (
                      <button onClick={handleDisconnectRH} className="ve-btn-secondary flex items-center gap-1.5 px-4 py-2 text-[11px]"><Wifi className="w-3.5 h-3.5" />断开连接</button>
                    ) : (
                      <button onClick={handleConnectRH} className="ve-btn-primary flex items-center gap-1.5 px-4 py-2 text-[11px]"><Cloud className="w-3.5 h-3.5" />连接</button>
                    )}
                  </div>
                </div>

                <SectionTitle><Server className="w-3.5 h-3.5" style={{ color: '#FF6B35' }} />本地 ComfyUI</SectionTitle>
                <div className="p-4" style={{ borderRadius: '14px', background: '#111111', border: '1px solid #222222' }}>
                  <div className="flex items-center gap-3 mb-3">
                    <input type="text" value={host} onChange={(e) => setHost(e.target.value)} className="ve-input flex-1 px-3 py-2 text-[12px]" />
                    <span className="text-[10px] shrink-0" style={{ color: '#64748B' }}>默认: http://127.0.0.1:8188</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <p className="text-[10px]" style={{ color: '#64748B' }}>确保本地已启动 ComfyUI: python main.py</p>
                    <button
                      onClick={checkLocalComfyUI}
                      disabled={checkingComfy}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] transition-all"
                      style={{
                        borderRadius: '8px',
                        background: checkingComfy ? 'rgba(255,255,255,0.05)' : 'rgba(255,107,53,0.08)',
                        color: checkingComfy ? '#64748B' : '#FF6B35',
                        border: '1px solid rgba(255,107,53,0.15)',
                        opacity: checkingComfy ? 0.6 : 1,
                      }}
                    >
                      {checkingComfy ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                      {checkingComfy ? '检测中...' : '检测连接'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ===== API MODEL TAB ===== */}
            {activeTab === 'api' && (
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-[12px] font-semibold text-white">API 语言模型</h4>
                  <button onClick={openAddModel} className="ve-btn-primary flex items-center gap-1.5 px-3 py-1.5 text-[11px]"><Plus className="w-3.5 h-3.5" />添加模型</button>
                </div>

                {apiModels.length === 0 && (
                  <div className="flex flex-col items-center py-8">
                    <div className="w-12 h-12 flex items-center justify-center mb-3" style={{ borderRadius: '14px', background: 'rgba(255,107,53,0.06)', border: '1px solid rgba(255,107,53,0.1)' }}>
                      <Key className="w-6 h-6" style={{ color: '#FF6B35' }} />
                    </div>
                    <p className="text-[13px] font-medium text-white mb-1">暂无 API 模型</p>
                    <p className="text-[11px] max-w-xs text-center mb-4" style={{ color: '#64748B' }}>添加你的第一个 AI 模型，支持 OpenAI、Google Gemini、DeepSeek 等</p>
                  </div>
                )}

                {apiModels.map((m) => (
                  <div key={m.id} className="p-4 mb-3 transition-all" style={{ borderRadius: '12px', background: '#111111', border: '1px solid #222222' }}>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[12px] font-medium text-white">{m.modelName}</span>
                        <span className="text-[9px] px-1.5 py-0.5" style={{ borderRadius: '4px', background: 'rgba(255,107,53,0.08)', color: '#FF6B35' }}>{m.providerLabel}</span>
                        {m.apiKey && <span className="text-[9px] px-1.5 py-0.5" style={{ borderRadius: '4px', background: 'rgba(34,197,94,0.08)', color: '#22c55e' }}>已配置</span>}
                      </div>
                      <div className="flex items-center gap-1">
                        <button onClick={() => openEditModel(m)} className="p-1.5" style={{ color: '#64748B' }}><Edit3 className="w-3.5 h-3.5" /></button>
                        <button onClick={() => { if (window.confirm('确定删除？')) removeApiModel(m.id); }} className="p-1.5" style={{ color: '#64748B' }}><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 text-[10px]" style={{ color: '#64748B' }}>
                      <span>{m.baseUrl}</span><span>·</span><span>输入 {m.inputTokens}</span><span>·</span><span>输出 {m.outputTokens}</span>
                      {m.imageInput && <><span>·</span><span style={{ color: '#F97316' }}>图片输入</span></>}
                      {m.toolCall && <><span>·</span><span style={{ color: '#3B82F6' }}>工具调用</span></>}
                      {m.reasoning && <><span>·</span><span style={{ color: '#a855f7' }}>推理模式</span></>}
                    </div>
                  </div>
                ))}

                {/* Add/Edit Form */}
                {showAddModel && (
                  <div className="p-5 mt-4" style={{ borderRadius: '16px', background: '#111111', border: '1px solid #FF6B35' }}>
                    <h4 className="text-[13px] font-semibold text-white mb-4">{editingModel ? '编辑模型' : '添加模型'}</h4>
                    <div className="grid grid-cols-2 gap-4 mb-4">
                      <div><label className="text-[11px] mb-1.5 block" style={{ color: '#A0AEC0' }}>提供商</label>
                        <select value={formProvider} onChange={(e) => setFormProvider(e.target.value)} className="ve-input w-full px-3 py-2 text-[12px]">
                          {providerTemplates.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                        </select>
                      </div>
                      <div><label className="text-[11px] mb-1.5 block" style={{ color: '#A0AEC0' }}>接口地址</label>
                        <input value={formBaseUrl} onChange={(e) => setFormBaseUrl(e.target.value)} placeholder="自动填充" className="ve-input w-full px-3 py-2 text-[12px]" /></div>
                    </div>
                    <div className="grid grid-cols-2 gap-4 mb-4">
                      <div><label className="text-[11px] mb-1.5 block" style={{ color: '#A0AEC0' }}>API Key *</label>
                        <div className="relative">
                          <input type={showFormKey ? 'text' : 'password'} value={formApiKey} onChange={(e) => setFormApiKey(e.target.value)} placeholder="sk-..." className="ve-input w-full px-3 py-2 pr-10 text-[12px]" />
                          <button onClick={() => setShowFormKey(!showFormKey)} className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: '#64748B' }}>{showFormKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>
                        </div>
                      </div>
                      <div><label className="text-[11px] mb-1.5 block" style={{ color: '#A0AEC0' }}>模型名称 *</label>
                        <div className="flex gap-2">
                          <select value={formModelName} onChange={(e) => setFormModelName(e.target.value)} className="ve-input flex-1 px-3 py-2 text-[12px]">
                            <option value="">{(fetchedModels[formProvider]?.length || 0) > 0 ? `识别到 ${fetchedModels[formProvider].length} 个模型` : '先点击识别模型'}</option>
                            {(fetchedModels[formProvider] || []).map((model) => <option key={model} value={model}>{model}</option>)}
                          </select>
                          <button onClick={handleFetchModels} disabled={fetchingModels === formProvider}
                            className="px-3 py-2 text-[11px] flex items-center gap-1 shrink-0"
                            style={{ borderRadius: '10px', background: 'rgba(249,115,22,0.08)', color: '#FF6B35', border: '1px solid rgba(249,115,22,0.15)' }}>
                            <RefreshCw className={`w-3 h-3 ${fetchingModels === formProvider ? 'animate-spin' : ''}`} />{fetchingModels === formProvider ? '识别中' : '识别'}
                          </button>
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-3 mb-4">
                      {[
                        { label: '图片输入', value: formImageInput, set: setFormImageInput },
                        { label: '工具调用', value: formToolCall, set: setFormToolCall },
                        { label: '推理模式', value: formReasoning, set: setFormReasoning },
                      ].map((f) => (
                        <button key={f.label} onClick={() => f.set(!f.value)}
                          className="flex items-center gap-2 px-3 py-2 text-[11px]"
                          style={{ borderRadius: '10px', background: f.value ? 'rgba(249,115,22,0.06)' : '#0A0A0A', border: `1px solid ${f.value ? 'rgba(249,115,22,0.2)' : '#222222'}`, color: f.value ? '#FF6B35' : '#64748B' }}>
                          <span className="w-3 h-3 flex items-center justify-center" style={{ borderRadius: '4px', background: f.value ? '#FF6B35' : '#333333' }}>{f.value && <Check className="w-2 h-2 text-white" />}</span>{f.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <button onClick={handleSaveModel} className="ve-btn-primary flex items-center gap-1.5 px-4 py-2 text-[11px]"><Save className="w-3.5 h-3.5" />保存</button>
                      <button onClick={() => setShowAddModel(false)} className="ve-btn-secondary flex items-center gap-1.5 px-4 py-2 text-[11px]">取消</button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ===== GENERATION TAB ===== */}
            {activeTab === 'generation' && (
              <div>
                <SectionTitle><Wand2 className="w-3.5 h-3.5" style={{ color: '#FF6B35' }} />生成配置</SectionTitle>

                <SettingRow label="默认工作流" desc="打开创作工作室时的默认模式">
                  <div className="flex gap-1.5">
                    {workflowOptions.map((w) => {
                      const Icon = w.icon;
                      return (
                        <button key={w.id} onClick={() => setDefaultWorkflow(w.id)}
                          className="flex items-center gap-1.5 px-3 py-2 text-[11px] transition-all"
                          style={{ borderRadius: '10px', background: defaultWorkflow === w.id ? 'rgba(249,115,22,0.08)' : '#111111', border: `1px solid ${defaultWorkflow === w.id ? 'rgba(249,115,22,0.2)' : '#222222'}`, color: defaultWorkflow === w.id ? '#FF6B35' : '#64748B' }}>
                          <Icon className="w-3 h-3" />{w.label}
                        </button>
                      );
                    })}
                  </div>
                </SettingRow>

                <SettingRow label="默认画质" desc="生成视频/图片的默认质量等级">
                  <div className="flex gap-1.5">
                    {[{ id: 'draft', label: '草稿' }, { id: 'medium', label: '标准' }, { id: 'high', label: '高清' }, { id: 'ultra', label: '超清' }].map((q) => (
                      <button key={q.id} onClick={() => setDefaultQuality(q.id)}
                        className="px-3 py-1.5 text-[11px] transition-all"
                        style={{ borderRadius: '8px', background: defaultQuality === q.id ? 'rgba(249,115,22,0.08)' : '#111111', border: `1px solid ${defaultQuality === q.id ? 'rgba(249,115,22,0.2)' : '#222222'}`, color: defaultQuality === q.id ? '#FF6B35' : '#64748B' }}>
                        {q.label}
                      </button>
                    ))}
                  </div>
                </SettingRow>

                <SettingRow label="默认分辨率" desc="视频输出的默认分辨率">
                  <div className="flex gap-1.5">
                    {['720p', '1080p', '1440p', '4K'].map((r) => (
                      <button key={r} onClick={() => setDefaultResolution(r)}
                        className="px-3 py-1.5 text-[11px] transition-all"
                        style={{ borderRadius: '8px', background: defaultResolution === r ? 'rgba(249,115,22,0.08)' : '#111111', border: `1px solid ${defaultResolution === r ? 'rgba(249,115,22,0.2)' : '#222222'}`, color: defaultResolution === r ? '#FF6B35' : '#64748B' }}>
                        {r}
                      </button>
                    ))}
                  </div>
                </SettingRow>

                <SettingRow label="默认视频时长" desc="视频生成的默认长度（秒）">
                  <div className="flex items-center gap-3">
                    <input type="range" min={3} max={30} value={defaultDuration} onChange={(e) => setDefaultDuration(Number(e.target.value))} className="w-24" />
                    <span className="text-[12px] text-white w-10">{defaultDuration}s</span>
                  </div>
                </SettingRow>

                <SettingRow label="并行生成数" desc="同时运行的生成任务数量（需足够显存）">
                  <div className="flex items-center gap-3">
                    <input type="range" min={1} max={4} value={parallelGen} onChange={(e) => setParallelGen(Number(e.target.value))} className="w-20" />
                    <span className="text-[12px] text-white w-6">{parallelGen}</span>
                  </div>
                </SettingRow>

                <SectionTitle><Download className="w-3.5 h-3.5" style={{ color: '#22c55e' }} />导出设置</SectionTitle>

                <SettingRow label="生成后自动导出" desc="ComfyUI 渲染完成后自动保存到下载目录">
                  <Toggle value={autoExport} onChange={setAutoExport} />
                </SettingRow>

                <SettingRow label="默认导出格式" desc="视频导出格式">
                  <div className="flex gap-1.5">
                    {['mp4', 'mov', 'webm', 'gif'].map((f) => (
                      <button key={f} onClick={() => setExportFormat(f)}
                        className="px-3 py-1.5 text-[11px] uppercase transition-all"
                        style={{ borderRadius: '8px', background: exportFormat === f ? 'rgba(249,115,22,0.08)' : '#111111', border: `1px solid ${exportFormat === f ? 'rgba(249,115,22,0.2)' : '#222222'}`, color: exportFormat === f ? '#FF6B35' : '#64748B' }}>
                        {f}
                      </button>
                    ))}
                  </div>
                </SettingRow>

                <div className="mt-4 p-4" style={{ borderRadius: '12px', background: 'rgba(249,115,22,0.03)', border: '1px solid rgba(249,115,22,0.08)' }}>
                  <p className="text-[11px] flex items-center gap-1.5" style={{ color: '#A0AEC0' }}>
                    <Sparkles className="w-3 h-3" style={{ color: '#FF6B35' }} />
                    画质说明：草稿（最快，低质量预览）→ 标准（平衡速度和质量）→ 高清（高质量输出）→ 超清（最佳质量，渲染最慢）
                  </p>
                </div>
              </div>
            )}

            {/* ===== INTEGRATION TAB ===== */}
            {activeTab === 'integration' && (
              <div>
                <SectionTitle><Clapperboard className="w-3.5 h-3.5" style={{ color: '#FF6B35' }} />CapCut Mate</SectionTitle>
                <div className="p-4 mb-4" style={{ borderRadius: '14px', background: '#111111', border: '1px solid #222222' }}>
                  <div className="flex items-center gap-2 mb-3">
                    <span className="text-[12px] text-white font-medium">本地服务地址</span>
                    {capcutConnected === true && <span className="flex items-center gap-1 text-[10px]" style={{ color: '#22c55e' }}><CheckCircle className="w-3 h-3" />已连接</span>}
                    {capcutConnected === false && <span className="flex items-center gap-1 text-[10px]" style={{ color: '#F97316' }}><AlertTriangle className="w-3 h-3" />未连接</span>}
                    {capcutConnected === null && <span className="flex items-center gap-1 text-[10px]" style={{ color: '#64748B' }}><RefreshCw className="w-3 h-3 animate-spin" />检测中</span>}
                  </div>
                  <div className="flex items-center gap-2 mb-3">
                    <input value={capcutHost} onChange={(e) => setCapcutHostLocal(e.target.value)}
                      className="ve-input flex-1 px-3 py-2 text-[12px]" />
                    <button onClick={() => { setCapcutHost(capcutHost); checkCapcutConnection().then(setCapcutConnected); }}
                      className="px-3 py-2 text-[11px]" style={{ borderRadius: '8px', background: 'rgba(249,115,22,0.08)', color: '#FF6B35', border: '1px solid rgba(249,115,22,0.15)' }}>
                      测试
                    </button>
                  </div>
                  <p className="text-[10px]" style={{ color: '#64748B' }}>需要本地启动 CapCut Mate 服务。git clone https://github.com/Hommy-master/capcut-mate</p>
                </div>

                <SectionTitle><TrendingUp className="w-3.5 h-3.5" style={{ color: '#3B82F6' }} />TikTok Business API</SectionTitle>
                <div className="p-4 mb-4" style={{ borderRadius: '14px', background: '#111111', border: '1px solid #222222' }}>
                  <p className="text-[11px] mb-2" style={{ color: '#A0AEC0' }}>用于爆款社区和电商运营数据同步</p>
                  <div className="relative mb-2">
                    <input type={showTiktokKey ? 'text' : 'password'} value={tiktokToken} onChange={(e) => setTiktokToken(e.target.value)}
                      placeholder="输入 TikTok Business API Token" className="ve-input w-full px-3 py-2 pr-10 text-[12px]" />
                    <button onClick={() => setShowTiktokKey(!showTiktokKey)} className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: '#64748B' }}>
                      {showTiktokKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <a href="https://business-api.tiktok.com/portal/docs/marketing-api-get-started/v1.3" target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-1 text-[10px] transition-colors hover:text-[#FF6B35]" style={{ color: '#64748B' }}>
                    <ExternalLink className="w-3 h-3" />查看 TikTok Business API 文档
                  </a>
                </div>

                <SectionTitle><ShoppingCart className="w-3.5 h-3.5" style={{ color: '#22c55e' }} />TikTok Shop Partner API</SectionTitle>
                <div className="p-4" style={{ borderRadius: '14px', background: '#111111', border: '1px solid #222222' }}>
                  <p className="text-[11px] mb-2" style={{ color: '#A0AEC0' }}>Connect to TikTok Shop Partner API for e-commerce data sync</p>
                  <p className="text-[10px]" style={{ color: '#64748B' }}>API 地址: https://partner.tiktokshop.com/  ·  等待 API 申请完成</p>
                </div>
              </div>
            )}

            {/* ===== APPEARANCE TAB ===== */}
            {activeTab === 'appearance' && (
              <div>
                <SectionTitle><Palette className="w-3.5 h-3.5" style={{ color: '#FF6B35' }} />外观主题</SectionTitle>

                <SettingRow label="主题模式" desc="全局界面亮度">
                  <div className="flex gap-1.5">
                    {[
                      { id: 'dark', label: '深色', icon: Moon },
                      { id: 'dim', label: '夜间', icon: Sun },
                    ].map((t) => {
                      const Icon = t.icon;
                      return (
                        <button key={t.id} onClick={() => setTheme(t.id as 'dark' | 'dim')}
                          className="flex items-center gap-1.5 px-3 py-2 text-[11px] transition-all"
                          style={{ borderRadius: '10px', background: theme === t.id ? 'rgba(249,115,22,0.08)' : '#111111', border: `1px solid ${theme === t.id ? 'rgba(249,115,22,0.2)' : '#222222'}`, color: theme === t.id ? '#FF6B35' : '#64748B' }}>
                          <Icon className="w-3 h-3" />{t.label}
                        </button>
                      );
                    })}
                  </div>
                </SettingRow>

                <SettingRow label="界面字体大小" desc="全局文字大小调整">
                  <div className="flex gap-1.5">
                    {[{ id: 'small', label: '小' }, { id: 'medium', label: '中' }, { id: 'large', label: '大' }].map((s) => (
                      <button key={s.id} onClick={() => setFontSize(s.id)}
                        className="px-3 py-1.5 text-[11px] transition-all"
                        style={{ borderRadius: '8px', background: fontSize === s.id ? 'rgba(249,115,22,0.08)' : '#111111', border: `1px solid ${fontSize === s.id ? 'rgba(249,115,22,0.2)' : '#222222'}`, color: fontSize === s.id ? '#FF6B35' : '#64748B' }}>
                        {s.label}
                      </button>
                    ))}
                  </div>
                </SettingRow>

                <SettingRow label="动画效果" desc="界面过渡动画开关">
                  <Toggle value={animations} onChange={setAnimations} />
                </SettingRow>

                <SettingRow label="侧边栏默认折叠" desc="启动时侧边栏自动收起">
                  <Toggle value={sidebarCollapsed} onChange={setSidebarCollapsed} />
                </SettingRow>

                <SectionTitle><Globe className="w-3.5 h-3.5" style={{ color: '#3B82F6' }} />语言与区域</SectionTitle>

                <SettingRow label="界面语言" desc="">
                  <select value={language} onChange={(e) => setLanguage(e.target.value)} className="ve-input px-3 py-2 text-[12px]" style={{ minWidth: 120 }}>
                    <option value="zh">简体中文</option>
                    <option value="en">English</option>
                  </select>
                </SettingRow>

                <SectionTitle><HardDrive className="w-3.5 h-3.5" style={{ color: '#22c55e' }} />自动保存</SectionTitle>
                <SettingRow label="自动保存工作区状态" desc="定时保存当前工作进度">
                  <Toggle value={autoSave} onChange={setAutoSave} />
                </SettingRow>
              </div>
            )}

            {/* ===== SHORTCUTS TAB ===== */}
            {activeTab === 'shortcuts' && (
              <div>
                <SectionTitle><Keyboard className="w-3.5 h-3.5" style={{ color: '#FF6B35' }} />键盘快捷键</SectionTitle>
                <p className="text-[11px] mb-4" style={{ color: '#64748B' }}>点击快捷键可修改，支持 Ctrl / Shift / Alt 组合键</p>

                <div className="space-y-1">
                  {[
                    { key: 'new-project', label: '新建项目', desc: '在 CapCut Mate 创建新项目', default: 'Ctrl+N' },
                    { key: 'save', label: '保存', desc: '保存当前草稿', default: 'Ctrl+S' },
                    { key: 'undo', label: '撤销', desc: '撤销上一步操作', default: 'Ctrl+Z' },
                    { key: 'redo', label: '重做', desc: '恢复撤销的操作', default: 'Ctrl+Y' },
                    { key: 'play', label: '播放/暂停', desc: '时间线播放控制', default: 'Space' },
                    { key: 'split', label: '分割片段', desc: '在播放头位置分割选中片段', default: 'C' },
                    { key: 'delete', label: '删除片段', desc: '删除选中时间线片段', default: 'Delete' },
                    { key: 'export', label: '导出视频', desc: '导出当前时间线', default: 'Ctrl+E' },
                    { key: 'ai-generate', label: 'AI 生成', desc: '提交 ComfyUI 生成任务', default: 'Ctrl+G' },
                    { key: 'screenshot', label: '截图', desc: '捕获预览区域画面', default: 'Ctrl+P' },
                    { key: 'toggle-chat', label: '切换 AI 助手', desc: '显示/隐藏右下角助手', default: 'Ctrl+/' },
                    { key: 'fullscreen', label: '全屏预览', desc: '预览区域全屏', default: 'F' },
                    { key: 'zoom-in', label: '放大时间线', desc: '时间线缩放增大', default: 'Ctrl+=' },
                    { key: 'zoom-out', label: '缩小时间线', desc: '时间线缩放减小', default: 'Ctrl+-' },
                  ].map((sc) => (
                    <div key={sc.key} className="flex items-center justify-between py-2.5 px-3" style={{ borderBottom: '1px solid #1A1A1A', borderRadius: '8px' }}>
                      <div>
                        <p className="text-[12px] text-white">{sc.label}</p>
                        <p className="text-[9px]" style={{ color: '#64748B' }}>{sc.desc}</p>
                      </div>
                      <kbd className="px-2.5 py-1 text-[10px] font-mono"
                        style={{ borderRadius: '6px', background: '#1A1A1A', color: '#A0AEC0', border: '1px solid #333333' }}>
                        {shortcuts[sc.key] || sc.default}
                      </kbd>
                    </div>
                  ))}
                </div>

                <div className="mt-4 p-3" style={{ borderRadius: '10px', background: 'rgba(249,115,22,0.03)', border: '1px solid rgba(249,115,22,0.08)' }}>
                  <p className="text-[10px] flex items-center gap-1.5" style={{ color: '#64748B' }}>
                    <Keyboard className="w-3 h-3" style={{ color: '#FF6B35' }} />
                    快捷键全局生效，在任何页面都可使用。后续版本将支持自定义修改。
                  </p>
                </div>
              </div>
            )}

            {/* ===== NOTIFICATION TAB ===== */}
            {activeTab === 'notification' && (
              <div>
                <SectionTitle><Bell className="w-3.5 h-3.5" style={{ color: '#FF6B35' }} />通知设置</SectionTitle>

                <SettingRow label="生成完成通知" desc="ComfyUI 渲染完成后弹窗提醒">
                  <Toggle value={notifGenComplete} onChange={setNotifGenComplete} />
                </SettingRow>

                <SettingRow label="导出完成通知" desc="视频导出完成后弹窗提醒">
                  <Toggle value={notifExportComplete} onChange={setNotifExportComplete} />
                </SettingRow>

                <SettingRow label="任务异常通知" desc="自动化任务出错时提醒">
                  <Toggle value={notifTaskError} onChange={setNotifTaskError} />
                </SettingRow>

                <SettingRow label="新爆款提醒" desc="监控到新的爆款视频时通知">
                  <Toggle value={notifNewTrend} onChange={setNotifNewTrend} />
                </SettingRow>

                <SectionTitle><Volume2 className="w-3.5 h-3.5" style={{ color: '#3B82F6' }} />声音与弹窗</SectionTitle>

                <SettingRow label="通知音效" desc="播放提示音">
                  <Toggle value={notifSound} onChange={setNotifSound} />
                </SettingRow>

                <SettingRow label="桌面通知" desc="使用系统原生通知（需浏览器授权）">
                  <Toggle value={notifDesktop} onChange={setNotifDesktop} />
                </SettingRow>

                <div className="mt-4 p-3" style={{ borderRadius: '10px', background: 'rgba(59,130,246,0.03)', border: '1px solid rgba(59,130,246,0.08)' }}>
                  <p className="text-[10px] flex items-center gap-1.5" style={{ color: '#64748B' }}>
                    <Megaphone className="w-3 h-3" style={{ color: '#3B82F6' }} />
                    所有通知会同时显示在 AI 助手聊天中，确保你不会错过重要事件。
                  </p>
                </div>
              </div>
            )}

            {/* ===== PERFORMANCE TAB ===== */}
            {activeTab === 'performance' && (
              <div>
                <SectionTitle><Zap className="w-3.5 h-3.5" style={{ color: '#FF6B35' }} />渲染性能</SectionTitle>

                <SettingRow label="硬件加速" desc="使用 GPU 加速预览和渲染">
                  <Toggle value={hardwareAccel} onChange={setHardwareAccel} />
                </SettingRow>

                <SettingRow label="WebGPU 支持" desc="实验性功能，使用浏览器 WebGPU API（Chrome 113+）">
                  <Toggle value={webgpu} onChange={setWebgpu} />
                </SettingRow>

                <SettingRow label="预览画质" desc="时间线预览的渲染质量">
                  <div className="flex gap-1.5">
                    {[{ id: 'low', label: '低' }, { id: 'medium', label: '中' }, { id: 'high', label: '高' }].map((q) => (
                      <button key={q.id} onClick={() => setPreviewQuality(q.id)}
                        className="px-3 py-1.5 text-[11px] transition-all"
                        style={{ borderRadius: '8px', background: previewQuality === q.id ? 'rgba(249,115,22,0.08)' : '#111111', border: `1px solid ${previewQuality === q.id ? 'rgba(249,115,22,0.2)' : '#222222'}`, color: previewQuality === q.id ? '#FF6B35' : '#64748B' }}>
                        {q.label}
                      </button>
                    ))}
                  </div>
                </SettingRow>

                <SectionTitle><HardDrive className="w-3.5 h-3.5" style={{ color: '#22c55e' }} />缓存管理</SectionTitle>

                <SettingRow label="缓存上限" desc={`自动清理超出限制的缓存（当前: ${cacheSize}MB）`}>
                  <div className="flex items-center gap-3">
                    <input type="range" min={100} max={2000} step={100} value={cacheSize} onChange={(e) => setCacheSize(Number(e.target.value))} className="w-24" />
                    <span className="text-[12px] text-white w-16">{cacheSize}MB</span>
                  </div>
                </SettingRow>

                <SettingRow label="自动清理缓存" desc="退出时自动清理过期缓存文件">
                  <Toggle value={autoCleanup} onChange={setAutoCleanup} />
                </SettingRow>

                <div className="mt-3 p-3" style={{ borderRadius: '10px', background: '#111111', border: '1px solid #222222' }}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <HardDrive className="w-4 h-4" style={{ color: '#64748B' }} />
                      <span className="text-[11px]" style={{ color: '#A0AEC0' }}>当前缓存使用</span>
                    </div>
                    <span className="text-[11px]" style={{ color: '#64748B' }}>估算中...</span>
                  </div>
                  <div className="mt-2 h-1.5" style={{ borderRadius: '4px', background: '#222222', overflow: 'hidden' }}>
                    <div className="h-full" style={{ width: '12%', borderRadius: '4px', background: 'linear-gradient(90deg, #22c55e, #3B82F6)' }} />
                  </div>
                </div>
              </div>
            )}

            {/* ===== DATA TAB ===== */}
            {activeTab === 'data' && (
              <div>
                <SectionTitle><Database className="w-3.5 h-3.5" style={{ color: '#FF6B35' }} />数据管理</SectionTitle>

                <div className="p-4 mb-4" style={{ borderRadius: '14px', background: '#111111', border: '1px solid #222222' }}>
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 flex items-center justify-center" style={{ borderRadius: '12px', background: 'rgba(34,197,94,0.08)' }}>
                      <Download className="w-5 h-5" style={{ color: '#22c55e' }} />
                    </div>
                    <div>
                      <p className="text-[12px] font-medium text-white">导出全部数据</p>
                      <p className="text-[10px]" style={{ color: '#64748B' }}>下载所有设置、Agent、资产、提示词等的备份文件</p>
                    </div>
                  </div>
                  <button onClick={handleExportData} disabled={exportingData}
                    className="ve-btn-primary flex items-center gap-1.5 px-4 py-2 text-[11px]">
                    <Download className="w-3.5 h-3.5" />{exportingData ? '准备中...' : '导出备份'}
                  </button>
                </div>

                <div className="p-4 mb-4" style={{ borderRadius: '14px', background: '#111111', border: '1px solid #222222' }}>
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 flex items-center justify-center" style={{ borderRadius: '12px', background: 'rgba(59,130,246,0.08)' }}>
                      <Upload className="w-5 h-5" style={{ color: '#3B82F6' }} />
                    </div>
                    <div>
                      <p className="text-[12px] font-medium text-white">导入数据</p>
                      <p className="text-[10px]" style={{ color: '#64748B' }}>从备份文件恢复所有数据（将覆盖当前数据）</p>
                    </div>
                  </div>
                  <button onClick={handleImportData}
                    className="ve-btn-secondary flex items-center gap-1.5 px-4 py-2 text-[11px]">
                    <Upload className="w-3.5 h-3.5" />选择备份文件
                  </button>
                </div>

                <div className="p-4" style={{ borderRadius: '14px', background: 'rgba(239,68,68,0.03)', border: '1px solid rgba(239,68,68,0.1)' }}>
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 flex items-center justify-center" style={{ borderRadius: '12px', background: 'rgba(239,68,68,0.08)' }}>
                      <Trash2 className="w-5 h-5" style={{ color: '#ef4444' }} />
                    </div>
                    <div>
                      <p className="text-[12px] font-medium text-white">清除所有数据</p>
                      <p className="text-[10px]" style={{ color: '#64748B' }}>删除所有本地存储的数据，不可恢复</p>
                    </div>
                  </div>
                  <button onClick={() => {
                    if (window.confirm('⚠️ 确定要清除所有数据吗？\n\n这将删除：\n• 所有设置\n• Agent 配置\n• 素材文件记录\n• 提示词库\n• 知识库文档\n• 聊天记录\n\n此操作不可恢复！')) {
                      if (window.confirm('再次确认：你真的要清除所有数据吗？')) {
                        localStorage.removeItem('ve-v3-storage');
                        window.location.reload();
                      }
                    }
                  }} className="flex items-center gap-1.5 px-4 py-2 text-[11px] transition-colors"
                    style={{ borderRadius: '10px', background: 'rgba(239,68,68,0.08)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.15)' }}>
                    <Trash2 className="w-3.5 h-3.5" />清除所有数据
                  </button>
                </div>
              </div>
            )}

            {/* ===== PRIVACY TAB ===== */}
            {activeTab === 'privacy' && (
              <div>
                <SectionTitle><Shield className="w-3.5 h-3.5" style={{ color: '#FF6B35' }} />隐私安全</SectionTitle>

                <SettingRow label="API Key 显示掩码" desc="输入框中隐藏 API Key 内容">
                  <Toggle value={maskApiKeys} onChange={setMaskApiKeys} />
                </SettingRow>

                <SettingRow label="退出时清除数据" desc="关闭浏览器标签页后自动清除所有本地数据">
                  <Toggle value={clearOnExit} onChange={setClearOnExit} />
                </SettingRow>

                <SectionTitle><Key className="w-3.5 h-3.5" style={{ color: '#3B82F6' }} />已存储的 API Key</SectionTitle>

                <div className="space-y-2">
                  {apiModels.map((m) => (
                    <div key={m.id} className="flex items-center justify-between py-2 px-3" style={{ borderRadius: '8px', background: '#111111', border: '1px solid #222222' }}>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-white">{m.providerLabel}</span>
                        <span className="text-[10px]" style={{ color: '#64748B' }}>{m.modelName}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono" style={{ color: '#64748B' }}>
                          {maskApiKeys ? `${m.apiKey.slice(0, 8)}****` : m.apiKey}
                        </span>
                        <button onClick={() => { navigator.clipboard.writeText(m.apiKey); }}
                          className="p-1" style={{ color: '#64748B' }} title="复制">
                          <Copy className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {apiModels.length === 0 && (
                    <p className="text-[11px] py-3 text-center" style={{ color: '#64748B' }}>暂无存储的 API Key</p>
                  )}
                </div>

                <div className="mt-4 p-3" style={{ borderRadius: '10px', background: 'rgba(59,130,246,0.03)', border: '1px solid rgba(59,130,246,0.08)' }}>
                  <p className="text-[10px] flex items-center gap-1.5" style={{ color: '#64748B' }}>
                    <Shield className="w-3 h-3" style={{ color: '#3B82F6' }} />
                    所有 API Key 仅存储在本地浏览器中，不会上传到任何服务器。
                  </p>
                </div>
              </div>
            )}

            {/* ===== ADVANCED TAB ===== */}
            {activeTab === 'advanced' && (
              <div>
                <SectionTitle><Cpu className="w-3.5 h-3.5" style={{ color: '#F97316' }} />开发者选项</SectionTitle>

                <SettingRow label="调试模式" desc="显示额外的调试信息和日志">
                  <Toggle value={false} onChange={() => {}} />
                </SettingRow>

                <SettingRow label="WebSocket 实时同步" desc="通过 WebSocket 与 ComfyUI 实时通信">
                  <Toggle value={false} onChange={() => {}} />
                </SettingRow>

                <SectionTitle><AlertTriangle className="w-3.5 h-3.5" style={{ color: '#ef4444' }} />危险区域</SectionTitle>

                <div className="p-4" style={{ borderRadius: '14px', background: 'rgba(239,68,68,0.03)', border: '1px solid rgba(239,68,68,0.1)' }}>
                  <div className="flex items-center gap-2 mb-3">
                    <AlertTriangle className="w-4 h-4" style={{ color: '#ef4444' }} />
                    <span className="text-[12px] font-medium" style={{ color: '#ef4444' }}>以下操作不可逆，请谨慎</span>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => { if (window.confirm('确定清除所有缓存？')) { localStorage.removeItem('ve-v3-cache'); alert('缓存已清除'); } }}
                      className="flex items-center gap-1.5 px-3 py-2 text-[11px]"
                      style={{ borderRadius: '10px', background: 'rgba(239,68,68,0.06)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.12)' }}>
                      <RotateCcw className="w-3.5 h-3.5" />清除缓存
                    </button>
                    <button onClick={() => { if (window.confirm('确定重置所有设置为默认值？')) { updateSettings({}); window.location.reload(); } }}
                      className="flex items-center gap-1.5 px-3 py-2 text-[11px]"
                      style={{ borderRadius: '10px', background: 'rgba(239,68,68,0.06)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.12)' }}>
                      <RotateCcw className="w-3.5 h-3.5" />重置所有设置
                    </button>
                  </div>
                </div>

                <div className="mt-4 p-3" style={{ borderRadius: '10px', background: '#111111', border: '1px solid #222222' }}>
                  <p className="text-[11px] font-medium text-white mb-2">系统信息</p>
                  <div className="space-y-1 text-[10px]" style={{ color: '#64748B' }}>
                    <div className="flex justify-between"><span>应用版本</span><span className="text-white">Vision Engine v3.0</span></div>
                    <div className="flex justify-between"><span>构建时间</span><span className="text-white">2026-06-29</span></div>
                    <div className="flex justify-between"><span>用户代理</span><span className="text-white truncate max-w-[200px]">{typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 50) : ''}</span></div>
                    <div className="flex justify-between"><span>存储引擎</span><span className="text-white">localStorage (Zustand Persist)</span></div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="shrink-0 px-5 py-4 flex items-center justify-between" style={{ borderTop: '1px solid #222222' }}>
            {saved ? (
              <span className="flex items-center gap-1.5 text-[12px]" style={{ color: '#22c55e' }}><CheckCircle className="w-4 h-4" />已保存</span>
            ) : (
              <span className="text-[11px]" style={{ color: '#64748B' }}>修改后记得保存</span>
            )}
            <div className="flex gap-2">
              <button onClick={onClose} className="ve-btn-secondary px-5 py-2 text-[12px]">取消</button>
              <button onClick={handleSave} className="ve-btn-primary flex items-center gap-1.5 px-5 py-2 text-[12px]"><Save className="w-4 h-4" />保存</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
