import { useState, useMemo } from 'react';
import {
  Search, Bookmark, BookmarkCheck, Globe, Clock, BarChart3,
  ExternalLink, Plus, Trash2, Sparkles, Star, Crown,
  Lock, AlertTriangle, Zap
} from 'lucide-react';
import { useAppStore } from '@/store';
import '../App.css';

type SubTab = 'search' | 'competitor' | 'inspiration' | 'cases';

const productCats = ['全部类目', '美妆', '3C', '服装', '食品', '家居', '运动'];
const countries = ['全部国家', '美国', '英国', '日本', '东南亚', '中东', '拉美'];
const timeRanges = ['过去7天', '过去30天', '过去90天'];

/* Real data only — no mock data. Videos come from TikTok API when connected. */

const caseStudies = [
  { title: 'e.l.f. Cosmetics TikTok Shop', tag: '美妆', sales: '$2.3M', roi: '8.5x', engagement: '12.3%', highlight: '利用#eyeslipsface挑战赛，邀请500+创作者进行产品测评' },
  { title: 'Nexxus 护发品牌出海', tag: '个护', sales: '$1.8M', roi: '6.2x', engagement: '9.7%', highlight: '结合东南亚用户偏好调整内容策略，短视频转化率提升300%' },
  { title: 'Anker 3C配件', tag: '3C', sales: '$5.1M', roi: '11.3x', engagement: '7.8%', highlight: '通过达人矩阵覆盖不同价位段产品，配合直播实现爆发式增长' },
  { title: 'Halara 运动服装', tag: '服装', sales: '$3.7M', roi: '9.1x', engagement: '15.2%', highlight: '聚焦"试穿对比"内容类型，真实感视频获得极高用户信任度' },
  { title: 'Bala Bangles 健身手环', tag: '运动', sales: '$890K', roi: '5.4x', engagement: '18.7%', highlight: '早期入场TikTok Shop，抢占细分赛道先机' },
  { title: 'Gymshark 联名款', tag: '运动', sales: '$4.2M', roi: '7.8x', engagement: '11.5%', highlight: '联名款发布配合达人矩阵，72小时内售罄' },
];

