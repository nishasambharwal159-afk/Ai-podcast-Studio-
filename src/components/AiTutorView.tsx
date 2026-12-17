import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  BookOpen,
  Bot,
  Brain,
  FileText,
  FileUp,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  Loader2,
  MessageSquarePlus,
  Mic2,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  PodcastLanguage,
  TutorMessage,
  TutorMode,
  TutorSession,
  UploadedPdfRecord,
} from '../types/podcast.ts';

interface AiTutorViewProps {
  sessions: TutorSession[];
  activeSessionId: string | null;
  initialMode?: TutorMode;
  workspaceTitle?: string;
  initialPrompt?: string;
  defaultLanguage: PodcastLanguage;
  uploadedPdfs: UploadedPdfRecord[];
  activeSourceText: string;
  activeSourceName: string;
  onSelectSession: (id: string | null) => void;
  onSaveSession: (session: TutorSession) => void;
  onDeleteSession: (id: string) => void;
  onConvertTextToPodcast: (text: string, title: string) => void;
  onConvertTextToFlashcards: (text: string, title: string) => void;
}

const TUTOR_MODES: {
  id: TutorMode;
  label: string;
  hint: string;
  icon: typeof Bot;
}[] = [
  { id: 'ask-anything', label: 'Ask Anything', hint: 'Clear answers & examples', icon: Sparkles },
  { id: 'teacher', label: 'Teacher Mode', hint: 'Patient intuitive lesson', icon: BookOpen },
  { id: 'difficult-topic', label: 'Tough Topics', hint: 'First-principles breakdown', icon: Brain },
  { id: 'step-by-step', label: 'Step-by-Step', hint: 'Formula & problem steps', icon: Layers },
  { id: 'image-solver', label: 'Image Solver', hint: 'Upload question photo', icon: ImageIcon },
  { id: 'pdf-qa', label: 'PDF Q&A', hint: 'Prioritize document context', icon: FileText },
];

const QUICK_PROMPTS = [
  'Explain Newton’s third law with an everyday rocket example.',
  'Walk me step by step through solving 2x² - 8x + 6 = 0.',
  'Why is photosynthesis called an endothermic chemical reaction?',
];

