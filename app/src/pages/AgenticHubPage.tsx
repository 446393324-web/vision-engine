/**
 * TikTok Agentic Hub Page
 * MCP Client interface for TikTok for Business
 */
import { useState, useEffect, useCallback } from 'react';
import {
  Link2, Loader2, CheckCircle, XCircle, Play, Power, RefreshCw,
  Zap, TrendingUp, Activity, Video, Rocket, Users, Palette,
  Settings, ExternalLink, Shield, Eye, BarChart3, FolderOpen,
  ChevronRight, Globe, AlertTriangle
} from 'lucide-react';
import { useAppStore } from '@/store';
import {
  connectMCP, disconnectMCP, getMCPSessions, callMCPTool,
  validateTikTokToken, getCampaigns, getReports,
  AGENTIC_SKILLS,
} from '@/services/mcpApi';
import '../App.css';

const iconMap: Record<string, React.ReactNode> = {
  Zap: <Zap className="w-4 h-4" />,
  TrendingUp: <TrendingUp className="w-4 h-4" />,
  Activity: <Activity className="w-4 h-4" />,
  Video: <Video className="w-4 h-4" />,
  Rocket: <Rocket className="w-4 h-4" />,
  Users: <Users className="w-4 h-4" />,
  Palette: <Palette className="w-4 h-4" />,
  Sync: <RefreshCw className="w-4 h-4" />,
};

