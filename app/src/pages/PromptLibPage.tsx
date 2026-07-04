import { useState } from 'react';
import { Copy, Check, Search, BookOpen, Sparkles, Star } from 'lucide-react';
import { useAppStore } from '@/store';
import type { PromptEntry } from '@/store';

const cats = ['全部', '电商美妆', '护肤场景', '短剧场景', '数码产品'];

export default function PromptLibPage() {
  const { promptLibrary, toggleStarPrompt, setPendingPrompt, setCurrentPage } = useAppStore();
  const [cat, setCat] = useState('全部');
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [usedId, setUsedId] = useState<string | null>(null);

  const filtered = promptLibrary.filter((p: PromptEntry) => {
    const mc = cat === '全部' || p.category === cat;
    const ms = !search || p.name.includes(search) || p.positive.includes(search);
    return mc && ms;
  });

  const copy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="flex flex-col h-full">
      <div className="shrink-0 px-10 pt-8 pb-5">
        <div className="flex items-center justify-between mb-5">
          <div><h1 className="text-[24px] font-bold text-white">提示词中心</h1><p className="text-[13px] mt-1" style={{ color: '#A0AEC0' }}>精选 ComfyUI 提示词模板库</p></div>
          <div className="relative w-56">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: '#A0AEC0' }} />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="搜索提示词..."
              className="ve-input w-full pl-10 pr-3 py-2.5 text-[13px]" />
          </div>
        </div>
        <div className="flex gap-2">
          {cats.map((c) => (
            <button key={c} onClick={() => setCat(c)} className="ve-tag"
              style={cat === c ? { background: 'rgba(249,115,22,0.1)', borderColor: 'rgba(249,115,22,0.2)', color: '#F97316' } : {}}>{c}</button>
          ))}
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-10 pb-10">
        <div className="grid grid-cols-3 gap-4">
          {filtered.map((p: PromptEntry) => (
            <div key={p.id} className="ve-card p-4" style={{ borderRadius: '16px' }}>
              <div className="flex items-start justify-between mb-2.5">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-3.5 h-3.5" style={{ color: '#F97316' }} />
                  <h3 className="text-[13px] font-semibold text-white">{p.name}</h3>
                </div>
                <button onClick={() => toggleStarPrompt(p.id)}>
                  <Star className="w-4 h-4" style={{ color: p.starred ? '#FFD700' : '#64748B', fill: p.starred ? '#FFD700' : 'none' }} />
                </button>
              </div>
              <div className="flex flex-wrap gap-1 mb-2.5">
                <span className="text-[10px] px-1.5 py-0.5" style={{ borderRadius: '4px', background: '#0A0A0A', color: '#A0AEC0' }}>{p.category}</span>
                {p.tags.map((t) => (
                  <span key={t} className="text-[10px] px-1.5 py-0.5" style={{ borderRadius: '4px', background: 'rgba(249,115,22,0.06)', color: '#F97316' }}>{t}</span>
                ))}
              </div>
              <p className="text-[11px] mb-1" style={{ color: '#64748B' }}>正向提示词</p>
              <div className="p-2.5 mb-3" style={{ borderRadius: '10px', background: '#0A0A0A' }}>
                <p className="text-[11px] leading-relaxed line-clamp-3" style={{ color: '#A0AEC0' }}>{p.positive}</p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => copy(p.positive, p.id)}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 text-[11px] font-medium transition-all"
                  style={{ borderRadius: '10px', background: copiedId === p.id ? 'rgba(34,197,94,0.08)' : 'rgba(249,115,22,0.06)', color: copiedId === p.id ? '#22c55e' : '#F97316' }}>
                  {copiedId === p.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}{copiedId === p.id ? '已复制' : '复制'}
                </button>
                <button onClick={() => {
                  setPendingPrompt({ positive: p.positive, negative: p.negative || '' });
                  setUsedId(p.id);
                  setTimeout(() => setUsedId(null), 2000);
                  setTimeout(() => setCurrentPage('video-studio'), 300);
                }}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 text-[11px] transition-all"
                  style={{
                    borderRadius: '10px',
                    background: usedId === p.id ? 'rgba(34,197,94,0.08)' : '#0A0A0A',
                    color: usedId === p.id ? '#22c55e' : '#A0AEC0',
                    border: `1px solid ${usedId === p.id ? 'rgba(34,197,94,0.2)' : '#222222'}`,
                  }}>
                  {usedId === p.id ? <Check className="w-3 h-3" /> : <Sparkles className="w-3 h-3" />}{usedId === p.id ? '已发送' : '使用'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
