import { useState } from 'react';
import { Save, RotateCcw, Sparkles, Zap, MessageSquare, Check } from 'lucide-react';
import { useAppStore } from '@/store';
import '../App.css';

const roles = [
  { id: 'creative', name: '创作型', desc: '内容创作和创意设计', icon: Sparkles },
  { id: 'analysis', name: '分析型', desc: '数据分析和洞察提取', icon: Zap },
  { id: 'editing', name: '编辑型', desc: '后期处理和优化', icon: MessageSquare },
];
const allSkills = ['脚本创作', '爆款拆解', '数据分析', '智能剪辑', '字幕生成', 'BGM匹配', '提示词工程', '多语言适配', 'A/B测试', '趋势预测'];

const roleColorMap: Record<string, string> = {
  creative: '#F97316', analysis: '#22c55e', editing: '#FFD700',
};
const roleCatMap: Record<string, string> = {
  creative: '创作', analysis: '分析', editing: '编辑',
};
const roleIconMap: Record<string, string> = {
  creative: 'C', analysis: 'A', editing: 'E',
};

export default function AgentBuilderPage() {
  const { addAgent } = useAppStore();
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [role, setRole] = useState('creative');
  const [systemPrompt, setSystemPrompt] = useState('');
  const [skills, setSkills] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const toggleSkill = (s: string) => setSkills((p) => p.includes(s) ? p.filter((x) => x !== s) : [...p, s]);

  const handleSave = () => {
    if (!name.trim()) { alert('请输入 Agent 名称'); return; }
    const newAgent = {
      id: `agent-${Date.now()}`,
      name: name.trim(),
      tagline: tagline.trim() || roleCatMap[role] || 'AI 助手',
      icon: roleIconMap[role] || 'A',
      color: roleColorMap[role] || '#F97316',
      category: roleCatMap[role] || '创作',
      status: 'online' as const,
      desc: systemPrompt.trim() || `${name} 是一个${roleCatMap[role] || 'AI'}型智能体`,
      skills: skills.length > 0 ? skills : ['通用对话'],
      enabled: true,
      systemPrompt: systemPrompt.trim(),
      role,
    };
    addAgent(newAgent);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleReset = () => {
    setName(''); setTagline(''); setRole('creative'); setSystemPrompt(''); setSkills([]);
  };

  return (
    <div className="flex flex-col h-full">
      <div className="shrink-0 px-10 pt-8 pb-5 flex items-center justify-between">
        <div><h1 className="text-[24px] font-bold text-white">创建智能体</h1><p className="text-[13px] mt-1" style={{ color: '#A0AEC0' }}>自定义你的专属 AI Agent</p></div>
        <div className="flex gap-3">
          <button onClick={handleReset} className="ve-btn-secondary flex items-center gap-2 px-5 py-2.5 text-[13px]"><RotateCcw className="w-4 h-4" />重置</button>
          <button onClick={handleSave} className="ve-btn-primary flex items-center gap-2 px-5 py-2.5 text-[13px] relative">
            {saved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
            {saved ? '已保存' : '保存'}
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-10 pb-10">
        <div className="max-w-3xl space-y-5">
          <div className="ve-card p-6" style={{ borderRadius: '20px' }}>
            <h2 className="text-[13px] font-semibold text-white mb-5">基本信息</h2>
            <div className="grid grid-cols-2 gap-5">
              <div><label className="text-[11px] mb-1.5 block" style={{ color: '#A0AEC0' }}>Agent 名称 *</label>
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="给你的 Agent 起个名字" className="ve-input w-full px-3.5 py-2.5 text-[13px]" />
              </div>
              <div><label className="text-[11px] mb-1.5 block" style={{ color: '#A0AEC0' }}>标语</label>
                <input value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="一句话描述职责" className="ve-input w-full px-3.5 py-2.5 text-[13px]" />
              </div>
            </div>
          </div>
          <div className="ve-card p-6" style={{ borderRadius: '20px' }}>
            <h2 className="text-[13px] font-semibold text-white mb-5">角色类型</h2>
            <div className="grid grid-cols-3 gap-3">
              {roles.map((r) => {
                const Icon = r.icon;
                return (
                  <button key={r.id} onClick={() => setRole(r.id)} className="flex flex-col items-center gap-2 p-4 transition-all"
                    style={{ borderRadius: '16px', background: role === r.id ? 'rgba(249,115,22,0.05)' : '#0A0A0A', border: `1px solid ${role === r.id ? 'rgba(249,115,22,0.2)' : 'rgba(255,255,255,0.04)'}`, color: role === r.id ? '#F97316' : '#A0AEC0', boxShadow: role === r.id ? '0 0 15px rgba(249,115,22,0.08)' : 'none' }}>
                    <Icon className="w-5 h-5" /><span className="text-[12px] font-medium">{r.name}</span><span className="text-[10px]" style={{ opacity: 0.6 }}>{r.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="ve-card p-6" style={{ borderRadius: '20px' }}>
            <h2 className="text-[13px] font-semibold text-white mb-5">系统提示词</h2>
            <textarea value={systemPrompt} onChange={(e) => setSystemPrompt(e.target.value)} placeholder="定义 Agent 的行为准则和专业领域..."
              className="ve-input w-full h-28 p-4 text-[13px] resize-none" />
          </div>
          <div className="ve-card p-6" style={{ borderRadius: '20px' }}>
            <h2 className="text-[13px] font-semibold text-white mb-5">技能选择</h2>
            <div className="flex flex-wrap gap-2">
              {allSkills.map((s) => (
                <button key={s} onClick={() => toggleSkill(s)} className="px-4 py-2 text-[12px] transition-all"
                  style={{ borderRadius: '16px', background: skills.includes(s) ? 'rgba(249,115,22,0.08)' : '#0A0A0A', border: `1px solid ${skills.includes(s) ? 'rgba(249,115,22,0.2)' : 'rgba(255,255,255,0.04)'}`, color: skills.includes(s) ? '#F97316' : '#A0AEC0' }}>{s}</button>
              ))}
            </div>
            <p className="text-[11px] mt-4" style={{ color: '#A0AEC0' }}>已选择 {skills.length} 个技能</p>
          </div>
        </div>
      </div>
    </div>
  );
}
