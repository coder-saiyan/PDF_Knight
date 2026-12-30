import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  FileText,
  Send,
  ShieldAlert,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { AIEditProposal, AIMessage } from '../../types/ai';
import { useAppStore } from '../../store/useAppStore';
import { extractAllPagesText } from '../../services/pdfRenderer';
import { processAIPrompt, speakTextSummary, type IndexedPage } from '../../services/aiEngine';
import { downloadText, stripExtension, uid } from '../../services/pdfUtils';
import { pdfToMarkdown } from '../../services/pdfConverter';

interface AiAssistantPanelProps {
  onClose?: () => void;
  fullPage?: boolean;
}

const SUGGESTIONS = [
  'Summarise this PDF',
  'Extract all financial figures and emails',
  'Find confidential information',
  'Highlight all financial amounts',
  'Generate a quiz from this PDF',
  'Show document outline',
];

export const AiAssistantPanel: React.FC<AiAssistantPanelProps> = ({ onClose, fullPage = false }) => {
  const activeTab = useAppStore((s) => s.getActiveTab());
  const aiSettings = useAppStore((s) => s.aiSettings);
  const addOverlay = useAppStore((s) => s.addOverlay);
  const addTextEdit = useAppStore((s) => s.addTextEdit);
  const setCurrentPage = useAppStore((s) => s.setCurrentPage);
  const setRoute = useAppStore((s) => s.setRoute);
  const setUploadModalOpen = useAppStore((s) => s.setUploadModalOpen);
  const pushToast = useAppStore((s) => s.pushToast);

  const [messages, setMessages] = useState<AIMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'I am **PDF Knight AI**. Ask me to summarise, extract dates/emails/amounts, scan for confidential data, generate quizzes, or propose batch text edits with preview before applying.',
      createdAt: Date.now(),
      engine: 'local-nlp',
    },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [indexed, setIndexed] = useState<IndexedPage[]>([]);
  const [speaking, setSpeaking] = useState(false);
  const stopSpeakRef = useRef<(() => void) | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!activeTab) {
      setIndexed([]);
      return;
    }
    let cancelled = false;
    extractAllPagesText(activeTab.bytes, activeTab.password)
      .then((pages) => {
        if (!cancelled) setIndexed(pages);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeTab?.id, activeTab?.lastSavedAt]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, busy]);

  const sendPrompt = async (text?: string) => {
    const prompt = (text ?? input).trim();
    if (!prompt || busy) return;
    if (!activeTab) {
      pushToast({ type: 'info', title: 'Open a PDF first', message: 'Upload or select a document so AI can read its real content.' });
      setUploadModalOpen(true);
      return;
    }

    const userMsg: AIMessage = { id: uid('u'), role: 'user', content: prompt, createdAt: Date.now() };
    setMessages((prev) => [...prev, userMsg]);
    if (!text) setInput('');
    setBusy(true);

    try {
      const pages = indexed.length ? indexed : await extractAllPagesText(activeTab.bytes, activeTab.password);
      const reply = await processAIPrompt(prompt, pages, aiSettings);
      setMessages((prev) => [...prev, reply]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: uid('err'),
          role: 'assistant',
          content: `Could not analyze document: ${err instanceof Error ? err.message : String(err)}`,
          createdAt: Date.now(),
          engine: 'local-nlp',
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const applyProposal = (msgId: string, proposal: AIEditProposal) => {
    if (!activeTab) return;
    if (proposal.type === 'replace' && proposal.targetText && proposal.replacementText !== undefined) {
      proposal.matches.forEach((m, idx) => {
        const replaced = m.text.replace(
          new RegExp(proposal.targetText!.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'),
          proposal.replacementText!
        );
        addTextEdit({
          id: `ai_rep_${proposal.id}_${idx}`,
          pageIndex: m.pageIndex,
          originalText: m.text,
          newText: replaced,
          x: m.x,
          y: m.y,
          baselineY: m.baselineY,
          width: m.width,
          height: m.height,
          fontSize: m.fontSize,
          fontFamily: m.fontFamily,
          isBold: m.isBold,
          isItalic: m.isItalic,
          color: m.color,
          originalFontName: m.originalFontName,
        });
      });
      pushToast({ type: 'success', title: `Queued ${proposal.matches.length} genuine text edit(s)`, message: 'Click Save in the toolbar to write them into the PDF.' });
    } else if (proposal.type === 'highlight') {
      proposal.matches.forEach((m) => {
        addOverlay({
          id: uid('hl'),
          type: 'highlight',
          pageIndex: m.pageIndex,
          x: m.x,
          y: m.y,
          width: m.width,
          height: m.height,
          rotation: 0,
          opacity: 0.38,
          layer: 5,
          color: '#FFEB3B',
          createdAt: Date.now(),
          author: 'PDF Knight AI',
        });
      });
      pushToast({ type: 'success', title: `Added ${proposal.matches.length} highlight(s)` });
    } else if (proposal.type === 'redact') {
      proposal.matches.forEach((m) => {
        addOverlay({
          id: uid('red'),
          type: 'redact',
          pageIndex: m.pageIndex,
          x: m.x,
          y: m.y,
          width: m.width,
          height: m.height,
          rotation: 0,
          opacity: 1,
          layer: 15,
          label: 'REDACTED',
          reason: m.text,
        });
      });
      pushToast({ type: 'warning', title: `Placed ${proposal.matches.length} redaction box(es)`, message: 'Open Right Inspector and click Apply Redactions Permanently.' });
    }

    setMessages((prev) =>
      prev.map((m) => (m.id === msgId && m.proposal ? { ...m, proposal: { ...m.proposal, applied: true } } : m))
    );
    if (fullPage) setRoute('editor');
  };

  const toggleSpeak = (content: string) => {
    if (speaking) {
      stopSpeakRef.current?.();
      setSpeaking(false);
      return;
    }
    const res = speakTextSummary(content);
    if (!res.supported) {
      pushToast({ type: 'warning', title: 'Speech synthesis unavailable in this browser' });
      return;
    }
    stopSpeakRef.current = res.stop;
    setSpeaking(true);
  };

  const renderMarkdownLite = (text: string) => {
    return text.split('\n').map((line, i) => {
      if (line.startsWith('### ')) {
        return <h4 key={i} className="font-bold text-[#101010] text-[12.5px] mt-2 mb-1">{line.slice(4)}</h4>;
      }
      if (line.startsWith('> ')) {
        return <blockquote key={i} className="border-l-2 border-[#E50925] pl-2.5 my-1 text-[#444444] italic">{line.slice(2)}</blockquote>;
      }
      if (line.startsWith('- ')) {
        return <li key={i} className="ml-4 list-disc my-0.5 leading-relaxed">{formatInline(line.slice(2))}</li>;
      }
      if (!line.trim()) return <div key={i} className="h-1.5" />;
      return <p key={i} className="my-0.5 leading-relaxed">{formatInline(line)}</p>;
    });
  };

  const formatInline = (s: string) => {
    const parts = s.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
    return parts.map((p, idx) => {
      if (p.startsWith('**') && p.endsWith('**')) return <strong key={idx} className="font-semibold text-[#101010]">{p.slice(2, -2)}</strong>;
      if (p.startsWith('`') && p.endsWith('`')) return <code key={idx} className="px-1 py-0.2 rounded bg-[#F0F0F0] font-mono text-[10.5px] text-[#E50925]">{p.slice(1, -1)}</code>;
      if (p.startsWith('*') && p.endsWith('*')) return <em key={idx}>{p.slice(1, -1)}</em>;
      return <React.Fragment key={idx}>{p}</React.Fragment>;
    });
  };

  return (
    <div
      className={`flex flex-col bg-white border border-[#E5E5E5] rounded-[14px] shadow-[0_12px_36px_rgba(16,16,16,0.09)] overflow-hidden ${
        fullPage ? 'max-w-4xl mx-auto h-[calc(100vh-140px)] min-h-[540px]' : 'w-[320px] shrink-0 h-full'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-[#101010] text-white shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-4 h-4 text-[#E50925] shrink-0" />
          <div className="min-w-0">
            <div className="text-[12.5px] font-bold leading-none">AI Document Intelligence</div>
            <div className="text-[10px] text-neutral-400 mt-0.5 truncate">
              {aiSettings.mode === 'api' && !aiSettings.localOnlyMode && aiSettings.apiKey
                ? `Live API · ${aiSettings.model}`
                : 'Local Offline Engine · Private'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {activeTab && (
            <button
              onClick={async () => {
                const md = await pdfToMarkdown(activeTab.bytes);
                downloadText(md, `${stripExtension(activeTab.name)}.md`, 'text/markdown;charset=utf-8');
              }}
              title="Export PDF to Markdown"
              className="p-1.5 rounded hover:bg-white/10 text-neutral-300 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
            </button>
          )}
          {onClose && (
            <button onClick={onClose} className="p-1.5 rounded hover:bg-white/10 text-neutral-300 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Document context badge */}
      <div className="px-3.5 py-2 border-b border-[#EEEEEE] bg-[#FAFAFA] flex items-center justify-between text-[11px] shrink-0">
        <span className="text-[#555555] truncate">
          {activeTab ? `Reading: ${activeTab.name} (${activeTab.pageCount}p)` : 'No PDF open yet'}
        </span>
        {!activeTab && (
          <button
            onClick={() => setUploadModalOpen(true)}
            className="text-[#E50925] font-semibold hover:underline cursor-pointer shrink-0 ml-2"
          >
            Open PDF
          </button>
        )}
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-3.5 space-y-3 text-[12px]">
        {messages.map((m) => (
          <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
            <div
              className={`max-w-[92%] rounded-[12px] px-3 py-2.5 ${
                m.role === 'user'
                  ? 'bg-[#101010] text-white'
                  : 'bg-[#F5F5F5] border border-[#E5E5E5] text-[#222222]'
              }`}
            >
              {m.role === 'assistant' ? renderMarkdownLite(m.content) : m.content}

              {/* Citations */}
              {m.citations && m.citations.length > 0 && (
                <div className="mt-2 pt-2 border-t border-[#E0E0E0] flex flex-wrap gap-1">
                  {Array.from(new Set(m.citations.map((c) => c.pageNumber))).map((pNum) => (
                    <button
                      key={pNum}
                      onClick={() => {
                        setCurrentPage(pNum);
                        document.querySelector(`[data-page-number="${pNum}"]`)?.scrollIntoView({ behavior: 'smooth' });
                        if (fullPage) setRoute('editor');
                      }}
                      className="px-2 py-0.5 rounded bg-white border border-[#DDDDDD] hover:border-[#E50925] text-[10px] font-mono text-[#E50925] cursor-pointer"
                    >
                      Page {pNum}
                    </button>
                  ))}
                </div>
              )}

              {/* Actionable Edit Proposal Preview */}
              {m.proposal && (
                <div className="mt-2.5 p-2.5 rounded-[9px] bg-white border border-[#E50925]/45 space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#101010]">
                    {m.proposal.type === 'redact' && <ShieldAlert className="w-3.5 h-3.5 text-[#E50925]" />}
                    {m.proposal.title}
                  </div>
                  <p className="text-[10.5px] text-[#666666] leading-snug">{m.proposal.description}</p>
                  <div className="max-h-20 overflow-y-auto space-y-0.5 text-[10px] font-mono bg-[#FAFAFA] p-1.5 rounded border border-[#EEEEEE]">
                    {m.proposal.matches.slice(0, 6).map((mt, idx) => (
                      <div key={idx} className="truncate text-[#333333]">
                        P.{mt.pageIndex + 1}: {mt.text}
                      </div>
                    ))}
                  </div>
                  <button
                    disabled={m.proposal.applied}
                    onClick={() => applyProposal(m.id, m.proposal!)}
                    className={`w-full py-1.5 rounded-[7px] text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                      m.proposal.applied
                        ? 'bg-[#EAEAEA] text-[#666666]'
                        : 'bg-[#E50925] text-white hover:bg-[#C90020]'
                    }`}
                  >
                    {m.proposal.applied ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Applied
                      </>
                    ) : (
                      'Preview Verified — Apply Changes'
                    )}
                  </button>
                </div>
              )}
            </div>
            {m.role === 'assistant' && m.id !== 'welcome' && (
              <button
                onClick={() => toggleSpeak(m.content)}
                className="mt-1 flex items-center gap-1 text-[10px] text-[#777777] hover:text-[#101010] cursor-pointer px-1"
              >
                {speaking ? <VolumeX className="w-3 h-3 text-[#E50925]" /> : <Volume2 className="w-3 h-3" />}
                {speaking ? 'Stop audio' : 'Read summary aloud'}
              </button>
            )}
          </div>
        ))}
        {busy && (
          <div className="flex items-center gap-2 text-[11.5px] text-[#777777] px-2">
            <span className="w-2 h-2 rounded-full bg-[#E50925] animate-pulse" />
            Analysing document pages...
          </div>
        )}
      </div>

      {/* Suggestion chips */}
      <div className="px-3 py-2 border-t border-[#F0F0F0] flex gap-1.5 overflow-x-auto shrink-0">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            onClick={() => sendPrompt(s)}
            className="shrink-0 px-2.5 py-1 rounded-full bg-[#FAFAFA] border border-[#E5E5E5] hover:border-[#E50925] text-[10.5px] text-[#444444] hover:text-[#101010] cursor-pointer whitespace-nowrap"
          >
            {s}
          </button>
        ))}
      </div>

      {/* Prompt input */}
      <div className="p-2.5 border-t border-[#E5E5E5] flex items-center gap-1.5 shrink-0 bg-white">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && sendPrompt()}
          placeholder='Ask or command (e.g. "Replace 2026 with 2027")'
          className="flex-1 min-w-0 px-3 py-2 rounded-[9px] border border-[#E5E5E5] focus:border-[#101010] text-[12px] outline-none bg-[#FAFAFA]"
        />
        <button
          onClick={() => sendPrompt()}
          disabled={!input.trim() || busy}
          className="pk-btn-primary p-2 disabled:opacity-40"
          aria-label="Send prompt"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
