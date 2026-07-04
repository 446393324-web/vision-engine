import { useAppStore } from '@/store';
import { useState } from 'react';
import {
  Search, Plus, MessageSquare, Settings, X, Check, Bot, Trash2, Copy, ToggleLeft, ToggleRight, Edit3, Loader2
} from 'lucide-react';
import { chatWithLLM } from '@/services/veApi';
import '../App.css';

interface AgentItem {
  id: string; name: string; tagline: string; icon: string;
  color: string; category: string; status: 'online' | 'busy' | 'offline';
  desc: string; skills: string[]; enabled: boolean;
}

const cats = ['全部', '创作', '分析', '编辑', '协调'];

export default function AgentsCenterPage() {
  const { agents: storeAgents, updateAgent: storeUpdateAgent, removeAgent: storeRemoveAgent, setCurrentPage } = useAppStore();
  const agents: AgentItem[] = storeAgents as AgentItem[];
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState('全部');
  const [skillFilter, setSkillFilter] = useState('');
  const [configAgent, setConfigAgent] = useState<AgentItem | null>(null);
  const [chatAgent, setChatAgent] = useState<AgentItem | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [chatMsgs, setChatMsgs] = useState<Record<string, { id: string; role: 'user' | 'agent'; content: string }[]>>({});
  const [editingSkill, setEditingSkill] = useState('');
  const [editDesc, setEditDesc] = useState('');

  const filtered = agents.filter((a) => {
    const mc = cat === '全部' || a.category === cat;
    const ms = !search || a.name.includes(search) || a.desc.includes(search);
    const mf = !skillFilter || a.skills.includes(skillFilter);
    return mc && ms && mf;
  });

  const toggleAgentLocal = (id: string) => {
    const a = agents.find((x) => x.id === id);
    if (a) storeUpdateAgent(id, { enabled: !a.enabled });
  };

  const updateAgentLocal = (id: string, updates: Partial<AgentItem>) => {
    storeUpdateAgent(id, updates);
    if (configAgent?.id === id) setConfigAgent((p: AgentItem | null) => p ? { ...p, ...updates } : null);
  };

  const addSkill = (id: string, skill: string) => {
    const s = skill.trim();
    if (!s) { alert('请输入技能名称'); return; }
    const agent = agents.find((a) => a.id === id);
    if (!agent) return;
    if (agent.skills.includes(s)) { alert('该技能已存在'); return; }
    updateAgentLocal(id, { skills: [...agent.skills, s] });
    setEditingSkill('');
  };

  const removeSkill = (id: string, skill: string) => {
    const agent = agents.find((a) => a.id === id); if (!agent) return;
    updateAgentLocal(id, { skills: agent.skills.filter((s) => s !== skill) });
  };

  const deleteAgentLocal = (id: string) => {
    if (window.confirm('确定要删除这个 Agent 吗？')) {
      storeRemoveAgent(id);
      setConfigAgent(null);
      setChatAgent(null);
    }
  };

  const openChat = (agent: AgentItem) => {
    setChatAgent(agent);
    if (!chatMsgs[agent.id]) {
      setChatMsgs((p) => ({ ...p, [agent.id]: [{ id: 'init', role: 'agent' as const, content: `你好！我是${agent.name}，${agent.desc}。有什么可以帮你的？` }] }));
    }
  };

  const [isChatLoading, setIsChatLoading] = useState(false);

  const sendChat = async () => {
    if (!chatInput.trim() || !chatAgent) return;
    const aid = chatAgent.id;
    const m = chatInput.trim();
    setChatMsgs((p) => ({ ...p, [aid]: [...(p[aid] || []), { id: Date.now().toString(), role: 'user' as const, content: m }] }));
    setChatInput('');
    setIsChatLoading(true);

    // Get LLM config from store
    const { apiModels } = useAppStore.getState();
    if (apiModels.length === 0) {
      setChatMsgs((p) => ({ ...p, [aid]: [...(p[aid] || []), { id: (Date.now() + 1).toString(), role: 'agent' as const, content: '⚠️ No LLM model configured. Please add a model in Settings → API Model Management first.' }] }));
      setIsChatLoading(false);
      return;
    }

    const model = apiModels[0];
    try {
      const result = await chatWithLLM({
        provider: model.providerId,
        apiKey: model.apiKey,
        baseUrl: model.baseUrl,
        model: model.modelName,
        messages: [
          { role: 'system', content: `You are ${chatAgent.name}, an AI assistant with the following description: ${chatAgent.desc}. Your skills include: ${chatAgent.skills.join(', ')}. Respond in Chinese unless asked otherwise. Be helpful, concise, and professional.` },
          { role: 'user', content: m },
        ],
      });
      const reply = result?.content || result?.reply || 'No response from LLM.';
      setChatMsgs((p) => ({ ...p, [aid]: [...(p[aid] || []), { id: (Date.now() + 1).toString(), role: 'agent' as const, content: reply }] }));
    } catch (err: any) {
      setChatMsgs((p) => ({ ...p, [aid]: [...(p[aid] || []), { id: (Date.now() + 1).toString(), role: 'agent' as const, content: `⚠️ LLM call failed: ${err.message || 'Unknown error'}\n\nPlease check:\n1. Backend is running (port 3456)\n2. API key is valid\n3. Model provider is accessible` }] }));
    }
    setIsChatLoading(false);
  };

  return (
    <div className="flex h-full relative">
      <div className="flex-1 flex flex-col min-w-0">
        <div className="shrink-0 px-10 pt-8 pb-5">
          <div className="flex items-center justify-between mb-5">
            <div><h1 className="text-[24px] font-bold text-white">智能体中心</h1>
              <p className="text-[13px] mt-1" style={{ color: '#A0AEC0' }}>{agents.filter((a) => a.enabled).length}/{agents.length} 个 Agent 运行中</p></div>
            <div className="flex items-center gap-3">
              <div className="relative w-48">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: '#A0AEC0' }} />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="搜索 Agent..."
                  className="ve-input w-full pl-10 pr-3 py-2.5 text-[13px]" />
              </div>
              <button onClick={() => setCurrentPage('agent-builder')}
                className="ve-btn-primary flex items-center gap-1.5 px-4 py-2.5 text-[13px]"><Plus className="w-4 h-4" />创建 Agent</button>
            </div>
          </div>
          <div className="flex items-center gap-2 mb-3">
            {cats.map((c) => (
              <button key={c} onClick={() => setCat(c)} className="ve-tag"
                style={cat === c ? { background: 'rgba(249,115,22,0.1)', borderColor: 'rgba(249,115,22,0.2)', color: '#F97316' } : {}}>{c}</button>
            ))}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-10 pb-10">
          <div className="grid grid-cols-3 gap-4">
            {filtered.map((a) => (
              <div key={a.id} className="ve-card p-5" style={{ borderRadius: '20px', opacity: a.enabled ? 1 : 0.5 }}>
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 flex items-center justify-center text-[14px] font-bold"
                      style={{ borderRadius: '12px', background: a.color + '10', border: `1px solid ${a.color}25`, color: a.color }}>{a.icon}</div>
                    <div><h3 className="text-[13px] font-semibold text-white">{a.name}</h3><p className="text-[10px]" style={{ color: '#A0AEC0' }}>{a.tagline}</p></div>
                  </div>
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ background: a.status === 'online' ? '#22c55e' : a.status === 'busy' ? '#eab308' : '#64748B', boxShadow: `0 0 6px ${a.status === 'online' ? '#22c55e' : a.status === 'busy' ? '#eab308' : '#64748B'}` }} />
                </div>
                <p className="text-[11px] mb-3 leading-relaxed" style={{ color: '#A0AEC0' }}>{a.desc}</p>
                <div className="flex flex-wrap gap-1 mb-4">
                  {a.skills.map((s) => (
                    <button key={s} onClick={() => setSkillFilter(skillFilter === s ? '' : s)}
                      className="text-[10px] px-2 py-0.5 transition-all"
                      style={{ borderRadius: '6px', background: skillFilter === s ? 'rgba(255,107,53,0.1)' : '#0A0A0A', color: skillFilter === s ? '#FF6B35' : '#A0AEC0', border: `1px solid ${skillFilter === s ? 'rgba(255,107,53,0.15)' : '#222222'}` }}>{s}</button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <button onClick={() => openChat(a)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 text-[11px] font-medium"
                    style={{ borderRadius: '12px', background: a.enabled ? 'rgba(249,115,22,0.08)' : '#111111', color: a.enabled ? '#F97316' : '#64748B' }}>
                    <MessageSquare className="w-3 h-3" />对话</button>
                  <button onClick={() => setConfigAgent(a)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 text-[11px]"
                    style={{ borderRadius: '12px', background: '#0A0A0A', border: '1px solid #222222', color: '#A0AEC0' }}>
                    <Settings className="w-3 h-3" />配置</button>
                </div>
              </div>
            ))}
            {filtered.length === 0 && (
              <div className="col-span-3 flex flex-col items-center justify-center py-20">
                <div className="w-14 h-14 flex items-center justify-center mb-4" style={{ borderRadius: '16px', background: 'rgba(249,115,22,0.06)', border: '1px solid rgba(249,115,22,0.1)' }}>
                  <Bot className="w-7 h-7" style={{ color: '#F97316' }} />
                </div>
                <p className="text-[14px] font-medium text-white mb-1">暂无 Agent</p>
                <p className="text-[12px] max-w-xs text-center mb-4" style={{ color: '#64748B' }}>创建你的第一个 AI 助手，定制专属技能和任务</p>
                <button onClick={() => setCurrentPage('agent-builder')} className="ve-btn-primary flex items-center gap-1.5 px-4 py-2 text-[12px]">
                  <Plus className="w-3.5 h-3.5" />创建 Agent
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Chat Drawer */}
      {chatAgent && (
        <div className="w-[380px] shrink-0 flex flex-col" style={{ background: '#000000', borderLeft: '1px solid #222222' }}>
          <div className="shrink-0 px-5 py-4 flex items-center justify-between" style={{ borderBottom: '1px solid #222222' }}>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 flex items-center justify-center text-[12px] font-bold"
                style={{ borderRadius: '12px', background: chatAgent.color + '10', border: `1px solid ${chatAgent.color}25`, color: chatAgent.color }}>{chatAgent.icon}</div>
              <div><h3 className="text-[13px] font-semibold text-white">{chatAgent.name}</h3>
                <span className="text-[10px]" style={{ color: '#22c55e' }}>● 实时</span></div>
            </div>
            <button onClick={() => setChatAgent(null)} className="p-1" style={{ color: '#64748B' }}><X className="w-4 h-4" /></button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0">
            {(chatMsgs[chatAgent.id] || []).map((m) => (
              <div key={m.id} className={`flex gap-2 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
                {m.role === 'agent' ? (
                  <div className="w-6 h-6 flex items-center justify-center shrink-0 mt-0.5" style={{ borderRadius: '8px', background: 'rgba(249,115,22,0.08)' }}>
                    <Bot className="w-3 h-3" style={{ color: '#FF6B35' }} /></div>
                ) : (
                  <div className="w-6 h-6 flex items-center justify-center shrink-0 text-[10px] font-bold mt-0.5"
                    style={{ borderRadius: '8px', background: '#222222', color: '#FF6B35' }}>U</div>
                )}
                <div className="max-w-[78%] px-3 py-2 text-[11px] leading-relaxed whitespace-pre-line"
                  style={{ borderRadius: '12px', background: m.role === 'agent' ? '#0A0A0A' : 'rgba(255,107,53,0.06)', border: `1px solid ${m.role === 'agent' ? '#222222' : 'rgba(255,107,53,0.12)'}`, color: m.role === 'agent' ? '#A0AEC0' : '#FF6B35' }}>{m.content}</div>
              </div>
            ))}
          </div>
          <div className="shrink-0 p-4" style={{ borderTop: '1px solid #222222' }}>
            <div className="flex gap-2">
              <input type="text" value={chatInput} onChange={(e) => setChatInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !isChatLoading && sendChat()}
                placeholder={isChatLoading ? 'Waiting for response...' : `Message ${chatAgent.name}...`}
                disabled={isChatLoading}
                className="ve-input flex-1 px-3 py-2.5 text-[12px]"
                style={{ opacity: isChatLoading ? 0.5 : 1 }} />
              <button onClick={sendChat} disabled={isChatLoading || !chatInput.trim()} className="px-3 py-2 flex items-center justify-center shrink-0"
                style={{ borderRadius: '10px', background: isChatLoading || !chatInput.trim() ? 'rgba(255,255,255,0.05)' : 'linear-gradient(135deg, #FF6B35, #C41E3A)' }}>
                {isChatLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: '#64748B' }} /> : <Check className="w-3.5 h-3.5" style={{ color: '#FFFFFF' }} />}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Config Drawer - WIDER */}
      {configAgent && (
        <div className="absolute inset-y-0 right-0 w-[420px] flex flex-col z-50"
          style={{ background: '#000000', borderLeft: '1px solid #222222', boxShadow: '-4px 0 20px rgba(0,0,0,0.5)' }}>
          <div className="shrink-0 px-6 py-4 flex items-center justify-between" style={{ borderBottom: '1px solid #222222' }}>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 flex items-center justify-center text-[15px] font-bold"
                style={{ borderRadius: '14px', background: configAgent.color + '10', border: `1px solid ${configAgent.color}25`, color: configAgent.color }}>{configAgent.icon}</div>
              <div><h3 className="text-[15px] font-semibold text-white">{configAgent.name}</h3><p className="text-[11px]" style={{ color: '#A0AEC0' }}>{configAgent.tagline}</p></div>
            </div>
            <button onClick={() => setConfigAgent(null)} className="p-1" style={{ color: '#64748B' }}><X className="w-5 h-5" /></button>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {/* Enable toggle */}
            <div className="p-4" style={{ borderRadius: '14px', background: '#0A0A0A', border: '1px solid #222222' }}>
              <div className="flex items-center justify-between mb-3">
                <span className="text-[13px] text-white font-medium">启用状态</span>
                <button onClick={() => toggleAgentLocal(configAgent.id)}>
                  {agents.find((a) => a.id === configAgent.id)?.enabled
                    ? <ToggleRight className="w-7 h-7" style={{ color: '#FF6B35' }} />
                    : <ToggleLeft className="w-7 h-7" style={{ color: '#64748B' }} />}
                </button>
              </div>
              <div className="flex items-center gap-2 text-[12px]" style={{ color: '#A0AEC0' }}>
                <span className="w-2 h-2 rounded-full" style={{ background: configAgent.status === 'online' ? '#22c55e' : '#eab308' }} />
                {configAgent.status === 'online' ? '在线' : '忙碌'} · {configAgent.category}
              </div>
            </div>

            {/* Editable Description */}
            <div className="p-4" style={{ borderRadius: '14px', background: '#0A0A0A', border: '1px solid #222222' }}>
              <div className="flex items-center gap-2 mb-2">
                <Edit3 className="w-3.5 h-3.5" style={{ color: '#FF6B35' }} />
                <span className="text-[12px] font-medium" style={{ color: '#FF6B35' }}>描述</span>
              </div>
              <textarea
                value={editDesc || configAgent.desc}
                onChange={(e) => {
                  setEditDesc(e.target.value);
                  updateAgentLocal(configAgent.id, { desc: e.target.value });
                }}
                className="w-full h-16 p-3 text-[12px] resize-none outline-none"
                style={{ borderRadius: '10px', background: '#111111', border: '1px solid #333333', color: '#FFFFFF' }}
              />
            </div>

            {/* Editable Skills */}
            <div className="p-4" style={{ borderRadius: '14px', background: '#0A0A0A', border: '1px solid #222222' }}>
              <div className="flex items-center justify-between mb-3">
                <span className="text-[12px] font-medium" style={{ color: '#FF6B35' }}>技能标签</span>
                <span className="text-[10px]" style={{ color: '#64748B' }}>{configAgent.skills.length} 个</span>
              </div>
              <div className="flex flex-wrap gap-2 mb-3">
                {configAgent.skills.map((s: string) => (
                  <div key={s} className="flex items-center gap-1 px-2.5 py-1.5"
                    style={{ borderRadius: '8px', background: '#111111', border: '1px solid #222222' }}>
                    <span className="text-[11px]" style={{ color: '#A0AEC0' }}>{s}</span>
                    <button onClick={() => removeSkill(configAgent.id, s)} className="ml-1" style={{ color: '#64748B' }}><X className="w-3 h-3" /></button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input value={editingSkill} onChange={(e) => setEditingSkill(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addSkill(configAgent.id, editingSkill)}
                  placeholder="添加新技能..." className="flex-1 px-3 py-2 text-[11px] outline-none"
                  style={{ borderRadius: '8px', background: '#111111', border: '1px solid #333333', color: '#FFFFFF' }} />
                <button onClick={() => addSkill(configAgent.id, editingSkill)}
                  className="px-3 py-2 text-[11px]" style={{ borderRadius: '8px', background: '#FF6B35', color: '#FFFFFF' }}>添加</button>
              </div>
            </div>

            {/* Actions */}
            <div className="pt-2 space-y-2">
              <button onClick={() => { openChat(configAgent); setConfigAgent(null); }}
                className="w-full flex items-center justify-center gap-2 py-2.5 text-[12px] font-medium"
                style={{ borderRadius: '12px', background: 'rgba(249,115,22,0.08)', color: '#F97316', border: '1px solid rgba(249,115,22,0.15)' }}>
                <MessageSquare className="w-3.5 h-3.5" />开始对话</button>
              <button onClick={() => { navigator.clipboard.writeText(JSON.stringify(configAgent)); alert('Agent配置已复制到剪贴板'); }}
                className="w-full flex items-center justify-center gap-2 py-2.5 text-[12px]"
                style={{ borderRadius: '12px', background: '#0A0A0A', color: '#A0AEC0', border: '1px solid #222222' }}>
                <Copy className="w-3.5 h-3.5" />复制配置</button>
              <button onClick={() => deleteAgentLocal(configAgent.id)}
                className="w-full flex items-center justify-center gap-2 py-2.5 text-[12px]"
                style={{ borderRadius: '12px', background: 'rgba(239,68,68,0.05)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.1)' }}>
                <Trash2 className="w-3.5 h-3.5" />删除 Agent</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
