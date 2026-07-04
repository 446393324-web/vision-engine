import { useState, useRef } from 'react';
import {
  Upload, Search, Grid3X3, List, Image, Video, Box, Music, Palette,
  FileText, X, Download, Trash2, Eye, FileUp
} from 'lucide-react';
import { useAppStore } from '@/store';
import '../App.css';

interface Asset {
  id: string; name: string; type: string; size: string; created: string;
  url?: string; // for uploaded files
}

const typeConfig: Record<string, { icon: typeof Image; color: string; bg: string; ext: string[] }> = {
  '图片': { icon: Image, color: '#F97316', bg: 'rgba(249,115,22,0.06)', ext: ['.png', '.jpg', '.jpeg', '.webp', '.gif'] },
  '视频': { icon: Video, color: '#F97316', bg: 'rgba(249,115,22,0.06)', ext: ['.mp4', '.mov', '.avi', '.webm'] },
  '3D':   { icon: Box,   color: '#a855f7', bg: 'rgba(168,85,247,0.06)', ext: ['.glb', '.gltf', '.obj', '.fbx'] },
  '音频': { icon: Music, color: '#22c55e', bg: 'rgba(34,197,94,0.06)', ext: ['.mp3', '.wav', '.aac', '.ogg'] },
  '场景': { icon: Palette, color: '#FFD700', bg: 'rgba(255,215,0,0.06)', ext: ['.hdr', '.exr', '.jpg'] },
};

const filters = ['全部', '图片', '视频', '3D', '音频', '场景', '人物', '服装', '道具'];

function getFileType(name: string): string {
  const ext = name.slice(name.lastIndexOf('.')).toLowerCase();
  for (const [type, cfg] of Object.entries(typeConfig)) {
    if (cfg.ext.includes(ext)) return type;
  }
  return '图片';
}

