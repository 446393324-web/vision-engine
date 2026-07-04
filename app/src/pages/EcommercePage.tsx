import { useState } from 'react';
import { Lock, Link2, ExternalLink } from 'lucide-react';
import { useAppStore } from '@/store';
import '../App.css';

export default function EcommercePage() {
  const [tab, setTab] = useState<'overview' | 'products' | 'promotions'>('overview');
  const { tiktokConnected, connectTiktok, setCurrentPage } = useAppStore();

  // Empty state when TikTok Shop API is not connected
  if (!tiktokConnected) {
    return (
      <div className="flex flex-col h-full">
        <div className="shrink-0 px-10 pt-8 pb-5">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h1 className="text-[24px] font-bold text-white">电商运营</h1>
              <p className="text-[13px] mt-1" style={{ color: '#A0AEC0' }}>TikTok Shop 数据监控中心</p>
            </div>
            <div className="flex gap-2">
              {([['overview', '总览'], ['products', '商品'], ['promotions', '推广']] as const).map(([k, l]) => (
                <button key={k} onClick={() => setTab(k)} className="ve-tag" style={tab === k ? { background: 'rgba(249,115,22,0.1)', borderColor: 'rgba(249,115,22,0.2)', color: '#F97316', boxShadow: '0 0 10px rgba(249,115,22,0.1)' } : {}}>{l}</button>
              ))}
            </div>
          </div>
        </div>
        <div className="flex-1 flex items-center justify-center px-10 pb-10">
          <div className="flex flex-col items-center max-w-md text-center">
            <div className="w-14 h-14 flex items-center justify-center mb-5" style={{ borderRadius: '16px', background: 'rgba(255,107,53,0.08)', border: '1px solid rgba(255,107,53,0.15)' }}>
              <Lock className="w-7 h-7" style={{ color: '#FF6B35' }} />
            </div>
            <h2 className="text-[18px] font-bold text-white mb-2">需要连接 TikTok Shop API</h2>
            <p className="text-[13px] leading-relaxed mb-6" style={{ color: '#A0AEC0' }}>
              电商运营数据来源于 TikTok Shop Partner API。关联店铺后，你将看到商品、订单、推广等真实数据。
            </p>
            <div className="w-full p-4 mb-5 text-left" style={{ borderRadius: '12px', background: '#0A0A0A', border: '1px solid #1A1A1A' }}>
              <p className="text-[11px] font-medium mb-2" style={{ color: '#64748B' }}>连接步骤：</p>
              <ol className="space-y-1.5">
                {[
                  '前往「后台管理 → API 连接」',
                  '选择「TikTok Shop Partner」',
                  '输入 Access Token 并连接',
                  '关联你的 TikTok Shop 店铺',
                ].map((step, i) => (
                  <li key={i} className="flex items-center gap-2 text-[12px]" style={{ color: '#A0AEC0' }}>
                    <span className="w-5 h-5 flex items-center justify-center shrink-0 text-[10px] font-bold" style={{ borderRadius: '6px', background: 'rgba(255,107,53,0.08)', color: '#FF6B35' }}>{i + 1}</span>
                    {step}
                  </li>
                ))}
              </ol>
            </div>
            <div className="flex items-center gap-3">
              <button onClick={() => setCurrentPage('admin')} className="ve-btn-primary flex items-center gap-1.5 px-5 py-2.5 text-[13px]">
                <Link2 className="w-4 h-4" />前往后台管理连接 API
              </button>
            </div>
            <a href="https://partner.tiktokshop.com/" target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-1 mt-4 text-[11px] transition-colors hover:text-[#FF6B35]" style={{ color: '#64748B' }}>
              <ExternalLink className="w-3 h-3" />查看 TikTok Shop Partner 官方文档
            </a>
          </div>
        </div>
      </div>
    );
  }

  // Connected state — real data would be fetched from TikTok Shop Partner API
  return (
    <div className="flex flex-col h-full">
      <div className="shrink-0 px-10 pt-8 pb-5">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h1 className="text-[24px] font-bold text-white">电商运营</h1>
            <p className="text-[13px] mt-1" style={{ color: '#A0AEC0' }}>TikTok Shop 数据监控中心</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full" style={{ background: '#22c55e', boxShadow: '0 0 6px #22c55e' }} />
            <span className="text-[11px]" style={{ color: '#22c55e' }}>API Connected</span>
          </div>
        </div>
        <div className="flex gap-2">
          {([['overview', 'Overview'], ['products', 'Products'], ['promotions', 'Promotions']] as const).map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className="ve-tag" style={tab === k ? { background: 'rgba(249,115,22,0.1)', borderColor: 'rgba(249,115,22,0.2)', color: '#F97316', boxShadow: '0 0 10px rgba(249,115,22,0.1)' } : {}}>{l}</button>
          ))}
        </div>
      </div>
      <div className="flex-1 flex items-center justify-center px-10 pb-10">
        <div className="flex flex-col items-center text-center max-w-md">
          <div className="w-12 h-12 flex items-center justify-center mb-4" style={{ borderRadius: '14px', background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.15)' }}>
            <svg className="w-6 h-6" style={{ color: '#22c55e' }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h3 className="text-[16px] font-bold text-white mb-2">TikTok Shop API Connected</h3>
          <p className="text-[13px] mb-4" style={{ color: '#A0AEC0' }}>
            Store data sync is active. Product and order data will appear here once your shop is linked.
          </p>
          <div className="w-full p-4 text-left" style={{ borderRadius: '12px', background: '#0A0A0A', border: '1px solid #1A1A1A' }}>
            <p className="text-[11px] font-medium mb-2" style={{ color: '#64748B' }}>Next steps:</p>
            <ol className="space-y-1.5">
              {[
                'Link your TikTok Shop in Admin → API Connections',
                'Products will sync automatically',
                'Order and promotion data updates in real-time',
              ].map((step, i) => (
                <li key={i} className="flex items-center gap-2 text-[12px]" style={{ color: '#A0AEC0' }}>
                  <span className="w-5 h-5 flex items-center justify-center shrink-0 text-[10px] font-bold" style={{ borderRadius: '6px', background: 'rgba(34,197,94,0.08)', color: '#22c55e' }}>{i + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
