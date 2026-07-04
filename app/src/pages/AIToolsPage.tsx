import { useState } from 'react';
import {
  Search, Play, Wand2, Scissors, Mic, Palette,
  FileImage, Type, Sparkles, Clapperboard, Music, RefreshCw,
  Box, CheckCircle, Plus, X, Trash2, Image, Video, Globe,
  Subtitles, Cpu, Lightbulb, Layers, Loader2
} from 'lucide-react';
import { useAppStore } from '@/store';
import { runToolTask } from '@/services/veApi';
import type { AITool } from '@/store';
import '../App.css';

const cats = ['全部', '图像处理', '视频处理', '音频处理', '风格转换', '字幕处理', '效率工具'];

const iconMap: Record<string, typeof Wand2> = {
  FileImage, Scissors, Clapperboard, RefreshCw, Palette, Mic,
  Music, Sparkles, Type, Box, Wand2, Image, Video, Globe,
  Subtitles, Cpu, Lightbulb, Layers,
};
const iconKeys = Object.keys(iconMap);

export default function AIToolsPage() {
  const { aiTools, setAiToolStatus, addAiTool, removeAiTool } = useAppStore();
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState('全部');
  const [, setRunningId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCat, setNewCat] = useState('图像处理');
  const [newIconKey, setNewIconKey] = useState('Wand2');

  const filtered = aiTools.filter((t: AITool) =>
    (cat === '全部' || t.category === cat) &&
    (!search || t.name.includes(search) || t.description.includes(search))
  );

  const handleRun = async (tool: AITool) => {
    if (tool.status === 'running') {
      setAiToolStatus(tool.id, 'ready'); setRunningId(null); return;
    }
    setAiToolStatus(tool.id, 'running'); setRunningId(tool.id);
    try {
      await runToolTask(tool.id, tool.name, tool.category);
      setAiToolStatus(tool.id, 'ready');
      setRunningId((curr) => curr === tool.id ? null : curr);
    } catch (err: any) {
      setAiToolStatus(tool.id, 'error');
      setRunningId((curr) => curr === tool.id ? null : curr);
      alert(`Tool execution failed: ${err.message || 'Unknown error'}\n\nPlease check:\n1. Backend is running\n2. Required dependencies are installed`);
    }
  };

  const handleAdd = () => {
    if (!newName.trim()) { alert('请输入工具名称'); return; }
    const tool: AITool = {
      id: `tool-${Date.now()}`,
      name: newName.trim(),
      icon: newIconKey,
      description: newDesc.trim() || newName.trim(),
      category: newCat,
      status: 'ready',
    };
    addAiTool(tool);
    setNewName(''); setNewDesc(''); setNewCat('图像处理'); setNewIconKey('Wand2');
    setShowAdd(false);
  };

  const getIcon = (iconName: string) => iconMap[iconName] || Wand2;

  return (
    <div className="flex flex-col h-full">
      <div className="shrink-0 px-10 pt-8 pb-5">
        <div className="flex items-center justify-between mb-5">
          <div><h1 className="text-[24px] font-bold text-white">AI 工具箱</h1><p className="text-[13px] mt-1" style={{ color: '#A0AEC0' }}>{aiTools.filter((t) => t.status === 'ready').length} 个工具就绪 · {aiTools.filter((t) => t.status === 'running').length} 个运行中</p></div>
          <div className="flex items-center gap-3">
            <div className="relative w-64">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: '#A0AEC0' }} />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="搜索工具..." className="ve-input w-full pl-10 pr-3 py-2.5 text-[13px]" />
            </div>
            <button onClick={() => setShowAdd(true)} className="ve-btn-primary flex items-center gap-1.5 px-4 py-2.5 text-[13px]">
              <Plus className="w-4 h-4" />添加工具
            </button>
          </div>
        </div>
        <div className="flex gap-2">
          {cats.map((c) => <button key={c} onClick={() => setCat(c)} className="ve-tag" style={cat === c ? { background: 'rgba(249,115,22,0.1)', borderColor: 'rgba(249,115,22,0.2)', color: '#F97316', boxShadow: '0 0 10px rgba(249,115,22,0.1)' } : {}}>{c}</button>)}
        </div>
      </div>

      {/* Add Tool Form */}
      {showAdd && (
        <div className="shrink-0 px-10 pb-4">
          <div className="ve-card p-5" style={{ borderRadius: '16px', borderColor: '#FF6B35' }}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[14px] font-semibold text-white">添加 AI 工具</h3>
              <button onClick={() => setShowAdd(false)} className="p-1" style={{ color: '#64748B' }}><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-4 gap-4 mb-4">
              <div><label className="text-[11px] mb-1.5 block" style={{ color: '#A0AEC0' }}>工具名称 *</label>
                <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="如：图片放大" className="ve-input w-full px-3 py-2 text-[13px]" /></div>
              <div><label className="text-[11px] mb-1.5 block" style={{ color: '#A0AEC0' }}>分类</label>
                <select value={newCat} onChange={(e) => setNewCat(e.target.value)} className="ve-input w-full px-3 py-2 text-[13px]">{cats.filter((c) => c !== '全部').map((c) => <option key={c}>{c}</option>)}</select></div>
              <div className="col-span-2"><label className="text-[11px] mb-1.5 block" style={{ color: '#A0AEC0' }}>描述</label>
                <input value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="工具功能描述..." className="ve-input w-full px-3 py-2 text-[13px]" /></div>
            </div>
            <div className="mb-4">
              <label className="text-[11px] mb-2 block" style={{ color: '#A0AEC0' }}>选择图标</label>
              <div className="flex flex-wrap gap-2">
                {iconKeys.map((k) => {
                  const Icon = iconMap[k];
                  return (
                    <button key={k} onClick={() => setNewIconKey(k)}
                      className="w-9 h-9 flex items-center justify-center transition-all"
                      style={{ borderRadius: '10px', background: newIconKey === k ? 'rgba(249,115,22,0.1)' : '#0A0A0A', border: `1px solid ${newIconKey === k ? '#FF6B35' : '#222222'}` }}>
                      <Icon className="w-4 h-4" style={{ color: newIconKey === k ? '#FF6B35' : '#64748B' }} />
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={handleAdd} className="ve-btn-primary flex items-center gap-1.5 px-4 py-2 text-[12px]"><Plus className="w-3.5 h-3.5" />确认添加</button>
              <button onClick={() => setShowAdd(false)} className="ve-btn-secondary flex items-center gap-1.5 px-4 py-2 text-[12px]"><X className="w-3.5 h-3.5" />取消</button>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-10 pb-10">
        <div className="grid grid-cols-4 gap-4">
          {filtered.map((tool: AITool) => {
            const Icon = getIcon(tool.icon);
            const isRunning = tool.status === 'running';
            return (
              <div key={tool.id} className="ve-card p-5 group" style={{ borderRadius: '20px' }}>
                <div className="flex items-start justify-between mb-4">
                  <div className="w-10 h-10 flex items-center justify-center" style={{ borderRadius: '12px', background: 'rgba(249,115,22,0.08)' }}>
                    <Icon className="w-5 h-5" style={{ color: '#F97316' }} />
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => { if (window.confirm('确定删除这个工具？')) removeAiTool(tool.id); }}
                      className="p-1 opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: '#64748B' }}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-2 h-2 rounded-full" style={{ background: isRunning ? '#eab308' : tool.status === 'error' ? '#F97316' : '#22c55e', boxShadow: `0 0 4px ${isRunning ? '#eab308' : tool.status === 'error' ? '#F97316' : '#22c55e'}` }} />
                  </div>
                </div>
                <h3 className="text-[13px] font-semibold text-white mb-1">{tool.name}</h3>
                <p className="text-[11px] mb-4 leading-relaxed" style={{ color: '#A0AEC0' }}>{tool.description}</p>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] px-2 py-0.5" style={{ borderRadius: '6px', background: '#0A0A0A', color: '#A0AEC0' }}>{tool.category}</span>
                  <button onClick={() => handleRun(tool)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium transition-all"
                    style={{ borderRadius: '12px', background: isRunning ? 'rgba(34,197,94,0.1)' : 'rgba(249,115,22,0.06)', color: isRunning ? '#22c55e' : '#F97316', border: `1px solid ${isRunning ? 'rgba(34,197,94,0.2)' : 'rgba(249,115,22,0.15)'}` }}>
                    {isRunning ? <><CheckCircle className="w-3 h-3" />运行中</> : <><Play className="w-3 h-3" />运行</>}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        {filtered.length === 0 && (
          <div className="flex flex-col items-center justify-center h-48">
            <div className="w-14 h-14 flex items-center justify-center mb-4" style={{ borderRadius: '16px', background: 'rgba(249,115,22,0.06)', border: '1px solid rgba(249,115,22,0.1)' }}>
              <Wand2 className="w-7 h-7" style={{ color: '#F97316' }} />
            </div>
            <p className="text-[14px] font-medium text-white mb-1">AI 工具箱为空</p>
            <p className="text-[12px] text-center max-w-xs mb-4" style={{ color: '#64748B' }}>添加你常用的 AI 处理工具，如图像处理、视频处理、音频处理等</p>
            <button onClick={() => setShowAdd(true)} className="ve-btn-primary flex items-center gap-1.5 px-4 py-2 text-[12px]">
              <Plus className="w-3.5 h-3.5" />添加工具
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