function formatSize(bytes: number): string {
  if (bytes > 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes > 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${bytes} B`;
}

export default function AssetsPage() {
  const { assets: storeAssets, addAsset, removeAsset } = useAppStore();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('全部');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [previewAsset, setPreviewAsset] = useState<Asset | null>(null);
  const [fullscreenAsset, setFullscreenAsset] = useState<Asset | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const assets: Asset[] = storeAssets;

  const filtered = assets.filter((a) => {
    const matchSearch = !search || a.name.toLowerCase().includes(search.toLowerCase());
    const matchFilter = filter === '全部' || a.type === filter;
    return matchSearch && matchFilter;
  });

  const handleFiles = (files: FileList | null) => {
    if (!files) return;
    Array.from(files).forEach((file) => {
      const type = getFileType(file.name);
      addAsset({
        id: `upload-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        type,
        size: formatSize(file.size),
        created: new Date().toISOString().slice(0, 10),
        url: URL.createObjectURL(file),
      });
    });
  };

  const handleDelete = (id: string) => {
    if (window.confirm('确定要删除这个文件吗？')) {
      removeAsset(id);
      if (previewAsset?.id === id) setPreviewAsset(null);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  return (
    <div className="flex h-full relative">
      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="shrink-0 px-10 pt-8 pb-5">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h1 className="text-[24px] font-bold text-white">我的资产</h1>
              <p className="text-[13px] mt-1" style={{ color: '#A0AEC0' }}>{assets.length} 个文件</p>
            </div>
            <div className="flex items-center gap-3">
              <div className="relative w-48">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: '#A0AEC0' }} />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="搜索资产..."
                  className="ve-input w-full pl-10 pr-3 py-2.5 text-[13px]" />
              </div>
              <div className="flex overflow-hidden" style={{ borderRadius: '10px', background: '#0A0A0A', border: '1px solid #222222' }}>
                <button onClick={() => setView('grid')} className="p-2 transition-colors"
                  style={{ color: view === 'grid' ? '#F97316' : '#A0AEC0', background: view === 'grid' ? 'rgba(249,115,22,0.08)' : 'transparent' }}><Grid3X3 className="w-4 h-4" /></button>
                <button onClick={() => setView('list')} className="p-2 transition-colors"
                  style={{ color: view === 'list' ? '#F97316' : '#A0AEC0', background: view === 'list' ? 'rgba(249,115,22,0.08)' : 'transparent' }}><List className="w-4 h-4" /></button>
              </div>
              {/* REAL upload button */}
              <input type="file" ref={fileInputRef} className="hidden" multiple
                accept=".png,.jpg,.jpeg,.webp,.mp4,.mov,.glb,.gltf,.mp3,.wav,.hdr,.exr"
                onChange={(e) => handleFiles(e.target.files)} />
              <button onClick={() => fileInputRef.current?.click()}
                className="ve-btn-primary flex items-center gap-1.5 px-3 py-2.5 text-[12px]">
                <Upload className="w-4 h-4" />上传
              </button>
            </div>
          </div>
          <div className="flex gap-2">
            {filters.map((f) => (
              <button key={f} onClick={() => setFilter(f)} className="ve-tag"
                style={filter === f ? { background: 'rgba(249,115,22,0.1)', borderColor: 'rgba(249,115,22,0.2)', color: '#F97316', boxShadow: '0 0 10px rgba(249,115,22,0.1)' } : {}}>{f}</button>
            ))}
          </div>
        </div>

        {/* Drag & Drop Zone */}
        <div className="flex-1 overflow-y-auto px-10 pb-10"
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}>

          {isDragging && (
            <div className="fixed inset-0 z-40 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }}>
              <div className="flex flex-col items-center">
                <FileUp className="w-12 h-12 mb-3" style={{ color: '#FF6B35' }} />
                <p className="text-[18px] font-medium text-white">松开以上传文件</p>
                <p className="text-[13px] mt-1" style={{ color: '#64748B' }}>支持图片、视频、3D模型、音频</p>
              </div>
            </div>
          )}

          {view === 'grid' ? (
            <div className="grid grid-cols-5 gap-4">
              {filtered.map((a) => {
                const cfg = typeConfig[a.type] || { icon: FileText, color: '#A0AEC0', bg: 'rgba(255,255,255,0.03)', ext: [] };
                const Icon = cfg.icon;
                return (
                  <div key={a.id} className="ve-card p-4 cursor-pointer group transition-all relative"
                    style={{ borderRadius: '20px' }}
                    onClick={() => setPreviewAsset(a)}>
                    {/* Hover actions */}
                    <div className="absolute top-3 right-3 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                      <button onClick={(e) => { e.stopPropagation(); setPreviewAsset(a); }}
                        className="p-1.5" style={{ borderRadius: '6px', background: 'rgba(0,0,0,0.6)', color: '#FFFFFF' }}>
                        <Eye className="w-3 h-3" />
                      </button>
                      <button onClick={(e) => { e.stopPropagation(); handleDelete(a.id); }}
                        className="p-1.5" style={{ borderRadius: '6px', background: 'rgba(0,0,0,0.6)', color: '#ef4444' }}>
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="aspect-[4/3] flex items-center justify-center mb-3 transition-all group-hover:scale-[1.02]"
                      style={{ borderRadius: '14px', background: cfg.bg }}>
                      {a.url ? (
                        a.type === '图片' ? <img src={a.url} className="w-full h-full object-cover" style={{ borderRadius: '14px' }} />
                        : <Icon className="w-8 h-8" style={{ color: cfg.color }} strokeWidth={1.5} />
                      ) : (
                        <Icon className="w-8 h-8" style={{ color: cfg.color }} strokeWidth={1.5} />
                      )}
                    </div>
                    <p className="text-[12px] text-white truncate">{a.name}</p>
                    <p className="text-[10px] mt-0.5" style={{ color: '#A0AEC0' }}>{a.size} · {a.type}</p>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="ve-card overflow-hidden" style={{ borderRadius: '20px' }}>
              <table className="w-full">
                <thead><tr style={{ borderBottom: '1px solid #222222' }}>
                  {['名称', '类型', '大小', '创建日期', '操作'].map((h) => (
                    <th key={h} className="text-left px-5 py-3 text-[11px] font-medium" style={{ color: '#A0AEC0' }}>{h}</th>
                  ))}
                </tr></thead>
                <tbody>{filtered.map((a) => {
                  const cfg = typeConfig[a.type] || { icon: FileText, color: '#A0AEC0', bg: 'rgba(255,255,255,0.03)', ext: [] };
                  const Icon = cfg.icon;
                  return (
                    <tr key={a.id} className="transition-colors hover:bg-white/[0.01] cursor-pointer" style={{ borderBottom: '1px solid rgba(255,255,255,0.02)' }}
                      onClick={() => setPreviewAsset(a)}>
                      <td className="px-5 py-3 flex items-center gap-3">
                        <div className="w-8 h-8 flex items-center justify-center shrink-0" style={{ borderRadius: '10px', background: cfg.bg }}>
                          <Icon className="w-4 h-4" style={{ color: cfg.color }} />
                        </div>
                        <span className="text-[13px] text-white">{a.name}</span>
                      </td>
                      <td className="px-5 py-3 text-[13px]" style={{ color: '#A0AEC0' }}>{a.type}</td>
                      <td className="px-5 py-3 text-[13px]" style={{ color: '#A0AEC0' }}>{a.size}</td>
                      <td className="px-5 py-3 text-[13px]" style={{ color: '#A0AEC0' }}>{a.created}</td>
                      <td className="px-5 py-3">
                        <div className="flex gap-2">
                          <button onClick={(e) => { e.stopPropagation(); setPreviewAsset(a); }}
                            className="p-1.5" style={{ borderRadius: '6px', color: '#A0AEC0' }}><Eye className="w-3.5 h-3.5" /></button>
                          <button onClick={(e) => { e.stopPropagation(); handleDelete(a.id); }}
                            className="p-1.5" style={{ borderRadius: '6px', color: '#ef4444' }}><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}</tbody>
              </table>
            </div>
          )}

          {filtered.length === 0 && (
            <div className="flex flex-col items-center justify-center h-48">
              <Search className="w-10 h-10 mb-3" style={{ color: '#222222' }} />
              <p className="text-[14px] text-white mb-1">没有找到文件</p>
              <p className="text-[12px]" style={{ color: '#64748B' }}>试试其他筛选条件或上传新文件</p>
            </div>
          )}
        </div>
      </div>

      {/* Preview Modal Overlay */}
      {previewAsset && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center"
          style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)' }}
          onClick={() => setPreviewAsset(null)}>
          <div className="w-[520px] max-h-[85vh] flex flex-col overflow-hidden"
            style={{
              background: '#000000',
              border: '1px solid #222222',
              borderRadius: '20px',
              boxShadow: '0 0 60px rgba(0,0,0,0.8), 0 0 20px rgba(255,107,53,0.05)',
            }}
            onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div className="shrink-0 px-6 py-4 flex items-center justify-between" style={{ borderBottom: '1px solid #222222' }}>
              <h3 className="text-[14px] font-semibold text-white">文件详情</h3>
              <button onClick={() => setPreviewAsset(null)}
                className="p-1.5 transition-all"
                style={{ borderRadius: '8px', color: '#64748B' }}
                onMouseEnter={(e) => { e.currentTarget.style.background = '#222222'; e.currentTarget.style.color = '#FFFFFF'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#64748B'; }}>
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-5 scrollbar-none">
              {/* Preview */}
              <div className="flex items-center justify-center py-6" style={{ borderRadius: '16px', background: '#0A0A0A', border: '1px solid #1A1A1A', minHeight: 200 }}>
                {(() => {
                  const cfg = typeConfig[previewAsset.type] || { icon: FileText, color: '#A0AEC0', bg: 'rgba(255,255,255,0.03)', ext: [] };
                  const Icon = cfg.icon;
                  if (previewAsset.type === '视频' && previewAsset.url) {
                    return (
                      <video controls className="max-w-full max-h-56" style={{ borderRadius: '12px' }}
                        poster={''}>
                        <source src={previewAsset.url} type="video/mp4" />
                        <p className="text-[11px]" style={{ color: '#64748B' }}>浏览器不支持视频播放</p>
                      </video>
                    );
                  }
                  if (previewAsset.type === '图片' && previewAsset.url) {
                    return (
                      <div className="relative cursor-pointer group" onClick={() => setFullscreenAsset(previewAsset)}>
                        <img src={previewAsset.url} className="max-w-full max-h-56 object-contain" style={{ borderRadius: '12px' }} />
                        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                          style={{ borderRadius: '12px', background: 'rgba(0,0,0,0.4)' }}>
                          <span className="text-[12px] text-white flex items-center gap-1.5">
                            <Eye className="w-4 h-4" />点击放大
                          </span>
                        </div>
                      </div>
                    );
                  }
                  if (previewAsset.type === '3D') {
                    return (
                      <div className="flex flex-col items-center gap-3">
                        <div className="relative" style={{ perspective: 400 }}>
                          <div style={{ width: 120, height: 120, transformStyle: 'preserve-3d', animation: 'spin3d 6s linear infinite' }}>
                            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(135deg, #a855f733, #FF6B3533)', border: '2px solid #a855f7', borderRadius: 12, transform: 'translateZ(30px)' }} />
                            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(135deg, #FF6B3533, #a855f733)', border: '2px solid #FF6B35', borderRadius: 12, transform: 'rotateY(90deg) translateZ(30px)' }} />
                            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(135deg, #a855f722, #3B82F622)', border: '2px solid #3B82F6', borderRadius: 12, transform: 'rotateX(90deg) translateZ(30px)' }} />
                          </div>
                        </div>
                        <Icon className="w-8 h-8" style={{ color: cfg.color }} />
                        <span className="text-[10px]" style={{ color: '#64748B' }}>3D预览（点击下载后用专业软件查看）</span>
                        <style>{`@keyframes spin3d { from { transform: rotateX(-15deg) rotateY(0deg); } to { transform: rotateX(-15deg) rotateY(360deg); } }`}</style>
                      </div>
                    );
                  }
                  return <Icon className="w-20 h-20" style={{ color: cfg.color }} strokeWidth={1} />;
                })()}
              </div>

              {/* Info */}
              <div className="space-y-4">
                <div>
                  <span className="text-[11px] block mb-1.5" style={{ color: '#64748B' }}>文件名</span>
                  <p className="text-[14px] text-white break-all">{previewAsset.name}</p>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3" style={{ borderRadius: '10px', background: '#0A0A0A', border: '1px solid #1A1A1A' }}>
                    <span className="text-[10px] block mb-1" style={{ color: '#64748B' }}>类型</span>
                    <p className="text-[13px] text-white">{previewAsset.type}</p>
                  </div>
                  <div className="p-3" style={{ borderRadius: '10px', background: '#0A0A0A', border: '1px solid #1A1A1A' }}>
                    <span className="text-[10px] block mb-1" style={{ color: '#64748B' }}>大小</span>
                    <p className="text-[13px] text-white">{previewAsset.size}</p>
                  </div>
                  <div className="p-3" style={{ borderRadius: '10px', background: '#0A0A0A', border: '1px solid #1A1A1A' }}>
                    <span className="text-[10px] block mb-1" style={{ color: '#64748B' }}>创建日期</span>
                    <p className="text-[13px] text-white">{previewAsset.created}</p>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="pt-2 flex gap-3">
                {previewAsset.url && (
                  <a href={previewAsset.url} download={previewAsset.name}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 text-[12px] font-medium transition-all"
                    style={{ borderRadius: '12px', background: 'rgba(249,115,22,0.08)', color: '#F97316', border: '1px solid rgba(249,115,22,0.15)' }}>
                    <Download className="w-3.5 h-3.5" />下载文件
                  </a>
                )}
                <button onClick={() => handleDelete(previewAsset.id)}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 text-[12px] transition-all"
                  style={{ borderRadius: '12px', background: 'rgba(239,68,68,0.05)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.1)' }}>
                  <Trash2 className="w-3.5 h-3.5" />删除
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Image Viewer */}
      {fullscreenAsset && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.92)', backdropFilter: 'blur(4px)' }}
          onClick={() => setFullscreenAsset(null)}>
          <div className="relative max-w-[90vw] max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
            {fullscreenAsset.url && fullscreenAsset.type === '图片' ? (
              <img src={fullscreenAsset.url} className="max-w-full max-h-[90vh] object-contain" style={{ borderRadius: '8px' }} />
            ) : fullscreenAsset.type === '视频' && fullscreenAsset.url ? (
              <video controls autoPlay className="max-w-full max-h-[90vh]" style={{ borderRadius: '8px' }}>
                <source src={fullscreenAsset.url} type="video/mp4" />
              </video>
            ) : null}
            <div className="absolute top-0 left-0 right-0 flex items-center justify-between px-4 py-3"
              style={{ background: 'linear-gradient(to bottom, rgba(0,0,0,0.7), transparent)' }}>
              <span className="text-[13px] text-white">{fullscreenAsset.name}</span>
              <div className="flex items-center gap-2">
                {fullscreenAsset.url && (
                  <a href={fullscreenAsset.url} download={fullscreenAsset.name}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-[11px]"
                    style={{ borderRadius: '8px', background: 'rgba(255,255,255,0.1)', color: '#FFFFFF' }}>
                    <Download className="w-3.5 h-3.5" />下载
                  </a>
                )}
                <button onClick={() => setFullscreenAsset(null)}
                  className="p-2"
                  style={{ borderRadius: '8px', background: 'rgba(255,255,255,0.1)', color: '#FFFFFF' }}>
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
