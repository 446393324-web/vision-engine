/**
 * KnowledgePage - Enhanced RAG with PDF, Word (.docx), and Web page support.
 * Features: drag-drop upload, URL indexing, document preview, RAG Q&A with sources.
 */
import { useState, useRef, useCallback } from 'react';
import {
  FileText, Search, Database, Trash2, X, Plus, Download, Loader2,
  Globe, Link2, FileSpreadsheet, AlertTriangle, CheckCircle,
  ExternalLink, BookOpen, UploadCloud,
} from 'lucide-react';
import { useAppStore } from '@/store';
import type { KnowledgeDoc, ApiModelConfig } from '@/store';
import { indexDocument, ragQuery } from '@/services/veApi';
import '../App.css';

const typeConfig: Record<string, { color: string; icon: React.ElementType; label: string }> = {
  PDF: { color: '#FF6B35', icon: FileText, label: 'PDF' },
  DOCX: { color: '#3B82F6', icon: FileSpreadsheet, label: 'Word' },
  TXT: { color: '#A0AEC0', icon: FileText, label: 'Text' },
  MD: { color: '#22c55e', icon: BookOpen, label: 'Markdown' },
  CSV: { color: '#eab308', icon: FileSpreadsheet, label: 'CSV' },
  URL: { color: '#a855f7', icon: Globe, label: 'Web' },
};

function getLLMConfig(apiModels: ApiModelConfig[]) {
  if (apiModels.length === 0) return null;
  const m = apiModels[0];
  return { provider: m.providerId, apiKey: m.apiKey, baseUrl: m.baseUrl, model: m.modelName };
}

async function parseDocument(docId: string, type: string, content?: string, url?: string): Promise<any> {
  const resp = await fetch('http://127.0.0.1:3456/api/rag/parse', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ docId, type, content, url }),
  });
  if (!resp.ok) { const err = await resp.json(); throw new Error(err.error || `HTTP ${resp.status}`); }
  return resp.json();
}

