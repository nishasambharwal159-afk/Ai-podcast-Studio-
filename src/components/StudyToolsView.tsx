import { useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  BookOpen,
  Brain,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Download,
  FileText,
  FileUp,
  HelpCircle,
  Lightbulb,
  Loader2,
  Network,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Zap,
} from 'lucide-react';
import type {
  ExtractedDocument,
  FlashcardsData,
  ImportantQuestionsData,
  MindMapData,
  PodcastLanguage,
  QuizData,
  RevisionData,
  SmartNotesData,
  StudyArtifact,
  StudyFormat,
  SummaryData,
  UploadedPdfRecord,
} from '../types/podcast.ts';
import { SAMPLE_CHAPTER_TEXT, SAMPLE_CHAPTER_TITLE } from '../utils/sampleContent.ts';
import { sanitizeFileName } from '../utils/podcastUtils.ts';

interface StudyToolsViewProps {
  initialFormat?: StudyFormat;
  sourceText: string;
  sourceName: string;
  uploadedPdfs: UploadedPdfRecord[];
  defaultLanguage: PodcastLanguage;
  artifacts: StudyArtifact[];
  onSourceTextChange: (text: string, name?: string) => void;
  onPdfExtracted: (doc: ExtractedDocument) => void;
  onSaveArtifact: (artifact: StudyArtifact) => void;
  onOpenTutorWithText: (text: string, title: string) => void;
}

const FORMAT_TABS: {
  id: StudyFormat;
  label: string;
  subtitle: string;
  icon: typeof FileText;
}[] = [
  { id: 'notes', label: 'Smart Notes', subtitle: 'Structured sheets & glossary', icon: FileText },
  { id: 'summary', label: 'AI Summary', subtitle: 'Short, medium & detailed', icon: ClipboardList },
  { id: 'mindmap', label: 'AI Mind Map', subtitle: 'Interactive concept graph', icon: Network },
  { id: 'flashcards', label: 'Flashcards', subtitle: 'Active recall & mastery', icon: Brain },
  { id: 'quiz', label: 'AI Quiz', subtitle: 'MCQs, T/F & scoring', icon: CheckCircle2 },
  { id: 'revision', label: 'Revision Mode', subtitle: '1-min recap & pitfalls', icon: Zap },
  { id: 'important-questions', label: 'Exam Questions', subtitle: '2 / 5 / 10 mark models', icon: HelpCircle },
];

