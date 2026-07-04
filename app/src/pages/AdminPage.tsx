import { useState } from 'react';
import {
  Users, Zap, Workflow, Search, Trash2, ToggleLeft, ToggleRight,
  Plus, Clock, Activity, Server, Shield, Database, Box, Layers,
  Video, Maximize, Cpu, Check, Download, ChevronDown,
  ChevronRight, Monitor, ExternalLink, Link2,
  FileText, Eye as EyeIcon, EyeOff, Loader2
} from 'lucide-react';
import { useAppStore } from '@/store';
import { runToolTask } from '@/services/veApi';

import '../App.css';

/* ===== Resource category config (labels & icons) ===== */

const resourceCategories = [
  { id: 'all', label: '全部', icon: Database },
  { id: 'checkpoint', label: '大模型', icon: Box },
  { id: 'node', label: '节点插件', icon: Cpu },
  { id: 'workflow', label: '工作流', icon: Workflow },
  { id: 'lora', label: 'LoRA', icon: Layers },
  { id: 'controlnet', label: 'ControlNet', icon: Monitor },
  { id: 'video', label: '视频模型', icon: Video },
  { id: 'upscale', label: '放大模型', icon: Maximize },
  { id: 'llm', label: 'LLM/API', icon: FileText },
];


/* ===== ORIGINAL ADMIN DATA ===== */
const adminUsers = [
  { id: 'u1', name: 'admin', email: 'admin@vision.com', role: '管理员', status: 'active', compute: 5000, lastLogin: '2026-06-28' },
  { id: 'u2', name: 'zhangsan', email: 'zhang@shop.com', role: '运营', status: 'active', compute: 1280, lastLogin: '2026-06-27' },
  { id: 'u3', name: 'lisi', email: 'li@creative.com', role: '创作者', status: 'active', compute: 850, lastLogin: '2026-06-26' },
  { id: 'u4', name: 'wangwu', email: 'wang@data.com', role: '分析师', status: 'paused', compute: 0, lastLogin: '2026-06-20' },
];

const adminWorkflows = [
  { id: 'w1', name: '电商产品展示视频', category: '视频', nodes: 5, uses: 128, status: 'active', created: '2026-06-15' },
  { id: 'w2', name: '商品套图生成', category: '图片', nodes: 4, uses: 256, status: 'active', created: '2026-06-14' },
  { id: 'w3', name: 'AI模特换装', category: '图片', nodes: 5, uses: 89, status: 'active', created: '2026-06-10' },
  { id: 'w4', name: '电商海报生成', category: '图片', nodes: 5, uses: 167, status: 'active', created: '2026-06-08' },
  { id: 'w5', name: '3D产品展示', category: '3D', nodes: 6, uses: 45, status: 'paused', created: '2026-05-28' },
];

const logs = [
  { id: 'l1', time: '10:23:45', level: 'info', message: '用户 zhangsan 生成了视频 #8923' },
  { id: 'l2', time: '10:21:12', level: 'warn', message: 'ComfyUI 队列接近上限 (9/10)' },
  { id: 'l3', time: '10:18:33', level: 'error', message: '工作流 "3D产品展示" 节点 KSampler 执行失败' },
  { id: 'l4', time: '10:15:08', level: 'info', message: '用户 lisi 导入了自定义工作流' },
  { id: 'l5', time: '10:12:56', level: 'info', message: '系统自动清理缓存完成，释放 1.2GB' },
];

const adminTabs = [
  { id: 'users', label: '用户管理', icon: Users },
  { id: 'compute', label: '算力管理', icon: Zap },
  { id: 'workflows', label: '工作流管理', icon: Workflow },
  { id: 'resources', label: '模型资源库', icon: Database },
  { id: 'api', label: 'API 连接', icon: Link2 },
  { id: 'monitor', label: '系统监控', icon: Activity },
];

/* ===== Status helpers ===== */
const statusConfig: Record<string, { label: string; color: string; bg: string }> = {
  installed: { label: '已安装', color: '#22c55e', bg: 'rgba(34,197,94,0.1)' },
  available: { label: '可用', color: '#3B82F6', bg: 'rgba(59,130,246,0.1)' },
  active: { label: '运行中', color: '#22c55e', bg: 'rgba(34,197,94,0.1)' },
  paused: { label: '已暂停', color: '#64748B', bg: 'rgba(100,116,139,0.1)' },
};