export default function KnowledgePage() {
  const { knowledgeDocs, removeKnowledgeDoc, addKnowledgeDoc, apiModels, updateKnowledgeDoc } = useAppStore();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [queryResult, setQueryResult] = useState('');
  const [isQuerying, setIsQuerying] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedDoc, setSelectedDoc] = useState<KnowledgeDoc | null>(null);
  const [urlInput, setUrlInput] = useState('');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [parsingDocId, setParsingDocId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filtered = knowledgeDocs.filter((d: KnowledgeDoc) =>
    d.name.toLowerCase().includes(search.toLowerCase())
  );

  const handleQuery = async () => {
    if (!query.trim()) return;
    setIsQuerying(true);
    const llmCfg = getLLMConfig(apiModels);
    if (!llmCfg) {
      setQueryResult('Please configure an AI model in Settings → API Model Management first.');
      setIsQuerying(false);
      return;
    }
    try {
      const targetDocId = selectedDoc?.id || 'all-docs';
      const result = await ragQuery(targetDocId, query, llmCfg);
      if (result?.answer) {
        let resp = result.answer;
        if (result.sources?.length > 0) {
          resp += '\n\nSources:\n' + result.sources.map((s: any, i: number) =>
            `${i + 1}. ${s.docName || selectedDoc?.name || 'Knowledge Base'} (chunk #${s.chunkIndex !== undefined ? s.chunkIndex + 1 : '?'})`
          ).join('\n');
        }
        setQueryResult(resp);
      } else {
        setQueryResult('No relevant answer found. Try rephrasing your question.');
      }
    } catch (err: any) {
      setQueryResult(`Query failed: ${err.message}\n\nCheck:\n1. Backend is running (port 3456)\n2. API model key is correct`);
    }
    setIsQuerying(false);
  };

  const processFile = useCallback(async (file: File) => {
    const ext = (file.name.split('.').pop()?.toLowerCase() || 'txt');
    const typeMap: Record<string, string> = { pdf: 'PDF', docx: 'DOCX', doc: 'DOCX', txt: 'TXT', md: 'MD', csv: 'CSV' };
    const docType = typeMap[ext] || 'TXT';
    const size = file.size > 1024 * 1024
      ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
      : `${(file.size / 1024).toFixed(0)} KB`;
    const docId = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const newDoc: KnowledgeDoc = {
      id: docId, name: file.name, type: docType, size,
      chunks: 0, uploaded: new Date().toISOString().slice(0, 10), status: 'indexing',
    };
    addKnowledgeDoc(newDoc);
    setParsingDocId(docId);

    try {
      if (docType === 'PDF' || docType === 'DOCX') {
        // Binary files: read as base64 and send to parse endpoint
        const arrayBuffer = await file.arrayBuffer();
        const base64 = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)));
        const result = await parseDocument(docId, docType.toLowerCase(), base64);
        updateKnowledgeDoc(docId, { status: 'ready', chunks: result.chunks || 0 });
      } else {
        // Text files: read directly
        const text = await file.text();
        const result = await parseDocument(docId, 'text', text);
        updateKnowledgeDoc(docId, { status: 'ready', chunks: result.chunks || 0 });
      }
    } catch (err: any) {
      console.error('Parse failed:', err);
      updateKnowledgeDoc(docId, { status: 'error' });
    }
    setParsingDocId(null);
  }, [addKnowledgeDoc, updateKnowledgeDoc]);

  const handleFileSelect = async (files: FileList | null) => {
    if (!files) return;
    for (const file of Array.from(files)) await processFile(file);
  };

  const handleUrlSubmit = async () => {
    if (!urlInput.trim()) return;
    const docId = `doc-url-${Date.now()}`;
    const newDoc: KnowledgeDoc = {
      id: docId, name: new URL(urlInput).hostname, type: 'URL', size: '-',
      chunks: 0, uploaded: new Date().toISOString().slice(0, 10), status: 'indexing',
    };
    addKnowledgeDoc(newDoc);
    setParsingDocId(docId);
    setShowUrlInput(false);

    try {
      const result = await parseDocument(docId, 'url', undefined, urlInput);
      updateKnowledgeDoc(docId, { status: 'ready', chunks: result.chunks || 0, name: result.title || newDoc.name });
    } catch (err: any) {
      console.error('URL parse failed:', err);
      updateKnowledgeDoc(docId, { status: 'error' });
    }
    setParsingDocId(null);
    setUrlInput('');
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    handleFileSelect(e.dataTransfer.files);
  };

  const handleDelete = (id: string) => {
    if (window.confirm('Delete this document?')) removeKnowledgeDoc(id);
  };

  const cfg = selectedDoc ? typeConfig[selectedDoc.type] || typeConfig.TXT : null;
  const TypeIcon = cfg?.icon || FileText;

  return (
    <div className="flex h-full">
      {/* Left Panel */}
      <div className="w-72 shrink-0 flex flex-col" style={{ background: '#000000', borderRight: '1px solid #222222' }}>
        {/* Header */}
        <div className="px-5 py-4" style={{ borderBottom: '1px solid #222222' }}>
          <h2 className="text-[13px] font-semibold text-white">Knowledge Base</h2>
          <p className="text-[11px] mt-1" style={{ color: '#A0AEC0' }}>{knowledgeDocs.length} documents</p>
        </div>

        {/* Search */}
        <div className="px-5 py-3" style={{ borderBottom: '1px solid #222222' }}>
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: '#A0AEC0' }} />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search documents..."
              className="ve-input w-full pl-10 pr-3 py-2 text-[13px]" />
          </div>
        </div>

        {/* Upload Area */}
        <div className="px-5 py-3" style={{ borderBottom: '1px solid #222222' }}>
          <input type="file" ref={fileInputRef} className="hidden" multiple
            accept=".pdf,.txt,.md,.csv,.docx,.doc"
            onChange={(e) => handleFileSelect(e.target.files)} />

          {/* Drag-drop zone */}
          <div
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className="flex flex-col items-center justify-center py-4 cursor-pointer transition-all mb-3"
            style={{
              borderRadius: '12px',
              border: `1px dashed ${isDragging ? '#FF6B35' : 'rgba(255,255,255,0.1)'}`,
              background: isDragging ? 'rgba(255,107,53,0.05)' : '#0A0A0A',
            }}
          >
            <UploadCloud className="w-5 h-5 mb-1.5" style={{ color: isDragging ? '#FF6B35' : '#A0AEC0' }} />
            <p className="text-[11px]" style={{ color: isDragging ? '#FF6B35' : '#A0AEC0' }}>
              {isDragging ? 'Drop to upload' : 'Click or drag files'}
            </p>
            <p className="text-[9px] mt-0.5" style={{ color: '#64748B' }}>PDF, DOCX, TXT, MD, CSV</p>
          </div>

          {/* URL input */}
          {showUrlInput ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Globe className="w-3.5 h-3.5 shrink-0" style={{ color: '#64748B' }} />
                <input
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleUrlSubmit()}
                  placeholder="https://example.com/article"
                  className="ve-input flex-1 px-3 py-1.5 text-[11px]"
                  autoFocus
                />
              </div>
              <div className="flex gap-2">
                <button onClick={handleUrlSubmit}
                  className="flex-1 py-1.5 text-[11px] font-medium"
                  style={{ borderRadius: '6px', background: 'linear-gradient(135deg, #FF6B35, #C41E3A)', color: '#FFFFFF' }}>
                  Index URL
                </button>
                <button onClick={() => setShowUrlInput(false)}
                  className="px-3 py-1.5 text-[11px]"
                  style={{ borderRadius: '6px', background: '#111111', color: '#64748B', border: '1px solid #222222' }}>
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button onClick={() => setShowUrlInput(true)}
              className="w-full flex items-center justify-center gap-1.5 py-2 text-[11px] transition-all"
              style={{ borderRadius: '8px', background: '#111111', border: '1px solid #222222', color: '#A0AEC0' }}>
              <Link2 className="w-3.5 h-3.5" /> Index Web Page
            </button>
          )}
        </div>

        {/* Document List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          {filtered.map((doc: KnowledgeDoc) => {
            const tc = typeConfig[doc.type] || typeConfig.TXT;
            const TCIcon = tc.icon;
            const isParsing = parsingDocId === doc.id;
            return (
              <div key={doc.id}
                className="flex items-center gap-3 p-3 transition-all group cursor-pointer"
                style={{
                  borderRadius: '12px',
                  background: selectedDoc?.id === doc.id ? 'rgba(255,107,53,0.06)' : 'transparent',
                  border: `1px solid ${selectedDoc?.id === doc.id ? 'rgba(255,107,53,0.15)' : 'transparent'}`,
                }}
                onClick={() => setSelectedDoc(doc)}>
                <div className="w-9 h-9 flex items-center justify-center shrink-0" style={{ borderRadius: '10px', background: '#0A0A0A' }}>
                  {isParsing ? <Loader2 className="w-4 h-4 animate-spin" style={{ color: '#eab308' }} />
                    : <TCIcon className="w-4 h-4" style={{ color: tc.color }} />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`truncate ${selectedDoc?.id === doc.id ? 'text-[13px] font-medium' : 'text-[12px]'}`}
                    style={{ color: selectedDoc?.id === doc.id ? '#FF6B35' : '#FFFFFF' }}>{doc.name}</p>
                  <p className="text-[10px]" style={{ color: '#A0AEC0' }}>
                    {tc.label} · {doc.size} · {isParsing ? 'Indexing...' : `${doc.chunks} chunks`}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{
                    background: doc.status === 'ready' ? '#22c55e' : doc.status === 'indexing' ? '#eab308' : '#ef4444',
                    boxShadow: `0 0 4px ${doc.status === 'ready' ? '#22c55e' : doc.status === 'indexing' ? '#eab308' : '#ef4444'}`,
                  }} />
                  <button onClick={(e) => { e.stopPropagation(); handleDelete(doc.id); }}
                    className="p-1.5 opacity-0 group-hover:opacity-100 transition-all"
                    style={{ color: '#64748B', borderRadius: '6px' }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(239,68,68,0.1)'; e.currentTarget.style.color = '#ef4444'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#64748B'; }}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && (
            <div className="flex flex-col items-center justify-center py-8">
              <Database className="w-6 h-6 mb-2" style={{ color: '#222222' }} />
              <p className="text-[11px]" style={{ color: '#64748B' }}>No documents found</p>
            </div>
          )}
        </div>
      </div>

      {/* Right Panel */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <div className="shrink-0 px-6 py-4 flex items-center justify-between" style={{ borderBottom: '1px solid #222222' }}>
          <div className="flex items-center gap-2">
            {selectedDoc ? <TypeIcon className="w-4 h-4" style={{ color: cfg?.color || '#F97316' }} />
              : <Database className="w-4 h-4" style={{ color: '#F97316' }} />}
            <h2 className="text-[13px] font-semibold text-white">
              {selectedDoc ? selectedDoc.name : 'RAG AI Q&A'}
            </h2>
          </div>
          {selectedDoc && (
            <div className="flex items-center gap-2">
              <span className="text-[10px] px-2 py-0.5" style={{ borderRadius: '4px', background: 'rgba(255,107,53,0.08)', color: '#FF6B35' }}>
                {selectedDoc.type} · {selectedDoc.size}
              </span>
              {selectedDoc.type === 'URL' && (
                <a href={selectedDoc.name.startsWith('http') ? selectedDoc.name : `https://${selectedDoc.name}`}
                  target="_blank" rel="noopener noreferrer"
                  className="p-1 transition-all" style={{ color: '#64748B', borderRadius: '6px' }}
                  onMouseEnter={(e) => { e.currentTarget.style.color = '#FF6B35'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.color = '#64748B'; }}>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              <button onClick={() => setSelectedDoc(null)} className="p-1 transition-all"
                style={{ color: '#64748B', borderRadius: '6px' }}
                onMouseEnter={(e) => { e.currentTarget.style.color = '#FFFFFF'; e.currentTarget.style.background = '#222222'; }}
                onMouseLeave={(e) => { e.currentTarget.style.color = '#64748B'; e.currentTarget.style.background = 'transparent'; }}>
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-8">
          {selectedDoc ? (
            <div className="h-full flex flex-col">
              <div className="flex items-center gap-2 mb-4">
                <span className="text-[10px] px-2 py-0.5" style={{
                  borderRadius: '4px',
                  background: selectedDoc.status === 'ready' ? 'rgba(34,197,94,0.08)' : 'rgba(239,68,68,0.08)',
                  color: selectedDoc.status === 'ready' ? '#22c55e' : '#ef4444',
                }}>
                  {selectedDoc.status === 'ready' ? 'Indexed' : selectedDoc.status === 'indexing' ? 'Indexing' : 'Error'}
                </span>
                <span className="text-[10px]" style={{ color: '#64748B' }}>{selectedDoc.chunks} chunks</span>
              </div>
              <div className="flex-1 p-5 overflow-y-auto" style={{ borderRadius: '16px', background: '#0A0A0A', border: '1px solid #1A1A1A' }}>
                <div className="flex flex-col items-center justify-center h-full text-center">
                  <TypeIcon className="w-12 h-12 mb-3" style={{ color: cfg?.color || '#A0AEC0', opacity: 0.3 }} />
                  <p className="text-[13px] text-white mb-1">{selectedDoc.name}</p>
                  <p className="text-[11px]" style={{ color: '#64748B' }}>
                    {selectedDoc.type === 'URL' ? 'Web page indexed for RAG retrieval' : 'Document parsed and indexed for RAG retrieval'}
                  </p>
                  <p className="text-[10px] mt-2" style={{ color: '#374151' }}>
                    Upload time: {selectedDoc.uploaded} · {selectedDoc.size}
                  </p>
                </div>
              </div>
            </div>
          ) : queryResult ? (
            <div className="ve-card p-5" style={{ borderRadius: '20px' }}>
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px]" style={{ color: '#64748B' }}>Retrieval Result</span>
                <button onClick={() => setQueryResult('')} className="p-1" style={{ color: '#64748B' }}><X className="w-3.5 h-3.5" /></button>
              </div>
              <p className="text-[13px] text-white whitespace-pre-line leading-relaxed">{queryResult}</p>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full">
              <Database className="w-12 h-12 mb-4" style={{ color: '#A0AEC0', opacity: 0.2 }} />
              <p className="text-[13px]" style={{ color: '#A0AEC0' }}>Select a document or ask a question</p>
              <div className="flex gap-4 mt-4">
                {['PDF', 'DOCX', 'URL'].map((t) => {
                  const c = typeConfig[t];
                  const CIcon = c.icon;
                  return (
                    <div key={t} className="flex items-center gap-1.5 px-3 py-1.5" style={{ borderRadius: '8px', background: '#0A0A0A', border: '1px solid #1A1A1A' }}>
                      <CIcon className="w-3.5 h-3.5" style={{ color: c.color }} />
                      <span className="text-[11px]" style={{ color: '#64748B' }}>{c.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Query Input */}
        <div className="shrink-0 p-5" style={{ borderTop: '1px solid #222222', background: '#000000' }}>
          <div className="flex gap-3">
            <input type="text" value={query} onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !isQuerying && handleQuery()}
              placeholder="Ask anything about your documents..."
              disabled={isQuerying}
              className="ve-input flex-1 px-4 py-3 text-[13px]" style={{ opacity: isQuerying ? 0.5 : 1 }} />
            <button onClick={handleQuery} disabled={isQuerying}
              className="ve-btn-primary px-6 py-3 text-[13px] flex items-center gap-2">
              {isQuerying ? <><Loader2 className="w-4 h-4 animate-spin" />Searching...</> : 'Query'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
