import { useAppStore } from '@/store';
import {
  Clapperboard, Sparkles, BookOpen, Flame, Wrench, Bot, Users,
  FolderOpen, Gamepad2, ShoppingCart, Brain, Film, Globe
} from 'lucide-react';

const groups = [
  { title: '创作', items: [
    { id: 'video-studio', icon: Clapperboard, label: '创作工作室' },
    { id: 'capcut-mate', icon: Film, label: 'CapCut Mate' },
  ]},
  { title: '管理', items: [
    { id: 'prompt-builder', icon: Sparkles, label: '提示词生成' },
    { id: 'prompt-lib', icon: BookOpen, label: '提示词中心' },
    { id: 'trending', icon: Flame, label: '爆款社区' },
  ]},
  { title: '', items: [
    { id: 'ai-tools', icon: Wrench, label: 'AI工具箱' },
    { id: 'agents-center', icon: Bot, label: '智能体中心' },
    { id: 'agent', icon: Users, label: 'Agent群聊' },
    { id: 'agentic-hub', icon: Globe, label: 'Agentic Hub' },
  ]},
  { title: '', items: [
    { id: 'my-assets', icon: FolderOpen, label: '我的资产' },
    { id: 'automation', icon: Gamepad2, label: 'AutoControl' },
  ]},
  { title: '', items: [
    { id: 'ecommerce', icon: ShoppingCart, label: '电商运营' },
    { id: 'knowledge', icon: Brain, label: '知识库' },
  ]},
];

export default function Sidebar() {
  const { currentPage, setCurrentPage } = useAppStore();

  return (
    <div className="h-full w-[200px] flex flex-col shrink-0 z-40"
      style={{ background: '#000000', borderRight: '1px solid #111111' }}>
      {/* Logo */}
      <div className="flex items-center gap-3 px-5 h-[48px] shrink-0"
        style={{ borderBottom: '1px solid #111111' }}>
        <div className="w-7 h-7 flex items-center justify-center shrink-0"
          style={{ borderRadius: '10px', background: 'linear-gradient(135deg, #FF6B35, #C41E3A)' }}>
          <span className="text-[11px] font-bold text-white">V</span>
        </div>
        <span className="text-[13px] font-bold text-white whitespace-nowrap">Vision Engine</span>
      </div>

      {/* Nav */}
      <div className="flex-1 overflow-y-auto py-3 space-y-1 scrollbar-none">
        {groups.map((group, gi) => (
          <div key={gi} className="px-3">
            {/* Group title */}
            {group.title && (
              <div className="px-3 pt-2 pb-1">
                <span
                  className="text-[11px] font-medium uppercase tracking-wider"
                  style={{ color: '#374151' }}
                >
                  {group.title}
                </span>
              </div>
            )}
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = currentPage === item.id;
              return (
                <button key={item.id} onClick={() => setCurrentPage(item.id)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 text-left transition-all duration-200 group relative"
                  style={{
                    borderRadius: '8px',
                    background: isActive ? 'rgba(255,255,255,0.03)' : 'transparent',
                    color: isActive ? '#FFFFFF' : '#64748B',
                    borderLeft: isActive ? '3px solid #FF6B35' : '3px solid transparent',
                  }}
                  onMouseEnter={(e) => {
                    if (!isActive) e.currentTarget.style.color = '#FFFFFF';
                  }}
                  onMouseLeave={(e) => {
                    if (!isActive) e.currentTarget.style.color = '#64748B';
                  }}
                >
                  <Icon className="w-[20px] h-[20px] shrink-0" strokeWidth={isActive ? 2.5 : 1.5} />
                  <span className="text-[14px] font-medium whitespace-nowrap">{item.label}</span>
                  {isActive && (
                    <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5"
                      style={{ background: '#FF6B35', borderRadius: '0 2px 2px 0' }} />
                  )}
                </button>
              );
            })}
            {gi < groups.length - 1 && group.title && (
              <div className="my-1.5" />
            )}
          </div>
        ))}
      </div>

      {/* Status */}
      <div className="shrink-0 px-5 py-2.5 flex items-center gap-2.5"
        style={{ borderTop: '1px solid #111111' }}>
        <span className="w-2 h-2 rounded-full animate-pulse shrink-0"
          style={{ background: '#22c55e', boxShadow: '0 0 6px #22c55e' }} />
        <span className="text-[11px]" style={{ color: '#64748B' }}>ComfyUI已连接</span>
      </div>
    </div>
  );
}