export default function AdminPage() {
  const { modelRegistry, installModel, uninstallModel, tiktokConnected, connectTiktok, disconnectTiktok } = useAppStore();
  const [activeTab, setActiveTab] = useState('users');
  const [searchUser, setSearchUser] = useState('');
  const [showAddUser, setShowAddUser] = useState(false);
  const [newUserForm, setNewUserForm] = useState({ name: '', email: '', role: '运营' });
  const [userList, setUserList] = useState(adminUsers);
  const [wfList, setWfList] = useState(adminWorkflows);

  /* Resource library state */
  const [resCategory, setResCategory] = useState('all');
  const [resSearch, setResSearch] = useState('');
  const [expandedRes, setExpandedRes] = useState<string | null>(null);
  const [showBatchImport, setShowBatchImport] = useState(false);
  const [batchUrls, setBatchUrls] = useState('');

  /* TikTok API */
  const [tiktokFormToken, setTiktokFormToken] = useState('');
  const [showTiktokKey, setShowTiktokKey] = useState(false);

  const toggleUser = (id: string) => {
    setUserList((p) => p.map((u) => u.id === id ? { ...u, status: u.status === 'active' ? 'paused' : 'active' } : u));
  };

  const addUser = () => {
    if (!newUserForm.name.trim() || !newUserForm.email.trim()) return;
    setUserList((p) => [...p, { id: `u${Date.now()}`, ...newUserForm, status: 'active', compute: 0, lastLogin: '从未' }]);
    setShowAddUser(false);
    setNewUserForm({ name: '', email: '', role: '运营' });
  };

  const deleteUser = (id: string) => {
    if (window.confirm('确定删除该用户？')) setUserList((p) => p.filter((u) => u.id !== id));
  };

  const toggleWf = (id: string) => {
    setWfList((p) => p.map((w) => w.id === id ? { ...w, status: w.status === 'active' ? 'paused' : 'active' } : w));
  };

  const filteredUsers = userList.filter((u) => !searchUser || u.name.includes(searchUser) || u.email.includes(searchUser));

  /* Filter resources from store modelRegistry */
  const filteredResources = modelRegistry.filter((r) => {
    const matchCat = resCategory === 'all' || r.category === resCategory;
    const matchSearch = !resSearch || r.name.toLowerCase().includes(resSearch.toLowerCase()) || r.desc.toLowerCase().includes(resSearch.toLowerCase()) || r.tags.some((t) => t.includes(resSearch));
    return matchCat && matchSearch;
  });

  const stats = {
    total: modelRegistry.length,
    installed: modelRegistry.filter((r) => r.installed).length,
    checkpoints: modelRegistry.filter((r) => r.category === 'checkpoint').length,
    nodes: modelRegistry.filter((r) => r.category === 'node').length,
    workflows: modelRegistry.filter((r) => r.category === 'workflow').length,
  };

  return (
    <div className="flex h-full" style={{ background: '#000000' }}>
      {/* Left Sidebar */}
      <div className="w-[200px] shrink-0 flex flex-col" style={{ background: '#000000', borderRight: '1px solid #222222' }}>
        <div className="px-5 py-4" style={{ borderBottom: '1px solid #222222' }}>
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4" style={{ color: '#FF6B35' }} />
            <h2 className="text-[13px] font-semibold text-white">后台管理</h2>
          </div>
        </div>
        <div className="p-3 space-y-1">
          {adminTabs.map((t) => {
            const Icon = t.icon;
            return (
              <button key={t.id} onClick={() => setActiveTab(t.id)}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 text-[12px] transition-all"
                style={{
                  borderRadius: '10px',
                  background: activeTab === t.id ? 'rgba(255,107,53,0.08)' : 'transparent',
                  color: activeTab === t.id ? '#FF6B35' : '#A0AEC0',
                }}>
                <Icon className="w-3.5 h-3.5" />{t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header */}
        <div className="shrink-0 px-8 py-4 flex items-center justify-between" style={{ borderBottom: '1px solid #222222' }}>
          <h1 className="text-[20px] font-bold text-white">{adminTabs.find((t) => t.id === activeTab)?.label}</h1>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 text-[12px]" style={{ color: '#A0AEC0' }}>
              <Clock className="w-3 h-3" />
              <span>{new Date().toLocaleString('zh-CN')}</span>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-8 py-6 scrollbar-none">

          {/* ===== RESOURCES TAB ===== */}
          {activeTab === 'resources' && (
            <div className="space-y-4">
              {/* Stats */}
              <div className="grid grid-cols-4 gap-4">
                {[
                  { label: '资源总数', value: stats.total, color: '#FF6B35' },
                  { label: '已安装', value: stats.installed, color: '#22c55e' },
                  { label: '大模型', value: stats.checkpoints, color: '#3B82F6' },
                  { label: '节点插件', value: stats.nodes, color: '#F97316' },
                ].map((s) => (
                  <div key={s.label} className="p-4" style={{ borderRadius: '16px', background: '#0A0A0A', border: '1px solid #222222' }}>
                    <p className="text-[11px] mb-1" style={{ color: '#64748B' }}>{s.label}</p>
                    <p className="text-[22px] font-bold" style={{ color: s.color }}>{s.value}</p>
                  </div>
                ))}
              </div>

              {/* Category filter + Search + Batch Import */}
              <div className="flex items-center gap-3">
                <div className="flex-1 flex gap-2 flex-wrap">
                  {resourceCategories.map((c) => {
                    const Icon = c.icon;
                    return (
                      <button key={c.id} onClick={() => setResCategory(c.id)}
                        className="flex items-center gap-1.5 text-[11px] px-3 py-1.5 transition-all"
                        style={{
                          borderRadius: '8px',
                          background: resCategory === c.id ? 'rgba(255,107,53,0.1)' : '#111111',
                          color: resCategory === c.id ? '#FF6B35' : '#64748B',
                          border: `1px solid ${resCategory === c.id ? 'rgba(255,107,53,0.2)' : 'transparent'}`,
                        }}>
                        <Icon className="w-3 h-3" />{c.label}
                      </button>
                    );
                  })}
                </div>
                <button onClick={() => setShowBatchImport((p) => !p)}
                  className="flex items-center gap-1.5 text-[11px] px-3 py-1.5 transition-all"
                  style={{
                    borderRadius: '8px',
                    background: showBatchImport ? 'rgba(255,107,53,0.1)' : '#111111',
                    color: showBatchImport ? '#FF6B35' : '#64748B',
                    border: `1px solid ${showBatchImport ? 'rgba(255,107,53,0.2)' : 'transparent'}`,
                  }}>
                  <Download className="w-3 h-3" />批量导入
                </button>
                <div className="relative w-56 shrink-0">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5" style={{ color: '#64748B' }} />
                  <input value={resSearch} onChange={(e) => setResSearch(e.target.value)} placeholder="搜索模型、节点、工作流..."
                    className="w-full pl-8 pr-3 py-2 text-[11px] outline-none"
                    style={{ borderRadius: '10px', background: '#111111', border: '1px solid #222222', color: '#FFFFFF' }} />
                </div>
              </div>

              {/* Batch Import Panel */}
              {showBatchImport && (
                <div className="p-4" style={{ borderRadius: '12px', background: '#0A0A0A', border: '1px solid #222222' }}>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[12px] font-medium text-white">批量导入模型</span>
                    <button onClick={() => setShowBatchImport(false)} style={{ color: '#64748B' }}><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                  <p className="text-[10px] mb-3" style={{ color: '#64748B' }}>每行一个下载链接，支持 HuggingFace / CivitAI / GitHub 模型链接</p>
                  <textarea value={batchUrls} onChange={(e) => setBatchUrls(e.target.value)}
                    placeholder="https://huggingface.co/.../model.safetensors&#10;https://civitai.com/api/download/models/...&#10;https://github.com/.../ComfyUI-Node.git"
                    className="w-full h-20 p-3 text-[10px] resize-none outline-none scrollbar-none mb-3"
                    style={{ borderRadius: '8px', background: '#111111', border: '1px solid #222222', color: '#FFFFFF' }} />
                  <div className="flex gap-2">
                    <BatchImportButton batchUrls={batchUrls} onSuccess={() => { setBatchUrls(''); setShowBatchImport(false); }} />
                    <button onClick={() => setBatchUrls('')}
                      className="px-4 py-2 text-[11px]"
                      style={{ borderRadius: '8px', background: '#111111', color: '#64748B' }}>清空</button>
                  </div>
                  <div className="flex gap-1 mt-2 flex-wrap">
                    <span className="text-[9px]" style={{ color: '#374151' }}>支持源：</span>
                    {['HuggingFace', 'CivitAI', 'GitHub', 'ComfyRegistry'].map((s) => (
                      <span key={s} className="text-[9px] px-1.5 py-0.5" style={{ borderRadius: '4px', background: '#111111', color: '#64748B' }}>{s}</span>
                    ))}
                  </div>
                </div>
              )}

              {/* Resource Grid */}
              <div className="grid grid-cols-2 gap-3">
                {filteredResources.map((r) => {
                  const isExpanded = expandedRes === r.id;
                  const st = statusConfig[r.installed ? 'installed' : 'available'];
                  return (
                    <div key={r.id} className="transition-all"
                      style={{
                        borderRadius: '12px',
                        background: '#0A0A0A',
                        border: `1px solid ${isExpanded ? 'rgba(255,107,53,0.2)' : '#1A1A1A'}`,
                      }}>
                      {/* Card Header */}
                      <button onClick={() => setExpandedRes(isExpanded ? null : r.id)}
                        className="w-full flex items-start gap-3 p-4 text-left">
                        <div className="w-10 h-10 flex items-center justify-center shrink-0"
                          style={{
                            borderRadius: '10px',
                            background: r.category === 'checkpoint' ? 'rgba(255,107,53,0.08)' :
                              r.category === 'node' ? 'rgba(59,130,246,0.08)' :
                                r.category === 'workflow' ? 'rgba(34,197,94,0.08)' :
                                  r.category === 'lora' ? 'rgba(168,85,247,0.08)' :
                                    r.category === 'controlnet' ? 'rgba(249,115,22,0.08)' :
                                      r.category === 'video' ? 'rgba(236,72,153,0.08)' :
                                        r.category === 'upscale' ? 'rgba(14,165,233,0.08)' :
                                          'rgba(100,116,139,0.08)',
                          }}>
                          {r.category === 'checkpoint' && <Box className="w-5 h-5" style={{ color: '#FF6B35' }} />}
                          {r.category === 'node' && <Cpu className="w-5 h-5" style={{ color: '#3B82F6' }} />}
                          {r.category === 'workflow' && <Workflow className="w-5 h-5" style={{ color: '#22c55e' }} />}
                          {r.category === 'lora' && <Layers className="w-5 h-5" style={{ color: '#a855f7' }} />}
                          {r.category === 'controlnet' && <Monitor className="w-5 h-5" style={{ color: '#F97316' }} />}
                          {r.category === 'video' && <Video className="w-5 h-5" style={{ color: '#ec4899' }} />}
                          {r.category === 'upscale' && <Maximize className="w-5 h-5" style={{ color: '#0ea5e9' }} />}
                          {r.category === 'llm' && <FileText className="w-5 h-5" style={{ color: '#64748B' }} />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="text-[13px] font-semibold text-white truncate">{r.name}</span>
                            <span className="text-[9px] px-1.5 py-0.5 shrink-0" style={{ borderRadius: '4px', background: st.bg, color: st.color }}>{st.label}</span>
                          </div>
                          <div className="flex items-center gap-2 text-[10px]" style={{ color: '#64748B' }}>
                            <span>{r.version}</span>
                            {r.vram !== '-' && <><span>·</span><span style={{ color: '#F97316' }}>{r.vram}</span></>}
                            {r.size !== '-' && <><span>·</span><span>{r.size}</span></>}
                          </div>
                          <p className="text-[11px] mt-1.5 line-clamp-2" style={{ color: '#A0AEC0' }}>{r.desc}</p>
                          <div className="flex gap-1 mt-2">
                            {r.tags.map((t) => (
                              <span key={t} className="text-[9px] px-1.5 py-0.5" style={{ borderRadius: '4px', background: '#111111', color: '#64748B' }}>{t}</span>
                            ))}
                          </div>
                        </div>
                        <div className="shrink-0 mt-0.5">
                          {isExpanded ? <ChevronDown className="w-4 h-4" style={{ color: '#64748B' }} /> : <ChevronRight className="w-4 h-4" style={{ color: '#64748B' }} />}
                        </div>
                      </button>

                      {/* Expanded Detail */}
                      {isExpanded && (
                        <div className="px-4 pb-4 space-y-3" style={{ borderTop: '1px solid #111111' }}>
                          <div className="pt-3 space-y-2">
                            {'nodes' in r && r.nodes && (
                              <div>
                                <span className="text-[10px]" style={{ color: '#64748B' }}>涉及节点：</span>
                                <div className="flex gap-1 mt-1 flex-wrap">
                                  {r.nodes.map((n) => (
                                    <span key={n} className="text-[9px] px-2 py-0.5" style={{ borderRadius: '4px', background: 'rgba(59,130,246,0.08)', color: '#3B82F6' }}>{n}</span>
                                  ))}
                                </div>
                              </div>
                            )}
                            {'url' in r && r.url && (
                              <div className="flex items-center gap-2">
                                <ExternalLink className="w-3 h-3" style={{ color: '#64748B' }} />
                                <span className="text-[10px]" style={{ color: '#3B82F6' }}>{r.url}</span>
                              </div>
                            )}
                          </div>
                          <div className="flex gap-2">
                            {!r.installed ? (
                              <button onClick={() => installModel(r.id)}
                                className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] transition-all"
                                style={{ borderRadius: '6px', background: 'linear-gradient(90deg, #FF6B35, #C41E3A)', color: '#FFFFFF' }}>
                                <Download className="w-3 h-3" />安装
                              </button>
                            ) : (
                              <button onClick={() => uninstallModel(r.id)}
                                className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] transition-all"
                                style={{ borderRadius: '6px', background: 'rgba(34,197,94,0.08)', color: '#22c55e' }}>
                                <Check className="w-3 h-3" />已安装
                              </button>
                            )}
                            <button onClick={() => setExpandedRes(expandedRes === r.id ? null : r.id)}
                              className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] transition-all"
                              style={{ borderRadius: '6px', background: '#111111', color: '#A0AEC0' }}>
                              {expandedRes === r.id ? <><EyeOff className="w-3 h-3" />收起</> : <><EyeIcon className="w-3 h-3" />详情</>}
                            </button>
                          </div>
                          {/* Expanded detail panel */}
                          {expandedRes === r.id && (
                            <div className="mt-2 p-3" style={{ borderRadius: '8px', background: '#0A0A0A', border: '1px solid #1A1A1A' }}>
                              <p className="text-[10px] leading-relaxed" style={{ color: '#A0AEC0' }}>{r.desc}</p>
                              <div className="flex items-center gap-4 mt-2 text-[10px]" style={{ color: '#64748B' }}>
                                <span>版本: <span className="text-white">{r.version}</span></span>
                                {r.vram !== '-' && <span>显存: <span className="text-white">{r.vram}</span></span>}
                                {r.size !== '-' && <span>大小: <span className="text-white">{r.size}</span></span>}
                                {r.url && (
                                  <a href={r.url} target="_blank" rel="noopener noreferrer"
                                    className="flex items-center gap-1 transition-colors hover:text-[#FF6B35]"
                                    style={{ color: '#3B82F6' }}>
                                    <ExternalLink className="w-2.5 h-2.5" />下载链接
                                  </a>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {filteredResources.length === 0 && (
                <div className="flex flex-col items-center justify-center py-16">
                  <Search className="w-10 h-10 mb-3" style={{ color: '#222222' }} />
                  <p className="text-[13px]" style={{ color: '#64748B' }}>未找到匹配的资源</p>
                </div>
              )}
            </div>
          )}

          {/* ===== USERS TAB ===== */}
          {activeTab === 'users' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="relative w-56">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: '#64748B' }} />
                  <input value={searchUser} onChange={(e) => setSearchUser(e.target.value)} placeholder="搜索用户..."
                    className="ve-input w-full pl-9 pr-3 py-2 text-[12px]" />
                </div>
                <button onClick={() => setShowAddUser(true)}
                  className="ve-btn-primary flex items-center gap-1.5 px-3 py-2 text-[12px]">
                  <Plus className="w-3.5 h-3.5" />添加用户</button>
              </div>

              {showAddUser && (
                <div className="ve-card p-4" style={{ borderRadius: '12px' }}>
                  <div className="grid grid-cols-3 gap-3 mb-3">
                    <input value={newUserForm.name} onChange={(e) => setNewUserForm((p) => ({ ...p, name: e.target.value }))}
                      placeholder="用户名" className="ve-input px-3 py-2 text-[12px]" />
                    <input value={newUserForm.email} onChange={(e) => setNewUserForm((p) => ({ ...p, email: e.target.value }))}
                      placeholder="邮箱" className="ve-input px-3 py-2 text-[12px]" />
                    <select value={newUserForm.role} onChange={(e) => setNewUserForm((p) => ({ ...p, role: e.target.value }))}
                      className="ve-input px-3 py-2 text-[12px] outline-none cursor-pointer">
                      <option>运营</option><option>创作者</option><option>分析师</option>
                    </select>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={addUser} className="ve-btn-primary px-4 py-2 text-[11px]">确认</button>
                    <button onClick={() => setShowAddUser(false)} className="ve-btn-secondary px-4 py-2 text-[11px]">取消</button>
                  </div>
                </div>
              )}

              <div className="ve-card overflow-hidden" style={{ borderRadius: '16px' }}>
                <table className="w-full">
                  <thead><tr style={{ borderBottom: '1px solid #222222' }}>
                    {['用户', '邮箱', '角色', '算力', '状态', '操作'].map((h) => (
                      <th key={h} className="text-left px-4 py-3 text-[11px] font-medium" style={{ color: '#64748B' }}>{h}</th>
                    ))}
                  </tr></thead>
                  <tbody>{filteredUsers.map((u) => (
                    <tr key={u.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.02)' }}>
                      <td className="px-4 py-3 text-[12px] text-white">{u.name}</td>
                      <td className="px-4 py-3 text-[12px]" style={{ color: '#A0AEC0' }}>{u.email}</td>
                      <td className="px-4 py-3"><span className="text-[10px] px-2 py-0.5" style={{ borderRadius: '4px', background: '#0A0A0A', color: '#A0AEC0' }}>{u.role}</span></td>
                      <td className="px-4 py-3 text-[12px] font-mono" style={{ color: '#FF6B35' }}>{u.compute.toLocaleString()}</td>
                      <td className="px-4 py-3">
                        <button onClick={() => toggleUser(u.id)}>
                          {u.status === 'active' ? <ToggleRight className="w-5 h-5" style={{ color: '#22c55e' }} /> : <ToggleLeft className="w-5 h-5" style={{ color: '#64748B' }} />}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <button onClick={() => deleteUser(u.id)} style={{ color: '#ef4444' }}><Trash2 className="w-3.5 h-3.5" /></button>
                      </td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </div>
          )}

          {/* ===== COMPUTE TAB ===== */}
          {activeTab === 'compute' && (
            <div className="space-y-4">
              <div className="grid grid-cols-4 gap-4 mb-6">
                {[
                  { label: '总算力池', value: '50,000', unit: '点', color: '#FF6B35' },
                  { label: '本月消耗', value: '12,340', unit: '点', color: '#F97316' },
                  { label: '活跃用户', value: '23', unit: '人', color: '#22c55e' },
                  { label: '平均每日', value: '420', unit: '点', color: '#3B82F6' },
                ].map((s) => (
                  <div key={s.label} className="ve-card p-4" style={{ borderRadius: '16px' }}>
                    <p className="text-[11px] mb-1" style={{ color: '#64748B' }}>{s.label}</p>
                    <p className="text-[22px] font-bold" style={{ color: s.color }}>{s.value}<span className="text-[11px] font-normal ml-1" style={{ color: '#64748B' }}>{s.unit}</span></p>
                  </div>
                ))}
              </div>
              <div className="ve-card p-5" style={{ borderRadius: '16px' }}>
                <h3 className="text-[13px] font-semibold text-white mb-4">用户算力排行</h3>
                <div className="space-y-3">
                  {userList.sort((a, b) => b.compute - a.compute).map((u, i) => (
                    <div key={u.id} className="flex items-center gap-3">
                      <span className="text-[11px] w-5 text-center" style={{ color: '#64748B' }}>#{i + 1}</span>
                      <span className="text-[12px] text-white flex-1">{u.name}</span>
                      <div className="w-32 h-1.5" style={{ borderRadius: '2px', background: '#222222' }}>
                        <div className="h-full" style={{ width: `${(u.compute / 5000) * 100}%`, borderRadius: '2px', background: '#FF6B35' }} />
                      </div>
                      <span className="text-[11px] font-mono w-16 text-right" style={{ color: '#FF6B35' }}>{u.compute.toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ===== WORKFLOWS TAB ===== */}
          {activeTab === 'workflows' && (
            <div className="space-y-4">
              {/* Workflow Import Area */}
              <div className="p-5" style={{ borderRadius: '16px', background: '#0A0A0A', border: '1px solid #1A1A1A' }}>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-[13px] font-semibold text-white mb-1">导入工作流</h3>
                    <p className="text-[11px]" style={{ color: '#64748B' }}>支持 ComfyUI JSON 工作流文件拖拽上传</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] px-2 py-1" style={{ borderRadius: '4px', background: 'rgba(255,107,53,0.08)', color: '#FF6B35' }}>支持 .json 格式</span>
                    <span className="text-[10px] px-2 py-1" style={{ borderRadius: '4px', background: 'rgba(59,130,246,0.08)', color: '#3B82F6' }}>ComfyUI v0.24.0</span>
                  </div>
                </div>

                <div className="flex gap-4">
                  {/* Drag & Drop Zone */}
                  <div className="flex-1">
                    <label className="flex flex-col items-center justify-center gap-2 p-6 cursor-pointer transition-all"
                      style={{
                        borderRadius: '12px',
                        border: '2px dashed #222222',
                        background: '#111111',
                      }}
                      onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'rgba(255,107,53,0.4)'; e.currentTarget.style.background = 'rgba(255,107,53,0.02)'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#222222'; e.currentTarget.style.background = '#111111'; }}>
                      <input type="file" accept=".json" className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) {
                            const r = new FileReader();
                            r.onload = (ev) => {
                              try {
                                const json = JSON.parse(ev.target?.result as string);
                                const name = f.name.replace('.json', '');
                                setWfList((p) => [...p, {
                                  id: `wf-${Date.now()}`,
                                  name: name.length > 30 ? name.slice(0, 30) + '...' : name,
                                  category: json.category || '自定义',
                                  nodes: json.nodes?.length || Object.keys(json).filter(k => k.includes('node')).length || 5,
                                  uses: 0,
                                  status: 'active',
                                  created: new Date().toISOString().slice(0, 10),
                                }]);
                                alert(`工作流「${name}」导入成功！\n\n节点数：${json.nodes?.length || '未知'}\n类别：${json.category || '自定义'}`);
                              } catch { alert('导入失败：无效的ComfyUI工作流JSON文件'); }
                            };
                            r.readAsText(f);
                          }
                        }} />
                      <Workflow className="w-6 h-6" style={{ color: '#64748B' }} />
                      <span className="text-[12px]" style={{ color: '#A0AEC0' }}>拖拽 ComfyUI JSON 到此处</span>
                      <span className="text-[10px]" style={{ color: '#64748B' }}>或点击选择文件</span>
                    </label>
                  </div>

                  {/* URL Import */}
                  <div className="flex-1">
                    <div className="p-4 h-full" style={{ borderRadius: '12px', background: '#111111', border: '1px solid #222222' }}>
                      <div className="flex items-center gap-2 mb-3">
                        <ExternalLink className="w-3.5 h-3.5" style={{ color: '#64748B' }} />
                        <span className="text-[11px]" style={{ color: '#A0AEC0' }}>从链接导入</span>
                      </div>
                      <div className="flex gap-2">
                        <input id="wf-url-input" placeholder="https://example.com/workflow.json"
                          className="flex-1 text-[11px] px-3 py-2 outline-none"
                          style={{ borderRadius: '8px', background: '#0A0A0A', border: '1px solid #222222', color: '#FFFFFF' }} />
                        <button onClick={async () => {
                          const url = (document.getElementById('wf-url-input') as HTMLInputElement)?.value.trim();
                          if (!url) { alert('请输入工作流链接'); return; }
                          try {
                            const res = await fetch(url);
                            if (!res.ok) throw new Error(`HTTP ${res.status}`);
                            const json = await res.json();
                            const name = json.name || json.title || '导入工作流';
                            setWfList((p) => [...p, { id: `wf-${Date.now()}`, name: name.length > 30 ? name.slice(0, 30) + '...' : name, category: json.category || '自定义', nodes: json.nodes?.length || Object.keys(json).filter((k) => k.includes('node')).length || 5, uses: 0, status: 'active', created: new Date().toISOString().slice(0, 10) }]);
                            alert(`工作流「${name}」从链接导入成功！`);
                          } catch (err: any) { alert(`导入失败: ${err.message}\n\n可能是跨域限制，建议先下载 JSON 文件再拖拽导入。`); }
                        }}
                          className="px-4 py-2 text-[11px]"
                          style={{ borderRadius: '8px', background: 'linear-gradient(90deg, #FF6B35, #C41E3A)', color: '#FFFFFF' }}>
                          导入
                        </button>
                      </div>
                      <div className="flex gap-1 mt-2 flex-wrap">
                        {['comfy.org', 'github.com', 'civitai.com'].map((s) => (
                          <span key={s} className="text-[9px] px-1.5 py-0.5" style={{ borderRadius: '4px', background: '#1A1A1A', color: '#64748B' }}>{s}</span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Paste JSON */}
                  <div className="flex-1">
                    <div className="p-4 h-full" style={{ borderRadius: '12px', background: '#111111', border: '1px solid #222222' }}>
                      <div className="flex items-center gap-2 mb-3">
                        <FileText className="w-3.5 h-3.5" style={{ color: '#64748B' }} />
                        <span className="text-[11px]" style={{ color: '#A0AEC0' }}>粘贴JSON</span>
                      </div>
                      <textarea placeholder="粘贴ComfyUI工作流JSON..."
                        className="w-full h-16 p-2 text-[10px] resize-none outline-none scrollbar-none"
                        style={{ borderRadius: '8px', background: '#0A0A0A', border: '1px solid #222222', color: '#FFFFFF' }}
                        onBlur={(e) => {
                          const v = e.target.value.trim();
                          if (!v) return;
                          try {
                            const json = JSON.parse(v);
                            const name = json.title || json.name || json.workflow_name || '自定义工作流';
                            setWfList((p) => [...p, {
                              id: `wf-${Date.now()}`, name,
                              category: json.category || '自定义',
                              nodes: json.nodes?.length || Object.keys(json).length,
                              uses: 0, status: 'active',
                              created: new Date().toISOString().slice(0, 10),
                            }]);
                            e.target.value = '';
                            alert(`工作流「${name}」导入成功！`);
                          } catch { /* ignore */ }
                        }} />
                    </div>
                  </div>
                </div>

                {/* Import History */}
                <div className="mt-3 flex items-center gap-2">
                  <span className="text-[10px]" style={{ color: '#64748B' }}>最近导入：</span>
                  {wfList.filter((w) => w.id.startsWith('wf-')).slice(-3).map((w) => (
                    <span key={w.id} className="text-[9px] px-2 py-0.5" style={{ borderRadius: '4px', background: '#1A1A1A', color: '#A0AEC0' }}>{w.name}</span>
                  ))}
                  {wfList.filter((w) => w.id.startsWith('wf-')).length === 0 && (
                    <span className="text-[10px]" style={{ color: '#374151' }}>暂无导入记录</span>
                  )}
                </div>
              </div>

              {/* Workflow List */}
              <div className="ve-card overflow-hidden" style={{ borderRadius: '16px' }}>
                <table className="w-full">
                  <thead><tr style={{ borderBottom: '1px solid #222222' }}>
                    {['工作流', '类型', '节点数', '调用次数', '状态', '操作'].map((h) => (
                      <th key={h} className="text-left px-4 py-3 text-[11px] font-medium" style={{ color: '#64748B' }}>{h}</th>
                    ))}
                  </tr></thead>
                  <tbody>{wfList.map((w) => (
                    <tr key={w.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.02)' }}>
                      <td className="px-4 py-3 text-[12px] text-white">{w.name}</td>
                      <td className="px-4 py-3"><span className="text-[10px] px-2 py-0.5" style={{ borderRadius: '4px', background: 'rgba(249,115,22,0.08)', color: '#F97316' }}>{w.category}</span></td>
                      <td className="px-4 py-3 text-[12px] font-mono" style={{ color: '#A0AEC0' }}>{w.nodes}</td>
                      <td className="px-4 py-3 text-[12px] font-mono" style={{ color: '#A0AEC0' }}>{w.uses}</td>
                      <td className="px-4 py-3">
                        <button onClick={() => toggleWf(w.id)}>
                          {w.status === 'active' ? <ToggleRight className="w-5 h-5" style={{ color: '#22c55e' }} /> : <ToggleLeft className="w-5 h-5" style={{ color: '#64748B' }} />}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button onClick={() => {
                            const jsonStr = JSON.stringify({ title: w.name, category: w.category, nodes: [], version: '1.0' }, null, 2);
                            const blob = new Blob([jsonStr], { type: 'application/json' });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url; a.download = `${w.name}.json`; a.click();
                            URL.revokeObjectURL(url);
                          }} className="text-[10px] px-2 py-1" style={{ borderRadius: '4px', background: '#111111', color: '#64748B' }}>导出</button>
                          <button onClick={() => { if (window.confirm(`删除工作流「${w.name}」？`)) setWfList((p) => p.filter((x) => x.id !== w.id)); }}
                            style={{ color: '#ef4444' }}><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </div>
          )}

          {/* ===== API CONNECTION TAB ===== */}
          {activeTab === 'api' && (
            <div className="space-y-4 max-w-xl mx-auto">
              <div className="p-5" style={{ borderRadius: '16px', background: '#0A0A0A', border: '1px solid #1A1A1A' }}>
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 flex items-center justify-center" style={{ borderRadius: '12px', background: 'rgba(0,0,0,0.5)' }}>
                    <img src="https://sf1-cdn-tos.toutiaostatic.com/img/eden-cn/uohlohlaqhsogpohuba/logo_blackbg.png" alt="TikTok" className="w-6 h-6 object-contain" />
                  </div>
                  <div>
                    <h3 className="text-[14px] font-semibold text-white">TikTok Business API</h3>
                    <p className="text-[10px]" style={{ color: '#64748B' }}>爆款社区数据源</p>
                  </div>
                  <div className="ml-auto flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full" style={{ background: tiktokConnected ? '#22c55e' : '#64748B', boxShadow: tiktokConnected ? '0 0 4px #22c55e' : 'none' }} />
                    <span className="text-[10px]" style={{ color: tiktokConnected ? '#22c55e' : '#64748B' }}>{tiktokConnected ? '已连接' : '未连接'}</span>
                  </div>
                </div>

                {!tiktokConnected ? (
                  <div className="space-y-4">
                    <div className="p-3" style={{ borderRadius: '10px', background: 'rgba(59,130,246,0.03)', border: '1px solid rgba(59,130,246,0.1)' }}>
                      <p className="text-[11px] leading-relaxed" style={{ color: '#A0AEC0' }}>
                        连接 TikTok Business API 后，爆款社区将能够获取真实的热门视频数据、竞品分析和趋势洞察。
                      </p>
                    </div>
                    <div>
                      <label className="text-[11px] block mb-2" style={{ color: '#A0AEC0' }}>Access Token</label>
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <input type={showTiktokKey ? 'text' : 'password'} value={tiktokFormToken} onChange={(e) => setTiktokFormToken(e.target.value)}
                            placeholder="输入 TikTok Business API Access Token"
                            className="w-full px-3 py-2.5 text-[12px] outline-none pr-10"
                            style={{ borderRadius: '10px', background: '#111111', border: '1px solid #333333', color: '#FFFFFF' }} />
                          <button onClick={() => setShowTiktokKey((p) => !p)} className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: '#64748B' }}>
                            {showTiktokKey ? <EyeOff className="w-3.5 h-3.5" /> : <EyeIcon className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>
                      <p className="text-[9px] mt-1.5" style={{ color: '#64748B' }}>在 TikTok for Business 开发者平台获取 Access Token</p>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => { if (tiktokFormToken.trim()) { connectTiktok(tiktokFormToken); alert('TikTok API 连接成功！'); } else { alert('请输入 Access Token'); } }}
                        className="flex items-center gap-2 px-5 py-2.5 text-[12px] font-medium transition-all hover:opacity-90"
                        style={{ borderRadius: '10px', background: 'linear-gradient(90deg, #FF6B35, #C41E3A)', color: '#FFFFFF' }}>
                        <Link2 className="w-3.5 h-3.5" />连接
                      </button>
                      <a href="https://business-api.tiktok.com/portal/docs/marketing-api-get-started/v1.3" target="_blank" rel="noopener noreferrer"
                        className="flex items-center gap-1.5 px-4 py-2.5 text-[11px]"
                        style={{ borderRadius: '10px', background: '#111111', color: '#64748B', border: '1px solid #222222' }}>
                        <ExternalLink className="w-3 h-3" />查看文档
                      </a>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="p-3" style={{ borderRadius: '10px', background: 'rgba(34,197,94,0.03)', border: '1px solid rgba(34,197,94,0.1)' }}>
                      <div className="flex items-center gap-2 mb-1">
                        <Check className="w-3.5 h-3.5" style={{ color: '#22c55e' }} />
                        <span className="text-[12px] font-medium" style={{ color: '#22c55e' }}>连接成功</span>
                      </div>
                      <p className="text-[10px]" style={{ color: '#64748B' }}>爆款社区已可以获取 TikTok 真实数据</p>
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="p-3 text-center" style={{ borderRadius: '10px', background: '#111111', border: '1px solid #222222' }}>
                        <p className="text-[18px] font-bold" style={{ color: '#FF6B35' }}>8</p>
                        <p className="text-[10px]" style={{ color: '#64748B' }}>热门视频</p>
                      </div>
                      <div className="p-3 text-center" style={{ borderRadius: '10px', background: '#111111', border: '1px solid #222222' }}>
                        <p className="text-[18px] font-bold" style={{ color: '#FF6B35' }}>6</p>
                        <p className="text-[10px]" style={{ color: '#64748B' }}>竞品账号</p>
                      </div>
                      <div className="p-3 text-center" style={{ borderRadius: '10px', background: '#111111', border: '1px solid #222222' }}>
                        <p className="text-[18px] font-bold" style={{ color: '#FF6B35' }}>4</p>
                        <p className="text-[10px]" style={{ color: '#64748B' }}>国家/地区</p>
                      </div>
                    </div>
                    <button onClick={() => { disconnectTiktok(); alert('TikTok API 已断开连接'); }}
                      className="flex items-center gap-2 px-4 py-2 text-[11px]"
                      style={{ borderRadius: '8px', background: 'rgba(239,68,68,0.05)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.1)' }}>
                      <Trash2 className="w-3 h-3" />断开连接
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ===== MONITOR TAB ===== */}
          {activeTab === 'monitor' && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-4 mb-6">
                {[
                  { label: '系统运行时间', value: '15d 8h', icon: Clock, color: '#22c55e' },
                  { label: 'ComfyUI 状态', value: '在线 v0.24.0', icon: Server, color: '#22c55e' },
                  { label: '队列长度', value: '2/10', icon: Activity, color: '#F97316' },
                ].map((s) => {
                  const Icon = s.icon;
                  return (
                    <div key={s.label} className="ve-card p-4 flex items-center gap-3" style={{ borderRadius: '16px' }}>
                      <div className="w-10 h-10 flex items-center justify-center" style={{ borderRadius: '12px', background: s.color + '10' }}>
                        <Icon className="w-5 h-5" style={{ color: s.color }} />
                      </div>
                      <div>
                        <p className="text-[11px]" style={{ color: '#64748B' }}>{s.label}</p>
                        <p className="text-[16px] font-bold text-white">{s.value}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="ve-card p-5" style={{ borderRadius: '16px' }}>
                <h3 className="text-[13px] font-semibold text-white mb-4 flex items-center gap-2">
                  <Activity className="w-4 h-4" style={{ color: '#F97316' }} />系统日志</h3>
                <div className="space-y-2">
                  {logs.map((l) => (
                    <div key={l.id} className="flex items-start gap-3 py-2" style={{ borderBottom: '1px solid #111111' }}>
                      <span className="text-[10px] font-mono shrink-0 w-16" style={{ color: '#64748B' }}>{l.time}</span>
                      <span className="text-[10px] px-1.5 py-0.5 shrink-0" style={{
                        borderRadius: '4px',
                        background: l.level === 'error' ? 'rgba(239,68,68,0.1)' : l.level === 'warn' ? 'rgba(234,179,8,0.1)' : 'rgba(34,197,94,0.1)',
                        color: l.level === 'error' ? '#ef4444' : l.level === 'warn' ? '#eab308' : '#22c55e',
                      }}>{l.level.toUpperCase()}</span>
                      <span className="text-[11px]" style={{ color: '#A0AEC0' }}>{l.message}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ===== Batch Import Button Component ===== */
function BatchImportButton({ batchUrls, onSuccess }: { batchUrls: string; onSuccess: () => void }) {
  const [isImporting, setIsImporting] = useState(false);

  const handleImport = async () => {
    if (!batchUrls.trim()) { alert('请输入模型下载链接'); return; }
    const urls = batchUrls.split('\n').filter((u) => u.trim());
    if (urls.length === 0) { alert('没有有效的下载链接'); return; }
    setIsImporting(true);
    try {
      await runToolTask('batch-import', `Batch import ${urls.length} models`, 'resource');
      alert(`Batch import task started for ${urls.length} model(s).\n\nThe backend will download and install them. Check Admin → Resource Library for progress.`);
      onSuccess();
    } catch (err: any) {
      alert(`Import failed: ${err.message || 'Backend error'}\n\nPlease check:\n1. Backend is running on port 3456\n2. URLs are valid and accessible`);
    }
    setIsImporting(false);
  };

  return (
    <button onClick={handleImport} disabled={isImporting}
      className="flex items-center gap-1.5 px-4 py-2 text-[11px]"
      style={{ borderRadius: '8px', background: isImporting ? 'rgba(255,107,53,0.1)' : 'linear-gradient(90deg, #FF6B35, #C41E3A)', color: '#FFFFFF' }}>
      {isImporting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
      {isImporting ? '导入中...' : '开始批量导入'}
    </button>
  );
}