export function AiTutorView({
  sessions,
  activeSessionId,
  initialMode = 'ask-anything',
  workspaceTitle,
  initialPrompt = '',
  defaultLanguage,
  uploadedPdfs,
  activeSourceText,
  activeSourceName,
  onSelectSession,
  onSaveSession,
  onDeleteSession,
  onConvertTextToPodcast,
  onConvertTextToFlashcards,
}: AiTutorViewProps) {
  const activeSession = sessions.find((s) => s.id === activeSessionId) || null;

  const [mode, setMode] = useState<TutorMode>(activeSession?.mode || initialMode);
  const [language, setLanguage] = useState<PodcastLanguage>(
    activeSession?.language || defaultLanguage
  );
  const [simpleMode, setSimpleMode] = useState<boolean>(activeSession?.simpleMode ?? true);
  const [docTitle, setDocTitle] = useState<string>(
    activeSession?.documentTitle || (activeSourceText ? activeSourceName || 'Studio Notes' : '')
  );
  const [docText, setDocText] = useState<string>(
    activeSession?.documentText || (activeSourceText.trim().length >= 20 ? activeSourceText : '')
  );
  const [inputValue, setInputValue] = useState(initialPrompt);
  const [pendingImage, setPendingImage] = useState<{
    dataUrl: string;
    base64: string;
    mimeType: string;
    name: string;
  } | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const imgInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const scrollBottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (activeSession) {
      setMode(activeSession.mode);
      setLanguage(activeSession.language);
      setSimpleMode(activeSession.simpleMode);
      setDocTitle(activeSession.documentTitle || '');
      setDocText(activeSession.documentText || '');
    }
  }, [activeSession?.id]);

  useEffect(() => {
    scrollBottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeSession?.messages.length, isSending]);

  function handleStartNewChat() {
    onSelectSession(null);
    setErrorMsg(null);
    setPendingImage(null);
  }

  function handleImageSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select an image file (PNG, JPG, WebP) for visual question solving.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('Image exceeds 10 MB limit.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const commaIdx = dataUrl.indexOf(',');
      if (commaIdx === -1) return;
      setPendingImage({
        dataUrl,
        base64: dataUrl.slice(commaIdx + 1),
        mimeType: file.type,
        name: file.name,
      });
      setMode('image-solver');
      setErrorMsg(null);
    };
    reader.readAsDataURL(file);
  }

  async function handlePdfUploadForTutor(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    try {
      const { extractPdfTextInBrowser } = await import('../utils/browserPdfExtractor.ts');
      const extracted = await extractPdfTextInBrowser(file);
      if (extracted) {
        setDocTitle(extracted.fileName);
        setDocText(extracted.text);
        setMode('pdf-qa');
        return;
      }
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/extract-pdf', { method: 'POST', body: fd });
      const payload = (await res.json().catch(() => ({}))) as {
        fileName?: string;
        text?: string;
        error?: string;
      };
      if (!res.ok || !payload.text) {
        throw new Error(payload.error || 'Failed to read PDF.');
      }
      setDocTitle(payload.fileName || file.name);
      setDocText(payload.text);
      setMode('pdf-qa');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to attach PDF.');
    }
  }

  async function handleSendMessage(overridePrompt?: string) {
    const trimmed = (overridePrompt ?? inputValue).trim();
    if (!trimmed && !pendingImage) return;
    if (isSending) return;

    const effectivePrompt =
      trimmed || 'Please examine this uploaded question image and solve it step by step.';
    setErrorMsg(null);
    setIsSending(true);
    if (!overridePrompt) setInputValue('');

    const nowIso = new Date().toISOString();
    const userMsg: TutorMessage = {
      id: `tm-${Date.now()}-u`,
      role: 'user',
      text: effectivePrompt,
      mode,
      imageDataUrl: pendingImage?.dataUrl,
      attachmentName: pendingImage?.name,
      timestamp: nowIso,
    };

    const baseSession: TutorSession = activeSession
      ? {
          ...activeSession,
          mode,
          language,
          simpleMode,
          documentTitle: docTitle || undefined,
          documentText: docText || undefined,
          messages: [...activeSession.messages, userMsg],
          updatedAt: nowIso,
        }
      : {
          id: `tutor-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title: effectivePrompt.slice(0, 52) + (effectivePrompt.length > 52 ? '…' : ''),
          mode,
          language,
          simpleMode,
          documentTitle: docTitle || undefined,
          documentText: docText || undefined,
          messages: [userMsg],
          createdAt: nowIso,
          updatedAt: nowIso,
        };

    onSaveSession(baseSession);
    onSelectSession(baseSession.id);

    const imageSnapshot = pendingImage;
    setPendingImage(null);

    try {
      const response = await fetch('/api/tutor/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: effectivePrompt,
          mode,
          language,
          simpleMode,
          documentTitle: docTitle || undefined,
          documentText: docText || undefined,
          imageBase64: imageSnapshot?.base64,
          imageMimeType: imageSnapshot?.mimeType,
          history: baseSession.messages.slice(-8, -1).map((m) => ({
            role: m.role,
            text: m.text,
          })),
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        answer?: string;
        followUpSuggestions?: string[];
        citedContext?: string;
        error?: string;
      };
      if (!response.ok || !payload.answer) {
        throw new Error(payload.error || 'AI Tutor failed to respond.');
      }

      const assistantMsg: TutorMessage = {
        id: `tm-${Date.now()}-a`,
        role: 'assistant',
        text: payload.answer,
        mode,
        citedContext: payload.citedContext,
        followUps: payload.followUpSuggestions || [],
        timestamp: new Date().toISOString(),
      };

      onSaveSession({
        ...baseSession,
        messages: [...baseSession.messages, assistantMsg],
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach AI Tutor.');
    } finally {
      setIsSending(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {workspaceTitle || 'AI Study Tutor'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Ask doubts, ground answers in your PDFs, upload question images, or request step-by-step explanations.
          </p>
        </div>

        <button
          type="button"
          onClick={handleStartNewChat}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:opacity-95 shrink-0"
        >
          <MessageSquarePlus className="h-4 w-4" />
          <span>New Conversation</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Sidebar: Saved Conversations & Document Grounding */}
        <aside className="lg:col-span-4 space-y-4">
          {/* Document Context Panel */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1221] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Document Grounding
              </h2>
              {docText && (
                <button
                  type="button"
                  onClick={() => {
                    setDocTitle('');
                    setDocText('');
                  }}
                  className="text-xs text-slate-500 hover:text-red-500"
                >
                  Clear
                </button>
              )}
            </div>

            <input
              ref={pdfInputRef}
              type="file"
              accept=".pdf,application/pdf"
              onChange={(e) => void handlePdfUploadForTutor(e)}
              className="hidden"
            />

            {docText ? (
              <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-2.5 text-xs space-y-1">
                <p className="font-semibold text-cyan-800 dark:text-cyan-200 truncate">
                  Active Context: {docTitle || 'Study Document'}
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  Answers prioritize this document ({docText.length.toLocaleString()} chars).
                </p>
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Optional: Attach a PDF so the tutor answers directly from your chapter or worksheet.
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => pdfInputRef.current?.click()}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#131A2E] px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-cyan-400/50"
              >
                <FileUp className="h-3.5 w-3.5 text-cyan-500" />
                <span>Attach PDF</span>
              </button>

              {uploadedPdfs.length > 0 && (
                <select
                  aria-label="Pick saved PDF for tutor"
                  value=""
                  onChange={(e) => {
                    const found = uploadedPdfs.find((p) => p.id === e.target.value);
                    if (found) {
                      setDocTitle(found.fileName);
                      setDocText(found.text);
                      setMode('pdf-qa');
                    }
                  }}
                  className="h-9 max-w-[190px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#131A2E] px-2.5 text-xs text-slate-700 dark:text-slate-200"
                >
                  <option value="">Use Saved PDF...</option>
                  {uploadedPdfs.map((pdf) => (
                    <option key={pdf.id} value={pdf.id}>
                      {pdf.fileName}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* Saved Conversations */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1221] p-4 space-y-3">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Saved Conversations ({sessions.length})
            </h2>

            {sessions.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                Your AI Tutor chats save automatically here so you can review solutions anytime.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1">
                {sessions.map((s) => {
                  const active = s.id === activeSession?.id;
                  return (
                    <div
                      key={s.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition-colors ${
                        active
                          ? 'border-indigo-500/60 bg-indigo-500/10'
                          : 'border-slate-200/80 dark:border-slate-800 hover:border-cyan-400/40'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectSession(s.id)}
                        className="flex-1 min-w-0 text-left"
                      >
                        <p className="font-semibold text-slate-900 dark:text-white truncate">
                          {s.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 capitalize truncate">
                          {s.mode.replace('-', ' ')} · {s.messages.length} msgs
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSession(s.id)}
                        aria-label={`Delete conversation ${s.title}`}
                        className="p-1 text-slate-400 hover:text-red-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>

        {/* Right: Active Chat Stage */}
        <section
          aria-label="AI Study Tutor chat"
          className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1221] flex flex-col min-h-[600px] max-h-[780px] overflow-hidden"
        >
          {/* Mode + Language + Simple Toggle Toolbar */}
          <div className="border-b border-slate-200 dark:border-slate-800/80 p-3.5 space-y-3 bg-slate-50/70 dark:bg-[#090D1A]">
            <div className="flex flex-wrap gap-1.5">
              {TUTOR_MODES.map((m) => {
                const Icon = m.icon;
                const active = mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMode(m.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-all ${
                      active
                        ? 'bg-gradient-to-r from-violet-600 to-blue-600 text-white shadow-sm'
                        : 'border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11172A] text-slate-600 dark:text-slate-300 hover:border-cyan-400/50'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {(['english', 'hindi', 'hinglish'] as PodcastLanguage[]).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold capitalize ${
                      language === lang
                        ? 'bg-indigo-600/15 text-indigo-700 dark:bg-cyan-500/20 dark:text-cyan-200 ring-1 ring-indigo-500/30'
                        : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={simpleMode}
                onClick={() => setSimpleMode((v) => !v)}
                className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1 text-xs font-semibold transition-colors ${
                  simpleMode
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <span>Simple Language Mode: {simpleMode ? 'On' : 'Off'}</span>
              </button>
            </div>
          </div>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {(!activeSession || activeSession.messages.length === 0) && (
              <div className="py-8 max-w-xl mx-auto text-center space-y-5">
                <img
                  src="/src/assets/images/tutor_ai_companion_1797465284935.jpg"
                  alt="AI Study Tutor"
                  referrerPolicy="no-referrer"
                  className="h-24 w-24 rounded-2xl object-cover mx-auto border border-cyan-500/30 shadow-lg"
                />
                <div className="space-y-1.5">
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    What would you like to understand today?
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    Ask in English, Hindi, or Hinglish. Upload a photo of a handwritten question or attach any PDF.
                  </p>
                </div>

                <div className="space-y-2 text-left">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 text-center">
                    Try a Prompt
                  </p>
                  <div className="grid grid-cols-1 gap-2">
                    {QUICK_PROMPTS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => void handleSendMessage(q)}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#11172A] px-3.5 py-2.5 text-left text-xs text-slate-700 dark:text-slate-200 hover:border-cyan-400/50 transition-colors flex items-center gap-2"
                      >
                        <HelpCircle className="h-4 w-4 text-cyan-500 shrink-0" />
                        <span>{q}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeSession?.messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] sm:max-w-[82%] rounded-2xl px-4 py-3 space-y-2.5 ${
                    msg.role === 'user'
                      ? 'bg-gradient-to-r from-violet-600 to-blue-600 text-white'
                      : 'border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#11172A] text-slate-800 dark:text-slate-100'
                  }`}
                >
                  {msg.imageDataUrl && (
                    <img
                      src={msg.imageDataUrl}
                      alt={msg.attachmentName || 'Uploaded question'}
                      className="max-h-48 rounded-xl border border-white/20 object-contain"
                    />
                  )}

                  <div className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap">
                    {msg.text}
                  </div>

                  {msg.citedContext && (
                    <p className="text-[11px] font-medium text-cyan-600 dark:text-cyan-300">
                      Source context: {msg.citedContext}
                    </p>
                  )}

                  {msg.role === 'assistant' && (
                    <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onConvertTextToPodcast(
                            msg.text,
                            activeSession.title || 'AI Tutor Explanation'
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1221] px-2 py-1 text-[11px] font-semibold text-indigo-600 dark:text-cyan-300 hover:border-cyan-400/50"
                      >
                        <Mic2 className="h-3 w-3" />
                        <span>Turn into Podcast</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onConvertTextToFlashcards(
                            msg.text,
                            activeSession.title || 'AI Tutor Flashcards'
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1221] px-2 py-1 text-[11px] font-semibold text-violet-600 dark:text-violet-300 hover:border-violet-400/50"
                      >
                        <Brain className="h-3 w-3" />
                        <span>Make Flashcards</span>
                      </button>
                    </div>
                  )}

                  {msg.role === 'assistant' && msg.followUps && msg.followUps.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {msg.followUps.map((f, idx) => (
                        <button
                          key={idx}
                          type="button"
                          disabled={isSending}
                          onClick={() => void handleSendMessage(f)}
                          className="rounded-lg border border-indigo-300/60 dark:border-cyan-500/30 bg-indigo-50/70 dark:bg-cyan-500/10 px-2.5 py-1 text-[11px] font-medium text-indigo-700 dark:text-cyan-200 hover:bg-indigo-100 dark:hover:bg-cyan-500/20 text-left"
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {isSending && (
              <div className="flex justify-start">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#11172A] px-4 py-3 inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <Loader2 className="h-4 w-4 animate-spin text-cyan-500" />
                  <span>AI Study Tutor is thinking...</span>
                </div>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-red-300 dark:border-red-900/70 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-200 flex items-center justify-between gap-2"
              >
                <span>{errorMsg}</span>
                <button type="button" onClick={() => setErrorMsg(null)}>
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <div ref={scrollBottomRef} />
          </div>

          {/* Input Composer */}
          <div className="border-t border-slate-200 dark:border-slate-800/80 p-3.5 bg-slate-50/70 dark:bg-[#090D1A] space-y-2.5">
            {pendingImage && (
              <div className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1.5 text-xs">
                <img
                  src={pendingImage.dataUrl}
                  alt={pendingImage.name}
                  className="h-8 w-8 rounded object-cover"
                />
                <span className="truncate max-w-[180px] text-slate-800 dark:text-slate-200">
                  {pendingImage.name}
                </span>
                <button
                  type="button"
                  onClick={() => setPendingImage(null)}
                  aria-label="Remove attached image"
                  className="text-slate-500 hover:text-red-500"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSendMessage();
              }}
              className="flex items-end gap-2"
            >
              <input
                ref={imgInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageSelect}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => imgInputRef.current?.click()}
                aria-label="Upload question image"
                title="Upload Question Image"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11172A] text-slate-600 dark:text-slate-300 hover:border-cyan-400/50"
              >
                <ImageIcon className="h-4 w-4 text-cyan-500" />
              </button>

              <textarea
                rows={2}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSendMessage();
                  }
                }}
                placeholder="Ask any question, paste a math problem, or ask about your PDF..."
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11172A] px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none resize-none"
              />

              <button
                type="submit"
                disabled={isSending || (!inputValue.trim() && !pendingImage)}
                aria-label="Send question"
                className="inline-flex h-11 px-4 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 text-xs sm:text-sm font-semibold text-white hover:opacity-95 disabled:opacity-45"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Ask</span>
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}
