import { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Plus, Loader2 } from 'lucide-react';
import { useAppStore } from '@/store';
import { chatWithLLM } from '@/services/veApi';
import type { ChatMessage } from '@/store';
import '../App.css';

export default function AgentPage() {
  const { chatMessages, addMessage, setCurrentPage, agents: agentList } = useAppStore();
  const [input, setInput] = useState('');
  const [activeAgent, setActiveAgent] = useState('all');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  const [isLoading, setIsLoading] = useState(false);

  const handleSend = async () => {
    const m = input.trim(); if (!m || isLoading) return;
    addMessage({ id: Date.now().toString(), role: 'user', content: m, timestamp: Date.now() });
    setInput(''); setIsLoading(true);
    const { apiModels } = useAppStore.getState();
    if (apiModels.length === 0) {
      addMessage({ id: (Date.now() + 1).toString(), role: 'agent', content: 'No LLM model configured. Please add a model in Settings → API Model Management.', agentName: 'System', agentColor: '#ef4444', agentIcon: '!', timestamp: Date.now() });
      setIsLoading(false); return;
    }
    const model = apiModels[0];
    const cur = agentList.find((a) => a.id === activeAgent);
    try {
      const result = await chatWithLLM({
        provider: model.providerId, apiKey: model.apiKey, baseUrl: model.baseUrl, model: model.modelName,
        messages: [
          { role: 'system', content: `You are ${cur?.name || 'an AI assistant'}. ${cur?.desc || 'Help the user with their requests.'} Respond concisely in the same language as the user.` },
          { role: 'user', content: m },
        ],
      });
      addMessage({
        id: (Date.now() + 1).toString(), role: 'agent',
        content: result?.content || result?.reply || 'No response.',
        agentName: cur?.name || '助手', agentColor: cur?.color || '#F97316', agentIcon: cur?.icon || 'A',
        timestamp: Date.now(),
      });
    } catch (err: any) {
      addMessage({ id: (Date.now() + 1).toString(), role: 'agent', content: `Error: ${err.message || 'LLM call failed'}`, agentName: 'Error', agentColor: '#ef4444', agentIcon: '!', timestamp: Date.now() });
    }
    setIsLoading(false);
  };

  // Empty state — no agents created yet
  if (agentList.length === 0) {
    return (
      <div className="flex h-full">
        <div className="flex-1 flex flex-col min-w-0" style={{ background: '#000000' }}>
          <div className="shrink-0 flex items-center gap-3 px-6 py-4" style={{ borderBottom: '1px solid #222222', background: 'rgba(10,10,10,0.5)' }}>
            <div className="w-8 h-8 flex items-center justify-center" style={{ borderRadius: '12px', background: 'linear-gradient(135deg, rgba(249,115,22,0.1), rgba(249,115,22,0.08))', border: '1px solid rgba(249,115,22,0.1)' }}>
              <Bot className="w-4 h-4" style={{ color: '#F97316' }} />
            </div>
            <div>
              <h3 className="text-[13px] font-semibold text-white">Agent 协作群</h3>
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: '#64748B' }} />
                <span className="text-[10px]" style={{ color: '#64748B' }}>暂无 Agent</span>
              </div>
            </div>
          </div>
          <div className="flex-1 flex items-center justify-center">
            <div className="flex flex-col items-center text-center max-w-sm">
              <div className="w-14 h-14 flex items-center justify-center mb-5" style={{ borderRadius: '16px', background: 'rgba(249,115,22,0.06)', border: '1px solid rgba(249,115,22,0.1)' }}>
                <Bot className="w-7 h-7" style={{ color: '#F97316' }} />
              </div>
              <h3 className="text-[16px] font-bold text-white mb-2">Agent 协作空间</h3>
              <p className="text-[13px] leading-relaxed mb-5" style={{ color: '#A0AEC0' }}>
                你还没有创建任何 Agent。去智能体中心创建你的第一个 AI 助手，然后在这里与它们协作对话。
              </p>
              <button
                onClick={() => setCurrentPage('agents-center')}
                className="ve-btn-primary flex items-center gap-1.5 px-5 py-2.5 text-[13px]"
              >
                <Plus className="w-4 h-4" />
                前往智能体中心创建 Agent
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full">
      <div className="w-56 shrink-0 flex flex-col" style={{ background: '#000000', borderRight: '1px solid #222222' }}>
        <div className="px-5 py-4" style={{ borderBottom: '1px solid #222222' }}>
          <h2 className="text-[13px] font-semibold text-white">Agent 群聊</h2>
          <p className="text-[11px] mt-1" style={{ color: '#A0AEC0' }}>多Agent协作空间</p>
        </div>
        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          {agentList.map((a) => (
            <button key={a.id} onClick={() => setActiveAgent(a.id)} className="w-full flex items-center gap-3 p-3 text-left transition-all"
              style={{ borderRadius: '14px', background: activeAgent === a.id ? 'rgba(249,115,22,0.05)' : 'transparent', border: `1px solid ${activeAgent === a.id ? 'rgba(249,115,22,0.1)' : 'transparent'}` }}>
              <div className="w-8 h-8 flex items-center justify-center text-[12px] font-bold shrink-0" style={{ borderRadius: '10px', background: a.color + '12', color: a.color }}>{a.icon}</div>
              <div className="text-left">
                <p className={`text-[12px] font-medium ${activeAgent === a.id ? 'text-[#F97316]' : 'text-white'}`}>{a.name}</p>
                <p className="text-[10px]" style={{ color: '#A0AEC0' }}>{a.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </div>
      <div className="flex-1 flex flex-col min-w-0" style={{ background: '#000000' }}>
        <div className="shrink-0 flex items-center gap-3 px-6 py-4" style={{ borderBottom: '1px solid #222222', background: 'rgba(10,10,10,0.5)' }}>
          <div className="w-8 h-8 flex items-center justify-center" style={{ borderRadius: '12px', background: 'linear-gradient(135deg, rgba(249,115,22,0.1), rgba(249,115,22,0.08))', border: '1px solid rgba(249,115,22,0.1)' }}>
            <Bot className="w-4 h-4" style={{ color: '#F97316' }} />
          </div>
          <div>
            <h3 className="text-[13px] font-semibold text-white">Agent 协作群</h3>
            <div className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: '#22c55e', boxShadow: '0 0 4px #22c55e' }} /><span className="text-[10px] text-[#22c55e]">{agentList.length} 个Agent在线</span></div>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-6 space-y-4 min-h-0">
          {chatMessages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full">
              <Bot className="w-10 h-10 mb-3" style={{ color: '#222222' }} />
              <p className="text-[13px] font-medium text-white mb-1">开始对话</p>
              <p className="text-[11px]" style={{ color: '#64748B' }}>输入消息与 Agent 开始交流</p>
            </div>
          )}
          {chatMessages.map((m: ChatMessage) => (
            <div key={m.id} className={`flex gap-3 ${m.role === 'user' && 'flex-row-reverse'}`}>
              {m.role === 'agent' ? (
                <div className="w-8 h-8 flex items-center justify-center text-[12px] font-bold shrink-0 self-start" style={{ borderRadius: '10px', background: (m.agentColor || '#F97316') + '12', color: m.agentColor || '#F97316' }}>{m.agentIcon || 'A'}</div>
              ) : (
                <div className="w-8 h-8 flex items-center justify-center shrink-0 self-start" style={{ borderRadius: '10px', background: 'rgba(249,115,22,0.08)' }}><User className="w-4 h-4" style={{ color: '#F97316' }} /></div>
              )}
              <div className="max-w-[70%]">
                {m.role === 'agent' && m.agentName && <span className="text-[11px] font-bold mb-1 block" style={{ color: m.agentColor || '#F97316' }}>{m.agentName}</span>}
                <div className={`px-4 py-2.5 text-[12px] leading-relaxed ${m.role === 'agent' ? 'text-white' : ''}`}
                  style={{ borderRadius: '14px', background: m.role === 'agent' ? '#0A0A0A' : 'rgba(249,115,22,0.06)', border: `1px solid ${m.role === 'agent' ? 'rgba(255,255,255,0.05)' : 'rgba(249,115,22,0.12)'}` }}>{m.content}</div>
              </div>
            </div>
          ))}
          <div ref={endRef} />
        </div>
        <div className="shrink-0 p-5" style={{ borderTop: '1px solid #222222', background: 'rgba(10,10,10,0.5)' }}>
          <div className="flex gap-3">
            <input type="text" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleSend()} placeholder="@Agent 名称 来召唤指定Agent..."
              className="ve-input flex-1 px-4 py-3 text-[13px]" />
            <button onClick={handleSend} disabled={!input.trim()} className="px-4 py-3 flex items-center justify-center shrink-0 transition-all"
              style={{ borderRadius: '14px', background: !input.trim() ? 'rgba(255,255,255,0.05)' : 'linear-gradient(135deg, #F97316, #F97316)', boxShadow: !input.trim() ? 'none' : '0 0 15px rgba(249,115,22,0.3)' }}>
              <Send className="w-4 h-4" style={{ color: !input.trim() ? '#A0AEC0' : '#FFFFFF' }} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