export default function AgenticHubPage() {
  const { settings, updateSettings, tiktokToken, connectTiktok } = useAppStore();

  // Connection state
  const [mcpConnected, setMcpConnected] = useState(false);
  const [mcpSession, setMcpSession] = useState<any>(null);
  const [connecting, setConnecting] = useState(false);
  const [accessToken, setAccessToken] = useState('');
  const [advertiserId, setAdvertiserId] = useState('');
  const [serverType, setServerType] = useState<'progressive' | 'full'>('progressive');

  // Data
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [selectedSkill, setSelectedSkill] = useState<string | null>(null);
  const [toolResult, setToolResult] = useState<any>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [error, setError] = useState('');

  // Check existing sessions on mount
  useEffect(() => {
    getMCPSessions().then((res) => {
      if (res.sessions?.length > 0) {
        setMcpConnected(true);
        setMcpSession(res.sessions[0]);
      }
    }).catch(() => {});
  }, []);

  // Handle MCP connection
  const handleConnect = useCallback(async () => {
    if (!accessToken.trim()) { setError('Access Token required'); return; }
    setConnecting(true); setError('');
    try {
      // First validate the token
      const validation = await validateTikTokToken(accessToken);
      if (!validation.valid) { setError('Invalid access token'); setConnecting(false); return; }

      // Connect to MCP
      const result = await connectMCP(accessToken, serverType);
      setMcpConnected(true);
      setMcpSession(result);

      // Save token to store
      connectTiktok(accessToken);
      updateSettings({ ...settings, tiktokToken: accessToken });
    } catch (err: any) {
      setError(err.message || 'Connection failed');
    }
    setConnecting(false);
  }, [accessToken, serverType, settings, updateSettings, connectTiktok]);

  // Handle disconnect
  const handleDisconnect = useCallback(async () => {
    if (!mcpSession?.sessionId) return;
    try {
      await disconnectMCP(mcpSession.sessionId);
      setMcpConnected(false);
      setMcpSession(null);
      setCampaigns([]);
      setReports([]);
    } catch (err: any) {
      setError(err.message);
    }
  }, [mcpSession]);

  // Fetch campaigns
  const handleFetchCampaigns = useCallback(async () => {
    if (!tiktokToken || !advertiserId) { setError('Token and Advertiser ID required'); return; }
    setLoadingData(true); setError('');
    try {
      const data = await getCampaigns(tiktokToken, advertiserId);
      setCampaigns(data.data?.list || []);
    } catch (err: any) {
      setError(err.message);
    }
    setLoadingData(false);
  }, [tiktokToken, advertiserId]);

  // Fetch reports
  const handleFetchReports = useCallback(async () => {
    if (!tiktokToken || !advertiserId) { setError('Token and Advertiser ID required'); return; }
    setLoadingData(true); setError('');
    try {
      const data = await getReports(tiktokToken, advertiserId);
      setReports(data.data?.list || []);
    } catch (err: any) {
      setError(err.message);
    }
    setLoadingData(false);
  }, [tiktokToken, advertiserId]);

  // Execute skill
  const handleExecuteSkill = useCallback(async (skillId: string) => {
    if (!mcpSession?.sessionId) { setError('MCP not connected'); return; }
    setSelectedSkill(skillId);
    setLoadingData(true); setError('');
    try {
      const result = await callMCPTool(mcpSession.sessionId, skillId, {
        advertiser_id: advertiserId,
        action: 'execute',
      });
      setToolResult(result);
    } catch (err: any) {
      setError(err.message);
    }
    setLoadingData(false);
  }, [mcpSession, advertiserId]);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="shrink-0 px-10 pt-8 pb-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-[24px] font-bold text-white">Agentic Hub</h1>
            <p className="text-[13px] mt-1" style={{ color: '#A0AEC0' }}>TikTok for Business MCP Integration</p>
          </div>
          <div className="flex items-center gap-3">
            {mcpConnected ? (
              <>
                <div className="flex items-center gap-2 px-3 py-1.5" style={{ borderRadius: '8px', background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.15)' }}>
                  <span className="w-2 h-2 rounded-full" style={{ background: '#22c55e', boxShadow: '0 0 6px #22c55e' }} />
                  <span className="text-[11px]" style={{ color: '#22c55e' }}>MCP Connected</span>
                </div>
                <button onClick={handleDisconnect} className="px-3 py-1.5 text-[11px] flex items-center gap-1.5" style={{ borderRadius: '8px', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.15)', color: '#ef4444' }}>
                  <Power className="w-3 h-3" />Disconnect
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2 px-3 py-1.5" style={{ borderRadius: '8px', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.15)' }}>
                <span className="w-2 h-2 rounded-full" style={{ background: '#ef4444' }} />
                <span className="text-[11px]" style={{ color: '#ef4444' }}>MCP Disconnected</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-10 pb-10">
        {/* Error display */}
        {error && (
          <div className="mb-4 p-3 flex items-center gap-2" style={{ borderRadius: '10px', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.15)' }}>
            <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: '#ef4444' }} />
            <span className="text-[12px]" style={{ color: '#ef4444' }}>{error}</span>
          </div>
        )}

        {/* Connection Panel */}
        {!mcpConnected && (
          <div className="mb-6 p-6" style={{ borderRadius: '16px', background: '#0A0A0A', border: '1px solid #1A1A1A' }}>
            <h3 className="text-[16px] font-bold text-white mb-4 flex items-center gap-2">
              <Link2 className="w-5 h-5" style={{ color: '#FF6B35' }} />Connect to TikTok MCP Server
            </h3>

            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="text-[11px] block mb-1.5" style={{ color: '#64748B' }}>Access Token <span style={{ color: '#ef4444' }}>*</span></label>
                <input
                  type="password"
                  value={accessToken}
                  onChange={(e) => setAccessToken(e.target.value)}
                  placeholder="Your TikTok for Business Access Token"
                  className="w-full px-3 py-2.5 text-[12px]"
                  style={{ borderRadius: '10px', background: '#111111', border: '1px solid #222222', color: '#FFFFFF' }}
                />
                <p className="text-[10px] mt-1" style={{ color: '#64748B' }}>Get from TikTok Ads Manager → Tools → Business Account → API Access</p>
              </div>
              <div>
                <label className="text-[11px] block mb-1.5" style={{ color: '#64748B' }}>Advertiser ID</label>
                <input
                  type="text"
                  value={advertiserId}
                  onChange={(e) => setAdvertiserId(e.target.value)}
                  placeholder="e.g., 1234567890"
                  className="w-full px-3 py-2.5 text-[12px]"
                  style={{ borderRadius: '10px', background: '#111111', border: '1px solid #222222', color: '#FFFFFF' }}
                />
              </div>
            </div>

            <div className="flex items-center gap-4 mb-4">
              <span className="text-[11px]" style={{ color: '#64748B' }}>Server Type:</span>
              <div className="flex gap-2">
                <button
                  onClick={() => setServerType('progressive')}
                  className="px-3 py-1.5 text-[11px]"
                  style={{ borderRadius: '6px', background: serverType === 'progressive' ? 'rgba(255,107,53,0.1)' : '#111111', border: `1px solid ${serverType === 'progressive' ? 'rgba(255,107,53,0.2)' : '#222222'}`, color: serverType === 'progressive' ? '#FF6B35' : '#A0AEC0' }}
                >Progressive (40 core tools)</button>
                <button
                  onClick={() => setServerType('full')}
                  className="px-3 py-1.5 text-[11px]"
                  style={{ borderRadius: '6px', background: serverType === 'full' ? 'rgba(255,107,53,0.1)' : '#111111', border: `1px solid ${serverType === 'full' ? 'rgba(255,107,53,0.2)' : '#222222'}`, color: serverType === 'full' ? '#FF6B35' : '#A0AEC0' }}
                >Full (400 tools)</button>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={handleConnect}
                disabled={connecting}
                className="px-6 py-2.5 text-[12px] font-medium flex items-center gap-2"
                style={{ borderRadius: '10px', background: 'linear-gradient(135deg, #FF6B35, #C41E3A)', color: '#FFFFFF', opacity: connecting ? 0.6 : 1 }}
              >
                {connecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
                {connecting ? 'Connecting...' : 'Connect to MCP'}
              </button>
              <a href="https://business-api.tiktok.com/portal/docs/how-to-connect-to-tiktok-for-business-mcp-server/v1.3" target="_blank" rel="noopener noreferrer"
                className="px-4 py-2.5 text-[12px] flex items-center gap-1.5" style={{ borderRadius: '10px', background: '#111111', border: '1px solid #222222', color: '#A0AEC0' }}>
                <ExternalLink className="w-3.5 h-3.5" />Docs
              </a>
            </div>
          </div>
        )}

        {/* Connected: Session Info */}
        {mcpConnected && mcpSession && (
          <div className="mb-6 p-4 flex items-center justify-between" style={{ borderRadius: '12px', background: 'rgba(34,197,94,0.04)', border: '1px solid rgba(34,197,94,0.1)' }}>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4" style={{ color: '#22c55e' }} />
                <span className="text-[12px] font-medium" style={{ color: '#22c55e' }}>{mcpSession.toolsCount} tools available</span>
              </div>
              <div className="w-px h-4" style={{ background: '#1A1A1A' }} />
              <span className="text-[11px]" style={{ color: '#64748B' }}>Server: {mcpSession.serverUrl?.replace('https://', '')}</span>
              <div className="w-px h-4" style={{ background: '#1A1A1A' }} />
              <span className="text-[11px]" style={{ color: '#64748B' }}>Expires: {new Date(mcpSession.expiresAt).toLocaleDateString()}</span>
            </div>
            <div className="flex gap-2">
              <button onClick={handleFetchCampaigns} disabled={loadingData} className="px-3 py-1.5 text-[11px] flex items-center gap-1.5" style={{ borderRadius: '6px', background: '#111111', border: '1px solid #222222', color: '#A0AEC0' }}>
                <FolderOpen className="w-3 h-3" />{loadingData ? 'Loading...' : 'Campaigns'}
              </button>
              <button onClick={handleFetchReports} disabled={loadingData} className="px-3 py-1.5 text-[11px] flex items-center gap-1.5" style={{ borderRadius: '6px', background: '#111111', border: '1px solid #222222', color: '#A0AEC0' }}>
                <BarChart3 className="w-3 h-3" />{loadingData ? 'Loading...' : 'Reports'}
              </button>
            </div>
          </div>
        )}

        {/* Skills Grid */}
        <h3 className="text-[16px] font-bold text-white mb-4 flex items-center gap-2">
          <Zap className="w-5 h-5" style={{ color: '#FF6B35' }} />Available Skills
        </h3>
        <div className="grid grid-cols-2 gap-3 mb-8">
          {AGENTIC_SKILLS.map((skill) => (
            <div
              key={skill.id}
              className="p-4 cursor-pointer transition-all"
              style={{
                borderRadius: '12px',
                background: selectedSkill === skill.id ? 'rgba(255,107,53,0.06)' : '#0A0A0A',
                border: `1px solid ${selectedSkill === skill.id ? 'rgba(255,107,53,0.2)' : '#1A1A1A'}`,
              }}
              onClick={() => setSelectedSkill(selectedSkill === skill.id ? null : skill.id)}
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 flex items-center justify-center" style={{ borderRadius: '10px', background: 'rgba(255,107,53,0.08)', color: '#FF6B35' }}>
                    {iconMap[skill.icon] || <Zap className="w-4 h-4" />}
                  </div>
                  <div>
                    <h4 className="text-[13px] font-medium text-white">{skill.name}</h4>
                    <p className="text-[10px]" style={{ color: '#64748B' }}>{skill.developer} · {skill.category}</p>
                  </div>
                </div>
                {mcpConnected && (
                  <button
                    onClick={(e) => { e.stopPropagation(); handleExecuteSkill(skill.id); }}
                    disabled={loadingData}
                    className="px-2.5 py-1 text-[10px] flex items-center gap-1"
                    style={{ borderRadius: '6px', background: 'linear-gradient(135deg, #FF6B35, #C41E3A)', color: '#FFFFFF' }}
                  >
                    <Play className="w-2.5 h-2.5" />Run
                  </button>
                )}
              </div>
              <p className="text-[11px]" style={{ color: '#A0AEC0' }}>{skill.description}</p>

              {/* Expanded detail */}
              {selectedSkill === skill.id && toolResult && (
                <div className="mt-3 p-3" style={{ borderRadius: '8px', background: '#111111', border: '1px solid #222222' }}>
                  <p className="text-[10px] font-medium mb-1" style={{ color: '#64748B' }}>Result:</p>
                  <pre className="text-[10px] overflow-auto" style={{ color: '#A0AEC0', maxHeight: '120px' }}>{JSON.stringify(toolResult, null, 2)}</pre>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Campaigns Table */}
        {campaigns.length > 0 && (
          <>
            <h3 className="text-[16px] font-bold text-white mb-4 flex items-center gap-2">
              <FolderOpen className="w-5 h-5" style={{ color: '#FF6B35' }} />Campaigns ({campaigns.length})
            </h3>
            <div className="mb-8 overflow-hidden" style={{ borderRadius: '12px', background: '#0A0A0A', border: '1px solid #1A1A1A' }}>
              <table className="w-full">
                <thead>
                  <tr style={{ borderBottom: '1px solid #1A1A1A' }}>
                    <th className="text-left px-4 py-3 text-[10px] font-medium" style={{ color: '#64748B' }}>Campaign</th>
                    <th className="text-left px-4 py-3 text-[10px] font-medium" style={{ color: '#64748B' }}>Status</th>
                    <th className="text-left px-4 py-3 text-[10px] font-medium" style={{ color: '#64748B' }}>Budget</th>
                    <th className="text-left px-4 py-3 text-[10px] font-medium" style={{ color: '#64748B' }}>Objective</th>
                  </tr>
                </thead>
                <tbody>
                  {campaigns.map((c: any, i: number) => (
                    <tr key={i} style={{ borderBottom: '1px solid #111111' }}>
                      <td className="px-4 py-2.5 text-[11px] text-white">{c.campaign_name || 'Untitled'}</td>
                      <td className="px-4 py-2.5">
                        <span className="text-[10px] px-2 py-0.5" style={{ borderRadius: '4px', background: c.status === 'ACTIVE' ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)', color: c.status === 'ACTIVE' ? '#22c55e' : '#ef4444' }}>
                          {c.status || 'Unknown'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-[11px]" style={{ color: '#A0AEC0' }}>${c.budget || 0}</td>
                      <td className="px-4 py-2.5 text-[11px]" style={{ color: '#A0AEC0' }}>{c.objective_type || 'N/A'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Reports Table */}
        {reports.length > 0 && (
          <>
            <h3 className="text-[16px] font-bold text-white mb-4 flex items-center gap-2">
              <BarChart3 className="w-5 h-5" style={{ color: '#FF6B35' }} />Performance Reports ({reports.length})
            </h3>
            <div className="overflow-hidden" style={{ borderRadius: '12px', background: '#0A0A0A', border: '1px solid #1A1A1A' }}>
              <table className="w-full">
                <thead>
                  <tr style={{ borderBottom: '1px solid #1A1A1A' }}>
                    <th className="text-left px-4 py-3 text-[10px] font-medium" style={{ color: '#64748B' }}>Date</th>
                    <th className="text-left px-4 py-3 text-[10px] font-medium" style={{ color: '#64748B' }}>Spend</th>
                    <th className="text-left px-4 py-3 text-[10px] font-medium" style={{ color: '#64748B' }}>Impressions</th>
                    <th className="text-left px-4 py-3 text-[10px] font-medium" style={{ color: '#64748B' }}>Clicks</th>
                    <th className="text-left px-4 py-3 text-[10px] font-medium" style={{ color: '#64748B' }}>CTR</th>
                    <th className="text-left px-4 py-3 text-[10px] font-medium" style={{ color: '#64748B' }}>Conversions</th>
                  </tr>
                </thead>
                <tbody>
                  {reports.map((r: any, i: number) => (
                    <tr key={i} style={{ borderBottom: '1px solid #111111' }}>
                      <td className="px-4 py-2.5 text-[11px] text-white">{r.dimensions?.stat_time_day || 'N/A'}</td>
                      <td className="px-4 py-2.5 text-[11px]" style={{ color: '#A0AEC0' }}>${r.metrics?.spend || 0}</td>
                      <td className="px-4 py-2.5 text-[11px]" style={{ color: '#A0AEC0' }}>{(r.metrics?.impressions || 0).toLocaleString()}</td>
                      <td className="px-4 py-2.5 text-[11px]" style={{ color: '#A0AEC0' }}>{(r.metrics?.clicks || 0).toLocaleString()}</td>
                      <td className="px-4 py-2.5 text-[11px]" style={{ color: '#A0AEC0' }}>{r.metrics?.ctr ? (r.metrics.ctr * 100).toFixed(2) + '%' : 'N/A'}</td>
                      <td className="px-4 py-2.5 text-[11px]" style={{ color: '#A0AEC0' }}>{r.metrics?.conversions || 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Help Section */}
        <div className="mt-8 p-4" style={{ borderRadius: '12px', background: '#0A0A0A', border: '1px solid #1A1A1A' }}>
          <h4 className="text-[13px] font-medium text-white mb-3">Getting Started</h4>
          <div className="grid grid-cols-3 gap-4">
            {[
              { step: '1', title: 'Get Access Token', desc: 'TikTok Ads Manager → Tools → API Access', icon: <Shield className="w-4 h-4" /> },
              { step: '2', title: 'Connect MCP', desc: 'Enter token above and click Connect', icon: <Link2 className="w-4 h-4" /> },
              { step: '3', title: 'Run Skills', desc: 'Select a skill and execute on your data', icon: <Play className="w-4 h-4" /> },
            ].map((s) => (
              <div key={s.step} className="flex items-start gap-2">
                <div className="w-6 h-6 flex items-center justify-center shrink-0 text-[10px] font-bold" style={{ borderRadius: '6px', background: 'rgba(255,107,53,0.08)', color: '#FF6B35' }}>{s.step}</div>
                <div>
                  <p className="text-[11px] font-medium text-white flex items-center gap-1">{s.icon}{s.title}</p>
                  <p className="text-[10px]" style={{ color: '#64748B' }}>{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
