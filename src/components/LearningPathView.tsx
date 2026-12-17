import { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  Loader2,
  Mic2,
  Plus,
  Route,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  LearningPathRecord,
  PodcastLanguage,
} from '../types/podcast.ts';

interface LearningPathViewProps {
  paths: LearningPathRecord[];
  activePathId: string | null;
  defaultLanguage: PodcastLanguage;
  activeSourceText: string;
  onSelectPath: (id: string | null) => void;
  onSavePath: (pathRecord: LearningPathRecord) => void;
  onDeletePath: (id: string) => void;
  onGeneratePodcastForStage: (text: string, title: string) => void;
  onAskTutorForStage: (text: string, title: string) => void;
}

const LEVELS: { value: LearningPathRecord['level']; label: string }[] = [
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'exam-prep', label: 'Exam Mastery' },
];

export function LearningPathView({
  paths,
  activePathId,
  defaultLanguage,
  activeSourceText,
  onSelectPath,
  onSavePath,
  onDeletePath,
  onGeneratePodcastForStage,
  onAskTutorForStage,
}: LearningPathViewProps) {
  const activePath = paths.find((p) => p.id === activePathId) || paths[0] || null;

  const [subject, setSubject] = useState('Physics');
  const [topic, setTopic] = useState('');
  const [level, setLevel] = useState<LearningPathRecord['level']>('beginner');
  const [language, setLanguage] = useState<PodcastLanguage>(defaultLanguage);
  const [includeSource, setIncludeSource] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedStepIdx, setSelectedStepIdx] = useState(0);
  const [quizAnswer, setQuizAnswer] = useState<string | null>(null);

  const steps = activePath?.steps || [];
  const currentStep = steps[Math.min(selectedStepIdx, Math.max(0, steps.length - 1))] || null;

  async function handleCreatePath() {
    if (topic.trim().length < 2) {
      setErrorMsg('Please enter a topic name (e.g., "Photosynthesis" or "Quadratic Equations").');
      return;
    }
    setErrorMsg(null);
    setIsGenerating(true);

    try {
      const res = await fetch('/api/learning-path/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: subject.trim() || 'General Knowledge',
          topic: topic.trim(),
          level,
          language,
          sourceText: includeSource && activeSourceText.trim().length > 40 ? activeSourceText : undefined,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as Omit<
        LearningPathRecord,
        'id' | 'completedStepIds' | 'createdAt' | 'updatedAt'
      > & { error?: string };

      if (!res.ok || !Array.isArray(payload.steps)) {
        throw new Error(payload.error || 'Failed to generate learning path.');
      }

      const now = new Date().toISOString();
      const record: LearningPathRecord = {
        ...payload,
        id: `path-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        completedStepIds: [],
        createdAt: now,
        updatedAt: now,
      };
      onSavePath(record);
      onSelectPath(record.id);
      setSelectedStepIdx(0);
      setQuizAnswer(null);
      setTopic('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to build learning path.');
    } finally {
      setIsGenerating(false);
    }
  }

  function handleToggleStepComplete(stepId: string) {
    if (!activePath) return;
    const exists = activePath.completedStepIds.includes(stepId);
    const nextCompleted = exists
      ? activePath.completedStepIds.filter((id) => id !== stepId)
      : [...activePath.completedStepIds, stepId];
    onSavePath({
      ...activePath,
      completedStepIds: nextCompleted,
      updatedAt: new Date().toISOString(),
    });
  }

  const completedPct = activePath
    ? Math.round(
        (activePath.completedStepIds.length / Math.max(activePath.steps.length, 1)) * 100
      )
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          AI Learning Paths
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
          Generate structured 7-stage mastery roadmaps—from Introduction and Basic Concepts to Practice Questions, Revision, and Final Quiz.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Generator + Saved Paths */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] p-4 sm:p-5 space-y-3.5">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Plus className="h-4 w-4 text-cyan-500" />
              <span>Create Learning Path</span>
            </h2>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Subject
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Science, History, Mathematics"
                className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] px-3 text-xs sm:text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Topic
              </label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. Electromagnetic Induction"
                className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] px-3 text-xs sm:text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Target Level
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {LEVELS.map((lvl) => (
                  <button
                    key={lvl.value}
                    type="button"
                    onClick={() => setLevel(lvl.value)}
                    className={`rounded-xl py-2 text-xs font-semibold border ${
                      level === lvl.value
                        ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-cyan-200'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {lvl.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Language
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['english', 'hindi', 'hinglish'] as PodcastLanguage[]).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={`rounded-xl py-2 text-xs font-semibold capitalize border ${
                      language === lang
                        ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-200'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>

            {activeSourceText.trim().length > 40 && (
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeSource}
                  onChange={(e) => setIncludeSource(e.target.checked)}
                  className="rounded accent-indigo-500"
                />
                <span>Include active Studio PDF/notes context</span>
              </label>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-red-300 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-200 flex items-center gap-2"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="button"
              disabled={isGenerating}
              onClick={() => void handleCreatePath()}
              className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-violet-600 via-blue-600 to-cyan-500 px-4 py-2.5 text-xs sm:text-sm font-bold text-white inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-50"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Building 7-Stage Path...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Generate Learning Path</span>
                </>
              )}
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] p-4 space-y-3">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Saved Learning Paths ({paths.length})
            </h2>
            {paths.length === 0 ? (
              <p className="text-xs text-slate-500">
                Create your first topic roadmap above to track step-by-step mastery.
              </p>
            ) : (
              <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                {paths.map((lp) => {
                  const active = lp.id === activePath?.id;
                  const pct = Math.round(
                    (lp.completedStepIds.length / Math.max(lp.steps.length, 1)) * 100
                  );
                  return (
                    <div
                      key={lp.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 text-xs ${
                        active
                          ? 'border-indigo-500/60 bg-indigo-500/10'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectPath(lp.id);
                          setSelectedStepIdx(0);
                          setQuizAnswer(null);
                        }}
                        className="flex-1 min-w-0 text-left"
                      >
                        <p className="font-bold text-slate-900 dark:text-white truncate">
                          {lp.title}
                        </p>
                        <p className="text-[11px] text-slate-500 font-mono">
                          {lp.subject} · {pct}% complete
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePath(lp.id)}
                        aria-label={`Delete ${lp.title}`}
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

        {/* Right: Active 7-Stage Roadmap */}
        <section className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] p-5 space-y-5">
          {!activePath || !currentStep ? (
            <div className="py-10 text-center space-y-4">
              <img
                src="/src/assets/images/learning_path_roadmap_1797465285198.jpg"
                alt="Structured Learning Path Roadmap"
                referrerPolicy="no-referrer"
                className="h-44 w-full max-w-md mx-auto rounded-2xl object-cover border border-slate-200 dark:border-slate-800"
              />
              <div className="space-y-1 max-w-md mx-auto">
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Guided Mastery in 7 Structured Stages
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Enter any subject and topic on the left—AI generates Introduction, Core Concepts, Detailed Explanation, Key Definitions, Practice Questions, Revision, and a Final Quiz.
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-cyan-600 dark:text-cyan-300 capitalize">
                      {activePath.subject} · {activePath.level} · {activePath.language}
                    </p>
                    <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                      {activePath.title}
                    </h2>
                  </div>
                  <span className="font-mono text-xs font-bold text-emerald-500">
                    {activePath.completedStepIds.length} / {activePath.steps.length} Completed ({completedPct}%)
                  </span>
                </div>

                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-600 via-blue-500 to-emerald-400 transition-[width] duration-300"
                    style={{ width: `${Math.max(4, completedPct)}%` }}
                  />
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">{activePath.overview}</p>
              </div>

              {/* 7-Stage Stepper */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {steps.map((step, idx) => {
                  const isActive = idx === selectedStepIdx;
                  const isDone = activePath.completedStepIds.includes(step.id);
                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => {
                        setSelectedStepIdx(idx);
                        setQuizAnswer(null);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                        isActive
                          ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-cyan-200'
                          : isDone
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <span className="font-mono text-[11px]">{idx + 1}.</span>
                      )}
                      <span>{step.stageType}</span>
                    </button>
                  );
                })}
              </div>

              {/* Active Stage Lesson Card */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#090D1A] p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-semibold text-indigo-600 dark:text-cyan-300">
                      Stage {currentStep.order}: {currentStep.stageType}
                    </span>
                    <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      {currentStep.title}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleStepComplete(currentStep.id)}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors ${
                      activePath.completedStepIds.includes(currentStep.id)
                        ? 'bg-emerald-600 text-white'
                        : 'border border-emerald-500/50 text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/10'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>
                      {activePath.completedStepIds.includes(currentStep.id)
                        ? 'Completed'
                        : 'Mark Stage Complete'}
                    </span>
                  </button>
                </div>

                <p className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200">
                  {currentStep.summary}
                </p>

                <div className="text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                  {currentStep.explanation}
                </div>

                {currentStep.keyTerms.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    {currentStep.keyTerms.map((kt, i) => (
                      <div
                        key={i}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11172A] p-3"
                      >
                        <p className="text-xs font-bold text-indigo-600 dark:text-cyan-300">
                          {kt.term}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                          {kt.definition}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {currentStep.practicePrompt && (
                  <div className="rounded-xl border border-violet-500/30 bg-violet-500/10 p-3.5 text-xs text-slate-800 dark:text-slate-100">
                    <strong className="font-semibold text-violet-600 dark:text-violet-300">
                      Active Practice Prompt:
                    </strong>{' '}
                    {currentStep.practicePrompt}
                  </div>
                )}

                {/* Stage Quick Check MCQ */}
                {currentStep.checkQuestion && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11172A] p-4 space-y-2.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-300">
                      Stage Mastery Check
                    </p>
                    <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                      {currentStep.checkQuestion.question}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {currentStep.checkQuestion.options.map((opt) => {
                        const selected = quizAnswer === opt;
                        const isRight = quizAnswer && opt === currentStep.checkQuestion.correctAnswer;
                        const isWrong = selected && opt !== currentStep.checkQuestion.correctAnswer;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setQuizAnswer(opt)}
                            className={`rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                              isRight
                                ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-200 font-semibold'
                                : isWrong
                                  ? 'border-red-500 bg-red-500/15 text-red-700 dark:text-red-200'
                                  : 'border-slate-200 dark:border-slate-800 hover:border-cyan-400/50'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {quizAnswer && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 pt-1">
                        {currentStep.checkQuestion.explanation}
                      </p>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() =>
                      onGeneratePodcastForStage(
                        `${currentStep.title}\n\n${currentStep.summary}\n\n${currentStep.explanation}`,
                        `${activePath.topic} — ${currentStep.title}`
                      )
                    }
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-500"
                  >
                    <Mic2 className="h-3.5 w-3.5" />
                    <span>Turn Stage into Podcast</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onAskTutorForStage(
                        `${currentStep.title}\n\n${currentStep.explanation}`,
                        `${activePath.topic}: ${currentStep.title}`
                      )
                    }
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11172A] px-3 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    <Bot className="h-3.5 w-3.5 text-cyan-500" />
                    <span>Discuss with AI Tutor</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