export function exportStudyArtifactAsText(artifact: StudyArtifact): void {
  const payload = JSON.stringify(artifact.data, null, 2);
  const blob = new Blob([`${artifact.title}\nFormat: ${artifact.format}\nSource: ${artifact.sourceName}\n\n${payload}`], {
    type: 'text/plain;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${sanitizeFileName(artifact.title)}.txt`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function StudyArtifactViewer({
  artifact,
  onUpdateArtifact,
}: {
  artifact: StudyArtifact;
  onUpdateArtifact?: (next: StudyArtifact) => void;
}) {
  const [summaryTier, setSummaryTier] = useState<'short' | 'medium' | 'detailed'>('medium');
  const [selectedBranchIdx, setSelectedBranchIdx] = useState(0);
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [checkedRevision, setCheckedRevision] = useState<Record<number, boolean>>({});
  const [revealedQuestions, setRevealedQuestions] = useState<Record<string, boolean>>({});

  if (artifact.format === 'notes') {
    const data = artifact.data as SmartNotesData;
    return (
      <div className="space-y-5">
        <div className="rounded-xl bg-slate-50 dark:bg-[#090D1A] border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-cyan-300 mb-1">
            Chapter Overview
          </p>
          <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
            {data.overview}
          </p>
        </div>

        <div className="space-y-3">
          {data.sections.map((sec, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2"
            >
              <h4 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                {idx + 1}. {sec.heading}
              </h4>
              <ul className="space-y-1.5 list-disc pl-5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                {sec.bullets.map((b, bIdx) => (
                  <li key={bIdx}>{b}</li>
                ))}
              </ul>
              {sec.callout && (
                <div className="mt-2 rounded-lg bg-indigo-500/10 border border-indigo-500/25 px-3 py-2 text-xs text-indigo-700 dark:text-cyan-200">
                  <strong className="font-semibold">Key Takeaway:</strong> {sec.callout}
                </div>
              )}
            </div>
          ))}
        </div>

        {data.keyTerms.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Key Definitions
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {data.keyTerms.map((kt, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#090D1A] p-3"
                >
                  <p className="text-xs font-bold text-indigo-600 dark:text-cyan-300">{kt.term}</p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{kt.definition}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (artifact.format === 'summary') {
    const data = artifact.data as SummaryData;
    const bodyText =
      summaryTier === 'short'
        ? data.shortSummary
        : summaryTier === 'detailed'
          ? data.detailedSummary
          : data.mediumSummary;

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {(['short', 'medium', 'detailed'] as const).map((tier) => (
            <button
              key={tier}
              type="button"
              onClick={() => setSummaryTier(tier)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold capitalize ${
                summaryTier === tier
                  ? 'bg-gradient-to-r from-violet-600 to-cyan-500 text-white'
                  : 'border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {tier} Summary
            </button>
          ))}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#090D1A] p-4 text-xs sm:text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
          {bodyText}
        </div>

        <div className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Core Takeaways
          </h4>
          <ul className="space-y-1.5">
            {data.keyTakeaways.map((item, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 rounded-xl border border-slate-200/80 dark:border-slate-800 px-3 py-2 text-xs sm:text-sm text-slate-700 dark:text-slate-200"
              >
                <Check className="h-4 w-4 text-cyan-500 shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  }

  if (artifact.format === 'mindmap') {
    const data = artifact.data as MindMapData;
    const branches = data.branches || [];
    const selectedBranch = branches[selectedBranchIdx] || branches[0];

    return (
      <div className="space-y-4">
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">{data.overview}</p>

        {/* Interactive Concept Graph SVG + Clickable Branches */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#090D1A] p-4">
            <svg viewBox="0 0 640 380" className="w-full h-auto">
              {/* Connecting lines from center to branches */}
              {branches.map((branch, idx) => {
                const angle = (idx / Math.max(branches.length, 1)) * Math.PI * 2 - Math.PI / 2;
                const bx = 320 + Math.cos(angle) * 190;
                const by = 190 + Math.sin(angle) * 125;
                const isSelected = idx === selectedBranchIdx;
                return (
                  <g key={branch.id}>
                    <line
                      x1={320}
                      y1={190}
                      x2={bx}
                      y2={by}
                      stroke={branch.color || '#38bdf8'}
                      strokeOpacity={isSelected ? 0.95 : 0.45}
                      strokeWidth={isSelected ? 3.5 : 2}
                    />
                    <g
                      onClick={() => setSelectedBranchIdx(idx)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={bx - 76}
                        y={by - 22}
                        width={152}
                        height={44}
                        rx={12}
                        fill={isSelected ? branch.color : '#131B31'}
                        stroke={branch.color}
                        strokeWidth={2}
                      />
                      <text
                        x={bx}
                        y={by + 4}
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="11"
                        fontWeight="700"
                      >
                        {branch.title.slice(0, 20)}
                        {branch.title.length > 20 ? '…' : ''}
                      </text>
                    </g>
                  </g>
                );
              })}

              {/* Central Node */}
              <rect
                x={225}
                y={162}
                width={190}
                height={56}
                rx={16}
                fill="#4F46E5"
                stroke="#67E8F9"
                strokeWidth={2.5}
              />
              <text
                x={320}
                y={194}
                textAnchor="middle"
                fill="#ffffff"
                fontSize="13"
                fontWeight="800"
              >
                {data.centralTopic.slice(0, 24)}
                {data.centralTopic.length > 24 ? '…' : ''}
              </text>
            </svg>
          </div>

          <div className="lg:col-span-5 space-y-2.5">
            {selectedBranch && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <span
                    className="h-3 w-3 rounded-full shrink-0"
                    style={{ backgroundColor: selectedBranch.color }}
                  />
                  <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    {selectedBranch.title}
                  </h4>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {selectedBranch.summary}
                </p>
                <div className="space-y-2 pt-1">
                  {selectedBranch.children.map((child, cIdx) => (
                    <div
                      key={cIdx}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11172A] p-2.5"
                    >
                      <p className="text-xs font-bold text-indigo-600 dark:text-cyan-300">
                        {child.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                        {child.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (artifact.format === 'flashcards') {
    const data = artifact.data as FlashcardsData;
    const cards = data.cards || [];
    const safeIdx = Math.min(cardIdx, Math.max(0, cards.length - 1));
    const card = cards[safeIdx];
    const masteredCount = cards.filter((c) => c.mastered).length;

    if (!card) return <p className="text-xs text-slate-500">No flashcards in this set.</p>;

    const toggleMastered = () => {
      if (!onUpdateArtifact) return;
      const nextCards = cards.map((c, idx) =>
        idx === safeIdx ? { ...c, mastered: !c.mastered } : c
      );
      onUpdateArtifact({ ...artifact, data: { cards: nextCards } });
    };

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-mono text-slate-500 dark:text-slate-400">
            Card {safeIdx + 1} of {cards.length} · Topic: {card.topic}
          </span>
          <span className="font-semibold text-emerald-500">
            Mastered: {masteredCount} / {cards.length}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setFlipped((f) => !f)}
          className="w-full min-h-[220px] rounded-2xl border border-indigo-400/40 bg-gradient-to-br from-indigo-500/10 via-blue-500/5 to-cyan-500/10 p-6 text-center flex flex-col items-center justify-center gap-3 hover:border-cyan-400/60 transition-all"
        >
          <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-cyan-300">
            {flipped ? 'Answer (Click to flip back)' : 'Question (Click to reveal answer)'}
          </span>
          <p className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white max-w-2xl leading-snug">
            {flipped ? card.back : card.front}
          </p>
        </button>

        {card.hint && !flipped && (
          <div className="flex items-center justify-center">
            {showHint ? (
              <p className="text-xs text-amber-600 dark:text-amber-300 bg-amber-500/10 px-3 py-1.5 rounded-lg">
                Hint: {card.hint}
              </p>
            ) : (
              <button
                type="button"
                onClick={() => setShowHint(true)}
                className="inline-flex items-center gap-1 text-xs font-medium text-amber-500 hover:underline"
              >
                <Lightbulb className="h-3.5 w-3.5" />
                <span>Show Hint</span>
              </button>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={safeIdx === 0}
            onClick={() => {
              setCardIdx((i) => Math.max(0, i - 1));
              setFlipped(false);
              setShowHint(false);
            }}
            className="inline-flex h-10 items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Previous</span>
          </button>

          {onUpdateArtifact && (
            <button
              type="button"
              onClick={toggleMastered}
              className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold transition-colors ${
                card.mastered
                  ? 'bg-emerald-600 text-white'
                  : 'border border-emerald-500/40 text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/10'
              }`}
            >
              <Check className="h-4 w-4" />
              <span>{card.mastered ? 'Mastered' : 'Mark Mastered'}</span>
            </button>
          )}

          <button
            type="button"
            disabled={safeIdx >= cards.length - 1}
            onClick={() => {
              setCardIdx((i) => Math.min(cards.length - 1, i + 1));
              setFlipped(false);
              setShowHint(false);
            }}
            className="inline-flex h-10 items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold disabled:opacity-40"
          >
            <span>Next</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  if (artifact.format === 'quiz') {
    const data = artifact.data as QuizData;
    const questions = data.questions || [];
    const correctCount = questions.filter((q) => quizAnswers[q.id] === q.correctAnswer).length;

    return (
      <div className="space-y-4">
        {quizSubmitted && (
          <div className="rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              Score: {correctCount} / {questions.length} (
              {Math.round((correctCount / Math.max(questions.length, 1)) * 100)}%)
            </p>
            <button
              type="button"
              onClick={() => {
                setQuizAnswers({});
                setQuizSubmitted(false);
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-600 dark:text-cyan-300"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Retake Quiz</span>
            </button>
          </div>
        )}

        <div className="space-y-3">
          {questions.map((q, idx) => {
            const chosen = quizAnswers[q.id];
            const isCorrect = chosen === q.correctAnswer;
            return (
              <div
                key={q.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    {idx + 1}. {q.question}
                  </p>
                  <span className="text-[11px] font-mono uppercase text-slate-400 shrink-0">
                    {q.type}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {q.options.map((opt) => {
                    const selected = chosen === opt;
                    const highlightRight = quizSubmitted && opt === q.correctAnswer;
                    const highlightWrong = quizSubmitted && selected && !isCorrect;
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={quizSubmitted}
                        onClick={() => setQuizAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                        className={`rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                          highlightRight
                            ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-200 font-semibold'
                            : highlightWrong
                              ? 'border-red-500 bg-red-500/15 text-red-700 dark:text-red-200'
                              : selected
                                ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-cyan-200 font-semibold'
                                : 'border-slate-200 dark:border-slate-800 hover:border-indigo-400/50'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>

                {quizSubmitted && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-[#090D1A] rounded-lg px-3 py-2">
                    <strong className="font-semibold">Explanation:</strong> {q.explanation}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {!quizSubmitted && questions.length > 0 && (
          <button
            type="button"
            onClick={() => setQuizSubmitted(true)}
            className="w-full sm:w-auto rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white"
          >
            Submit &amp; Check Answers
          </button>
        )}
      </div>
    );
  }

  if (artifact.format === 'revision') {
    const data = artifact.data as RevisionData;
    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-4 space-y-1">
          <p className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-cyan-300">
            1-Minute Rapid Recap
          </p>
          <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
            {data.oneMinuteRecap}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2">
            <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Must-Know Facts &amp; Formulas
            </h4>
            <ul className="space-y-1.5 list-disc pl-4 text-xs text-slate-700 dark:text-slate-300">
              {data.mustKnowFacts.map((f, i) => (
                <li key={i}>{f}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2">
            <h4 className="font-display text-sm font-bold text-rose-600 dark:text-rose-400">
              Common Mistakes to Avoid
            </h4>
            <ul className="space-y-1.5 list-disc pl-4 text-xs text-slate-700 dark:text-slate-300">
              {data.commonMistakes.map((m, i) => (
                <li key={i}>{m}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2">
          <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Rapid Self-Checklist
          </h4>
          <div className="space-y-1.5">
            {data.rapidChecklist.map((item, idx) => (
              <label key={idx} className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(checkedRevision[idx])}
                  onChange={() =>
                    setCheckedRevision((prev) => ({ ...prev, [idx]: !prev[idx] }))
                  }
                  className="mt-0.5 rounded accent-indigo-500"
                />
                <span className={checkedRevision[idx] ? 'line-through opacity-60' : ''}>{item}</span>
              </label>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // important-questions
  const data = artifact.data as ImportantQuestionsData;
  return (
    <div className="space-y-3">
      {data.items.map((item, idx) => {
        const open = Boolean(revealedQuestions[item.id]);
        return (
          <div
            key={item.id}
            className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                Q{idx + 1}. {item.question}
              </p>
              <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-cyan-300 shrink-0">
                {item.marks} Marks
              </span>
            </div>

            <button
              type="button"
              onClick={() =>
                setRevealedQuestions((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
              }
              className="text-xs font-semibold text-cyan-600 dark:text-cyan-300 hover:underline"
            >
              {open ? 'Hide Model Answer' : 'Reveal Model Answer & Scoring Tips'}
            </button>

            {open && (
              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                  {item.modelAnswer}
                </p>
                <p className="text-[11px] text-emerald-600 dark:text-emerald-300">
                  <strong>Scoring Tips:</strong> {item.scoringTips}
                </p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function StudyToolsView({
  initialFormat = 'notes',
  sourceText,
  sourceName,
  uploadedPdfs,
  defaultLanguage,
  artifacts,
  onSourceTextChange,
  onPdfExtracted,
  onSaveArtifact,
  onOpenTutorWithText,
}: StudyToolsViewProps) {
  const [selectedFormat, setSelectedFormat] = useState<StudyFormat>(initialFormat);
  const [language, setLanguage] = useState<PodcastLanguage>(defaultLanguage);
  const [summaryLength, setSummaryLength] = useState<'short' | 'medium' | 'detailed'>('medium');
  const [marksTier, setMarksTier] = useState<'mixed' | '2' | '5' | '10'>('mixed');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isExtractingPdf, setIsExtractingPdf] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeArtifactId, setActiveArtifactId] = useState<string | null>(
    artifacts.find((a) => a.format === initialFormat)?.id || artifacts[0]?.id || null
  );
  const pdfInputRef = useRef<HTMLInputElement>(null);

  const activeArtifact =
    artifacts.find((a) => a.id === activeArtifactId) ||
    artifacts.find((a) => a.format === selectedFormat) ||
    null;

  async function handlePdfUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setIsExtractingPdf(true);
    try {
      const { extractPdfTextInBrowser } = await import('../utils/browserPdfExtractor.ts');
      const localDoc = await extractPdfTextInBrowser(file);
      if (localDoc) {
        onPdfExtracted(localDoc);
        return;
      }
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/extract-pdf', { method: 'POST', body: fd });
      const payload = (await res.json().catch(() => ({}))) as ExtractedDocument & { error?: string };
      if (!res.ok || !payload.text) throw new Error(payload.error || 'PDF extraction failed.');
      onPdfExtracted(payload);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'PDF extraction failed.');
    } finally {
      setIsExtractingPdf(false);
    }
  }

  async function handleGenerateTool() {
    if (sourceText.trim().length < 40) {
      setErrorMsg('Please paste study text, upload a PDF, or load the sample chapter first.');
      return;
    }
    setErrorMsg(null);
    setIsGenerating(true);

    try {
      const response = await fetch('/api/study/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          format: selectedFormat,
          sourceText,
          sourceName: sourceName || 'Study Notes',
          language,
          summaryLength,
          marksTier,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        title?: string;
        format?: StudyFormat;
        data?: StudyArtifact['data'];
        error?: string;
      };
      if (!response.ok || !payload.data) {
        throw new Error(payload.error || 'Failed to generate study material.');
      }

      const newArtifact: StudyArtifact = {
        id: `study-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        format: selectedFormat,
        title: payload.title || `${sourceName || 'Study Material'} — ${selectedFormat}`,
        sourceName: sourceName || 'Pasted Notes',
        sourceSnippet: sourceText.trim().slice(0, 140),
        language,
        createdAt: new Date().toISOString(),
        data: payload.data,
      };

      onSaveArtifact(newArtifact);
      setActiveArtifactId(newArtifact.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Study generation failed.');
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          Smart Study Tools
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
          Convert any chapter or PDF into Notes, Multi-Depth Summaries, Interactive Mind Maps, Flashcards, Quizzes, Revision Sheets, or Exam Questions.
        </p>
      </div>

      {/* Format Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
        {FORMAT_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = selectedFormat === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setSelectedFormat(tab.id);
                const existing = artifacts.find((a) => a.format === tab.id);
                if (existing) setActiveArtifactId(existing.id);
              }}
              className={`rounded-2xl border p-3 text-left transition-all ${
                active
                  ? 'border-indigo-500 dark:border-cyan-400 bg-gradient-to-br from-violet-500/15 to-cyan-500/15 shadow-sm'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] hover:border-indigo-400/50'
              }`}
            >
              <Icon
                className={`h-4 w-4 mb-2 ${
                  active ? 'text-indigo-600 dark:text-cyan-300' : 'text-slate-400'
                }`}
              />
              <p className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                {tab.label}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                {tab.subtitle}
              </p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Input & Generator Controls */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Source Material
            </h2>
            <button
              type="button"
              onClick={() => onSourceTextChange(SAMPLE_CHAPTER_TEXT, SAMPLE_CHAPTER_TITLE)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-cyan-300 hover:underline"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Load Sample</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              ref={pdfInputRef}
              type="file"
              accept=".pdf,application/pdf"
              onChange={(e) => void handlePdfUpload(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => pdfInputRef.current?.click()}
              disabled={isExtractingPdf}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#131A2E] px-3 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              {isExtractingPdf ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileUp className="h-3.5 w-3.5 text-cyan-500" />
              )}
              <span>{isExtractingPdf ? 'Extracting...' : 'Upload PDF'}</span>
            </button>

            {uploadedPdfs.length > 0 && (
              <select
                aria-label="Choose saved PDF"
                value=""
                onChange={(e) => {
                  const found = uploadedPdfs.find((p) => p.id === e.target.value);
                  if (found) onSourceTextChange(found.text, found.fileName.replace(/\.pdf$/i, ''));
                }}
                className="h-9 max-w-[180px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#131A2E] px-2.5 text-xs text-slate-700 dark:text-slate-200"
              >
                <option value="">Saved PDF...</option>
                {uploadedPdfs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fileName}
                  </option>
                ))}
              </select>
            )}
          </div>

          <textarea
            rows={7}
            value={sourceText}
            onChange={(e) => onSourceTextChange(e.target.value, sourceName)}
            placeholder="Paste chapter notes, textbook pages, or topics here..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] p-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none"
          />

          <div className="space-y-3">
            <div>
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Output Language
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['english', 'hindi', 'hinglish'] as PodcastLanguage[]).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={`rounded-xl py-2 text-xs font-semibold capitalize border ${
                      language === lang
                        ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-cyan-200'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>

            {selectedFormat === 'summary' && (
              <div>
                <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Default Summary Depth
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['short', 'medium', 'detailed'] as const).map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setSummaryLength(tier)}
                      className={`rounded-xl py-2 text-xs font-semibold capitalize border ${
                        summaryLength === tier
                          ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-200'
                          : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {tier}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {selectedFormat === 'important-questions' && (
              <div>
                <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Exam Marks Focus
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['mixed', '2', '5', '10'] as const).map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setMarksTier(tier)}
                      className={`rounded-xl py-2 text-xs font-semibold capitalize border ${
                        marksTier === tier
                          ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-200'
                          : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {tier === 'mixed' ? 'Mixed' : `${tier}M`}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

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
            onClick={() => void handleGenerateTool()}
            className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-violet-600 via-blue-600 to-cyan-500 px-4 py-3 text-sm font-bold text-white shadow-md hover:opacity-95 disabled:opacity-50 inline-flex items-center justify-center gap-2"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Generating {FORMAT_TABS.find((f) => f.id === selectedFormat)?.label}...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>Generate {FORMAT_TABS.find((f) => f.id === selectedFormat)?.label}</span>
              </>
            )}
          </button>
        </section>

        {/* Right: Interactive Study Viewer */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] p-5 space-y-4">
          {activeArtifact ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-cyan-300">
                    {activeArtifact.format.replace('-', ' ')} · {activeArtifact.language}
                  </p>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    {activeArtifact.title}
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => exportStudyArtifactAsText(activeArtifact)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Export</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleGenerateTool()}
                    disabled={isGenerating}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Regenerate</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenTutorWithText(sourceText || activeArtifact.sourceSnippet, activeArtifact.title)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-cyan-600 px-3 text-xs font-semibold text-white"
                  >
                    <span>Ask Tutor</span>
                  </button>
                </div>
              </div>

              <StudyArtifactViewer
                artifact={activeArtifact}
                onUpdateArtifact={onSaveArtifact}
              />
            </>
          ) : (
            <div className="py-12 text-center space-y-4">
              <img
                src="/src/assets/images/study_tools_desk_1797465286545.jpg"
                alt="Smart Study Tools"
                referrerPolicy="no-referrer"
                className="h-44 w-full max-w-md mx-auto rounded-2xl object-cover border border-slate-200 dark:border-slate-800"
              />
              <div className="space-y-1 max-w-md mx-auto">
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Generate interactive study material
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Paste text or upload a PDF on the left, select any study format above, and generate notes, mind maps, flashcards, or quizzes saved automatically to your Library.
                </p>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