export default function TrendingPage() {
  const {
    tiktokConnected, connectTiktok, setCurrentPage,
    tiktokVideos, bookmarkedIds: storeBookmarks, toggleBookmark
  } = useAppStore();

  const bookmarkedIds = new Set(storeBookmarks);

  const [subTab, setSubTab] = useState<SubTab>('search');
  const [activeProductCat, setActiveProductCat] = useState('全部类目');
  const [activeCountry, setActiveCountry] = useState('全部国家');
  const [activeTime, setActiveTime] = useState('过去7天');
  const [searchQuery, setSearchQuery] = useState('');

  /* Competitor tracking — user-managed list, starts empty */
  const [competitors, setCompetitors] = useState<{ name: string; handle: string; followers: string; videos: number; engagement: string; topProduct: string }[]>([]);
  const [showAddComp, setShowAddComp] = useState(false);
  const [newCompHandle, setNewCompHandle] = useState('');

  const toggleBookmarkLocal = (id: string) => toggleBookmark(id);

  const addCompetitor = () => {
    if (!newCompHandle.trim()) return;
    setCompetitors((p) => [...p, { name: newCompHandle, handle: newCompHandle, followers: '—', videos: 0, engagement: '—%', topProduct: '—' }]);
    setNewCompHandle('');
    setShowAddComp(false);
  };

  /* Filter TikTok videos — real data from API only */
  const filteredVideos = useMemo(() => {
    if (!tiktokConnected) return [];
    if (tiktokVideos.length === 0) return [];
    return tiktokVideos.filter((v) => {
      const matchCat = activeProductCat === '全部类目' || v.category === activeProductCat;
      const matchCountry = activeCountry === '全部国家' || v.region === activeCountry;
      const matchSearch = !searchQuery || v.title.toLowerCase().includes(searchQuery.toLowerCase()) || v.author.toLowerCase().includes(searchQuery.toLowerCase()) || v.productTags.some((t) => t.includes(searchQuery));
      return matchCat && matchCountry && matchSearch;
    });
  }, [tiktokConnected, tiktokVideos, activeProductCat, activeCountry, searchQuery]);

  const bookmarkedVideos = useMemo(() => {
    if (!tiktokConnected) return [];
    return tiktokVideos.filter((v) => bookmarkedIds.has(v.id));
  }, [tiktokConnected, tiktokVideos, bookmarkedIds]);

  /* ===== TikTok API Not Connected State ===== */
  if (!tiktokConnected) {
    return (
      <div className="flex h-full" style={{ background: '#000000' }}>
        {/* Sub nav */}
        <div className="w-[200px] shrink-0 flex flex-col" style={{ background: '#000000', borderRight: '1px solid #222222' }}>
          <div className="p-4 space-y-1">
            {[
              { id: 'search' as SubTab, label: '搜索爆款', icon: Search },
              { id: 'competitor' as SubTab, label: '竞对监控', icon: BarChart3 },
              { id: 'inspiration' as SubTab, label: '我的灵感库', icon: BookmarkCheck },
              { id: 'cases' as SubTab, label: '精选案例', icon: Crown },
            ].map((t) => {
              const Icon = t.icon;
              const isActive = subTab === t.id;
              return (
                <button key={t.id} onClick={() => setSubTab(t.id)}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 text-[12px] transition-all"
                  style={{ borderRadius: '10px', background: isActive ? 'rgba(255,107,53,0.08)' : 'transparent', color: isActive ? '#FF6B35' : '#64748B' }}>
                  <Icon className="w-3.5 h-3.5" />{t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Main content — empty state */}
        <div className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center max-w-md">
            {/* Lock icon */}
            <div className="w-16 h-16 flex items-center justify-center mb-5"
              style={{ borderRadius: '20px', background: 'rgba(255,107,53,0.06)', border: '1px solid rgba(255,107,53,0.12)' }}>
              <Lock className="w-7 h-7" style={{ color: '#FF6B35' }} />
            </div>
            <h2 className="text-[18px] font-semibold text-white mb-2">需要连接 TikTok API</h2>
            <p className="text-[13px] text-center mb-1" style={{ color: '#64748B' }}>
              爆款社区的数据来源于 TikTok Business API
            </p>
            <p className="text-[12px] text-center mb-6" style={{ color: '#374151' }}>
              连接后才能获取真实的热门视频、竞品数据和趋势分析
            </p>

            <div className="w-full p-4 mb-5" style={{ borderRadius: '12px', background: '#0A0A0A', border: '1px solid #1A1A1A' }}>
              <div className="flex items-center gap-2 mb-3">
                <AlertTriangle className="w-3.5 h-3.5" style={{ color: '#eab308' }} />
                <span className="text-[11px] font-medium" style={{ color: '#eab308' }}>连接说明</span>
              </div>
              <ol className="space-y-2 text-[11px]" style={{ color: '#64748B' }}>
                <li className="flex items-start gap-2">
                  <span className="text-[10px] shrink-0 w-4 h-4 flex items-center justify-center" style={{ borderRadius: '50%', background: '#222222', color: '#A0AEC0' }}>1</span>
                  前往「后台管理 → API模型管理」添加 TikTok Business API
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[10px] shrink-0 w-4 h-4 flex items-center justify-center" style={{ borderRadius: '50%', background: '#222222', color: '#A0AEC0' }}>2</span>
                  获取 TikTok for Business 开发者 Token
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[10px] shrink-0 w-4 h-4 flex items-center justify-center" style={{ borderRadius: '50%', background: '#222222', color: '#A0AEC0' }}>3</span>
                  填入 API Key 并连接，即可获取真实数据
                </li>
              </ol>
            </div>

            <div className="flex gap-3">
              <button onClick={() => setCurrentPage('admin')}
                className="flex items-center gap-2 px-5 py-2.5 text-[12px] font-medium transition-all hover:opacity-90"
                style={{ borderRadius: '10px', background: 'linear-gradient(90deg, #FF6B35, #C41E3A)', color: '#FFFFFF' }}>
                <Zap className="w-3.5 h-3.5" />前往后台管理连接 API
              </button>
              {/* Dev shortcut: simulate connection */}
              <button onClick={() => connectTiktok('')}
                className="flex items-center gap-2 px-4 py-2.5 text-[11px]"
                style={{ borderRadius: '10px', background: '#111111', color: '#64748B', border: '1px solid #222222' }}>
                <Sparkles className="w-3 h-3" />模拟连接（开发测试）
              </button>
            </div>

            <a href="https://business-api.tiktok.com/portal/docs/marketing-api-get-started/v1.3" target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-1 mt-4 text-[11px] transition-opacity hover:opacity-80"
              style={{ color: '#3B82F6' }}>
              <ExternalLink className="w-3 h-3" />TikTok Business API 文档
            </a>
          </div>
        </div>
      </div>
    );
  }

  /* ===== CONNECTED STATE ===== */
  return (
    <div className="flex h-full" style={{ background: '#000000' }}>
      {/* Sub nav */}
      <div className="w-[200px] shrink-0 flex flex-col" style={{ background: '#000000', borderRight: '1px solid #222222' }}>
        <div className="p-4 space-y-1">
          {[
            { id: 'search' as SubTab, label: '搜索爆款', icon: Search },
            { id: 'competitor' as SubTab, label: '竞对监控', icon: BarChart3 },
            { id: 'inspiration' as SubTab, label: '我的灵感库', icon: BookmarkCheck },
            { id: 'cases' as SubTab, label: '精选案例', icon: Crown },
          ].map((t) => {
            const Icon = t.icon;
            const isActive = subTab === t.id;
            return (
              <button key={t.id} onClick={() => setSubTab(t.id)}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 text-[12px] transition-all"
                style={{ borderRadius: '10px', background: isActive ? 'rgba(255,107,53,0.08)' : 'transparent', color: isActive ? '#FF6B35' : '#64748B' }}>
                <Icon className="w-3.5 h-3.5" />{t.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar */}
        <div className="shrink-0 px-6 py-3 flex items-center gap-3" style={{ borderBottom: '1px solid #222222' }}>
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5" style={{ color: '#64748B' }} />
            <input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="搜索视频、达人、产品标签..."
              className="w-full pl-8 pr-3 py-2 text-[12px] outline-none"
              style={{ borderRadius: '10px', background: '#111111', border: '1px solid #222222', color: '#FFFFFF' }} />
          </div>
          <div className="flex gap-2">
            {productCats.map((c) => (
              <button key={c} onClick={() => setActiveProductCat(c)}
                className="px-3 py-1.5 text-[11px] transition-all"
                style={{ borderRadius: '8px', background: activeProductCat === c ? '#FF6B35' : '#111111', color: activeProductCat === c ? '#FFFFFF' : '#64748B' }}>{c}</button>
            ))}
          </div>
          <div className="flex gap-2 ml-auto">
            <select value={activeCountry} onChange={(e) => setActiveCountry(e.target.value)}
              className="text-[11px] px-2 py-1.5 outline-none cursor-pointer"
              style={{ borderRadius: '8px', background: '#111111', border: '1px solid #222222', color: '#A0AEC0' }}>
              {countries.map((c) => <option key={c}>{c}</option>)}
            </select>
            <select value={activeTime} onChange={(e) => setActiveTime(e.target.value)}
              className="text-[11px] px-2 py-1.5 outline-none cursor-pointer"
              style={{ borderRadius: '8px', background: '#111111', border: '1px solid #222222', color: '#A0AEC0' }}>
              {timeRanges.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 scrollbar-none">
          {/* ===== SEARCH ===== */}
          {subTab === 'search' && (
            <div>
              <div className="grid grid-cols-4 gap-4">
                {filteredVideos.map((v) => (
                  <div key={v.id} className="overflow-hidden transition-all group cursor-pointer"
                    style={{ borderRadius: '16px', background: '#000000', border: '1px solid #222222' }}
                    onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'rgba(255,107,53,0.3)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#222222'; }}>
                    <div className="aspect-video relative overflow-hidden" style={{ borderRadius: '16px 16px 0 0' }}>
                      <img src={v.thumbnail} alt={v.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                      <div className="absolute inset-0" style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.7), transparent)' }} />
                      <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1 px-2 py-1" style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', borderRadius: '6px' }}>
                        <Clock className="w-3 h-3" style={{ color: '#A0AEC0' }} /><span className="text-[10px]" style={{ color: '#A0AEC0' }}>{v.duration}s</span>
                      </div>
                      <div className="absolute top-2.5 right-2.5">
                        <button onClick={(e) => { e.stopPropagation(); toggleBookmarkLocal(v.id); }}
                          className="p-1.5 transition-all" style={{ background: 'rgba(0,0,0,0.5)', borderRadius: '8px' }}>
                          {bookmarkedIds.has(v.id) ? <BookmarkCheck className="w-3.5 h-3.5" style={{ color: '#F97316' }} /> : <Bookmark className="w-3.5 h-3.5" style={{ color: '#FFFFFF' }} />}
                        </button>
                      </div>
                      <div className="absolute top-2.5 left-2.5 flex gap-1">
                        <span className="text-[9px] px-1.5 py-0.5" style={{ background: 'rgba(0,0,0,0.5)', borderRadius: '4px', color: '#A0AEC0' }}>{v.category}</span>
                        <span className="text-[9px] px-1.5 py-0.5 flex items-center gap-0.5" style={{ background: 'rgba(0,0,0,0.5)', borderRadius: '4px', color: '#A0AEC0' }}><Globe className="w-2 h-2" />{v.region}</span>
                      </div>
                    </div>
                    <div className="p-4">
                      <h3 className="text-[12px] leading-snug mb-2" style={{ color: '#FFFFFF', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{v.title}</h3>
                      <p className="text-[10px] mb-2" style={{ color: '#64748B' }}>{v.author}</p>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-[9px] px-1.5 py-0.5" style={{ background: 'rgba(34,197,94,0.1)', borderRadius: '4px', color: '#22c55e' }}>{v.trendScore}分</span>
                          <span className="text-[9px]" style={{ color: '#64748B' }}>{formatNum(v.views)}播放</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              {filteredVideos.length === 0 && (
                <div className="flex flex-col items-center justify-center py-16">
                  <Search className="w-10 h-10 mb-3" style={{ color: '#222222' }} />
                  <p className="text-[14px]" style={{ color: '#64748B' }}>没有找到匹配的视频</p>
                </div>
              )}
            </div>
          )}

          {/* ===== COMPETITOR ===== */}
          {subTab === 'competitor' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-[14px] font-semibold text-white">竞品监控列表</h3>
                <button onClick={() => setShowAddComp(true)}
                  className="flex items-center gap-1.5 text-[11px] px-3 py-2"
                  style={{ borderRadius: '8px', background: '#111111', color: '#FF6B35', border: '1px solid #222222' }}><Plus className="w-3.5 h-3.5" />添加竞对</button>
              </div>
              {showAddComp && (
                <div className="p-3 flex gap-2" style={{ borderRadius: '12px', background: '#111111', border: '1px solid #222222' }}>
                  <input value={newCompHandle} onChange={(e) => setNewCompHandle(e.target.value)} placeholder="输入 TikTok 账号 @handle"
                    className="flex-1 px-3 py-2 text-[12px] outline-none"
                    style={{ borderRadius: '8px', background: '#0A0A0A', border: '1px solid #222222', color: '#FFFFFF' }} />
                  <button onClick={addCompetitor}
                    className="px-4 py-2 text-[11px]"
                    style={{ borderRadius: '8px', background: '#FF6B35', color: '#FFFFFF' }}>添加</button>
                </div>
              )}
              <div className="ve-card overflow-hidden" style={{ borderRadius: '16px' }}>
                <table className="w-full">
                  <thead><tr style={{ borderBottom: '1px solid #222222' }}>
                    {['账号', '粉丝数', '视频数', '互动率', '爆款产品', '操作'].map((h) => (
                      <th key={h} className="text-left px-4 py-3 text-[11px] font-medium" style={{ color: '#64748B' }}>{h}</th>
                    ))}
                  </tr></thead>
                  <tbody>{competitors.map((c, i) => (
                    <tr key={i} style={{ borderBottom: '1px solid rgba(255,255,255,0.02)' }}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0" style={{ background: 'rgba(249,115,22,0.1)', color: '#F97316' }}>{c.name[0]}</div>
                          <div><p className="text-[12px] text-white">{c.name}</p><p className="text-[10px]" style={{ color: '#64748B' }}>{c.handle}</p></div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[12px] font-mono" style={{ color: '#A0AEC0' }}>{c.followers}</td>
                      <td className="px-4 py-3 text-[12px] font-mono" style={{ color: '#A0AEC0' }}>{c.videos}</td>
                      <td className="px-4 py-3"><span className="text-[10px] px-2 py-0.5" style={{ borderRadius: '4px', background: 'rgba(249,115,22,0.08)', color: '#F97316' }}>{c.engagement}</span></td>
                      <td className="px-4 py-3 text-[11px]" style={{ color: '#A0AEC0' }}>{c.topProduct}</td>
                      <td className="px-4 py-3">
                        <button onClick={() => setCompetitors((p) => p.filter((_, idx) => idx !== i))} style={{ color: '#ef4444' }}><Trash2 className="w-3.5 h-3.5" /></button>
                      </td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </div>
          )}

          {/* ===== INSPIRATION ===== */}
          {subTab === 'inspiration' && (
            <div>
              <div className="grid grid-cols-4 gap-4">
                {bookmarkedVideos.map((v) => (
                  <div key={v.id} className="overflow-hidden transition-all group cursor-pointer"
                    style={{ borderRadius: '16px', background: '#000000', border: '1px solid #222222' }}
                    onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'rgba(255,107,53,0.3)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#222222'; }}>
                    <div className="aspect-video relative overflow-hidden" style={{ borderRadius: '16px 16px 0 0' }}>
                      <img src={v.thumbnail} alt={v.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                      <div className="absolute inset-0" style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.7), transparent)' }} />
                      <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1 px-2 py-1" style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', borderRadius: '6px' }}>
                        <Clock className="w-3 h-3" style={{ color: '#A0AEC0' }} /><span className="text-[10px]" style={{ color: '#A0AEC0' }}>{v.duration}s</span>
                      </div>
                      <div className="absolute top-2.5 right-2.5">
                        <button onClick={(e) => { e.stopPropagation(); toggleBookmarkLocal(v.id); }}
                          className="p-1.5 transition-all" style={{ background: 'rgba(0,0,0,0.5)', borderRadius: '8px' }}>
                          <BookmarkCheck className="w-3.5 h-3.5" style={{ color: '#F97316' }} />
                        </button>
                      </div>
                    </div>
                    <div className="p-4">
                      <h3 className="text-[12px] leading-snug mb-2" style={{ color: '#FFFFFF', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{v.title}</h3>
                      <p className="text-[10px] mb-2" style={{ color: '#64748B' }}>{v.author}</p>
                      <div className="flex gap-1 flex-wrap">
                        {v.productTags.map((t) => (
                          <span key={t} className="text-[9px] px-1.5 py-0.5" style={{ borderRadius: '4px', background: '#111111', color: '#A0AEC0' }}>{t}</span>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              {bookmarkedVideos.length === 0 && (
                <div className="flex flex-col items-center justify-center py-16">
                  <Bookmark className="w-10 h-10 mb-3" style={{ color: '#222222' }} />
                  <p className="text-[14px] mb-1" style={{ color: '#64748B' }}>还没有收藏的视频</p>
                  <p className="text-[11px]" style={{ color: '#374151' }}>在「搜索爆款」中点击书签图标收藏</p>
                </div>
              )}
            </div>
          )}

          {/* ===== CASES ===== */}
          {subTab === 'cases' && (
            <div className="space-y-4 max-w-4xl mx-auto">
              {caseStudies.map((c, i) => (
                <div key={i} className="p-5 transition-all"
                  style={{ borderRadius: '16px', background: '#0A0A0A', border: '1px solid #1A1A1A' }}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'rgba(255,107,53,0.15)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#1A1A1A'; }}>
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 flex items-center justify-center shrink-0" style={{ borderRadius: '12px', background: 'rgba(249,115,22,0.06)' }}>
                      <Star className="w-5 h-5" style={{ color: '#F97316' }} />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="text-[14px] font-semibold text-white">{c.title}</h3>
                        <span className="text-[10px] px-2 py-0.5" style={{ borderRadius: '4px', background: 'rgba(249,115,22,0.08)', color: '#F97316' }}>{c.tag}</span>
                      </div>
                      <p className="text-[12px] mb-3 leading-relaxed" style={{ color: '#64748B' }}>{c.highlight}</p>
                      <div className="flex items-center gap-4">
                        <div className="text-center"><p className="text-[10px]" style={{ color: '#64748B' }}>销售额</p><p className="text-[13px] font-semibold" style={{ color: '#FF6B35' }}>{c.sales}</p></div>
                        <div className="text-center"><p className="text-[10px]" style={{ color: '#64748B' }}>ROI</p><p className="text-[13px] font-semibold" style={{ color: '#22c55e' }}>{c.roi}</p></div>
                        <div className="text-center"><p className="text-[10px]" style={{ color: '#64748B' }}>互动率</p><p className="text-[13px] font-semibold" style={{ color: '#3B82F6' }}>{c.engagement}</p></div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function formatNum(n: number): string {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
  return n.toString();
}
