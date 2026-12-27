'use client';

import { useLang } from '@/lib/use-lang';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { createBrowserClient } from '@supabase/ssr';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Compass,
  RotateCcw,
  Shuffle,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  appendQuizLogs,
  localDayKey,
  safeReadProgress,
  type ExamTrack,
  type VocabItem,
} from '@/lib/curio-pro';
import {
  QUICK_CHECK_FALLBACK,
  storyHeadline,
} from '@/lib/curio-growth';
import { StoryTicketButton } from '@/components/GrowthHubBar';

type CheckTrack = 'ALL' | ExamTrack;

interface CheckQuestion {
  id: string;
  exam: ExamTrack;
  word: string;
  sentence: string;
  options: string[];
  answerIndex: number;
  trapPair: string;
  explanationTh: string;
  explanationEn: string;
}

const emptySubscribe = () => () => {};
const CHECK_DURATION = 30;
const QUESTIONS_PER_ROUND = 3;
const TRACKS: { key: CheckTrack; labelTh: string; labelEn: string }[] = [
  { key: 'ALL', labelTh: 'ทุกสนาม', labelEn: 'All' },
  { key: 'TGAT1', labelTh: 'TGAT1', labelEn: 'TGAT1' },
  { key: 'A-Level', labelTh: 'A-Level', labelEn: 'A-Level' },
  { key: 'TOEIC', labelTh: 'TOEIC', labelEn: 'TOEIC' },
];

function shuffleArray<T>(list: T[]): T[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function toCheckQuestion(item: VocabItem): CheckQuestion | null {
  const sentence = item.cloze?.sentence?.trim();
  const rawOptions = item.cloze?.options;
  const rawAnsIdx = item.cloze?.answer_index;

  if (!sentence || !Array.isArray(rawOptions) || rawOptions.length < 2) {
    return null;
  }
  if (typeof rawAnsIdx !== 'number' || rawAnsIdx < 0 || rawAnsIdx >= rawOptions.length) {
    return null;
  }

  const shuffled = shuffleArray(
    rawOptions.map((text, idx) => ({
      text,
      isAnswer: idx === rawAnsIdx,
    }))
  );
  const answerIndex = shuffled.findIndex((o) => o.isAnswer);

  return {
    id: item.id,
    exam: item.exam,
    word: item.word,
    sentence,
    options: shuffled.map((o) => o.text),
    answerIndex: answerIndex >= 0 ? answerIndex : 0,
    trapPair: item.trap_pair?.trim() || `${item.word} — ${item.thai}`,
    explanationTh: item.cloze.explanation_th?.trim() || item.thai,
    explanationEn: item.cloze.explanation_en?.trim() || `${item.word} fits this context best.`,
  };
}

function drawRoundQuestions(
  catalog: VocabItem[],
  track: CheckTrack,
  excludeIds: string[] = []
): CheckQuestion[] {
  const filtered = track === 'ALL' ? catalog : catalog.filter((w) => w.exam === track);
  const pool = filtered
    .map(toCheckQuestion)
    .filter((q): q is CheckQuestion => q !== null);

  if (pool.length === 0) {
    const fallbackFiltered =
      track === 'ALL'
        ? QUICK_CHECK_FALLBACK
        : QUICK_CHECK_FALLBACK.filter((q) => q.exam === track);
    const source = fallbackFiltered.length > 0 ? fallbackFiltered : QUICK_CHECK_FALLBACK;
    return shuffleArray(source).slice(0, QUESTIONS_PER_ROUND);
  }

  const excludeSet = new Set(excludeIds);
  const fresh = shuffleArray(pool.filter((q) => !excludeSet.has(q.id)));
  const recycled = shuffleArray(pool.filter((q) => excludeSet.has(q.id)));
  return [...fresh, ...recycled].slice(0, Math.min(QUESTIONS_PER_ROUND, pool.length));
}

function generateSerial(): string {
  return `CHK-${String(Math.floor(100 + Math.random() * 900))}`;
}

export default function QuickTrapCheckPage() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
  const envConfigured =
    Boolean(supabaseUrl) &&
    Boolean(supabaseKey) &&
    !supabaseUrl.includes('วาง_') &&
    !supabaseKey.includes('วาง_');

  const supabase = useMemo(() => {
    if (!envConfigured) return null;
    return createBrowserClient(supabaseUrl, supabaseKey);
  }, [envConfigured, supabaseUrl, supabaseKey]);

  const isClient = useSyncExternalStore(emptySubscribe, () => true, () => false);

  const [lang, setLang] = useLang();
  const [catalog, setCatalog] = useState<VocabItem[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState<boolean>(envConfigured);
  const [selectedTrack, setSelectedTrack] = useState<CheckTrack>('ALL');

  const [roundQuestions, setRoundQuestions] = useState<CheckQuestion[]>(QUICK_CHECK_FALLBACK);
  const [lastRoundIds, setLastRoundIds] = useState<string[]>([]);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [logs, setLogs] = useState<{ word: string; correct: boolean; trapPair: string }[]>([]);
  const [timeLeft, setTimeLeft] = useState(CHECK_DURATION);
  const [done, setDone] = useState(false);
  const [started, setStarted] = useState(false);
  const [serial, setSerial] = useState('CHK-301');
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    async function fetchCatalog() {
      setLoadingCatalog(true);
      const { data, error } = await supabase!
        .from('vocab_items')
        .select('*')
        .order('id', { ascending: true });
      if (!cancelled) {
        if (!error && Array.isArray(data)) {
          setCatalog(data as VocabItem[]);
        }
        setLoadingCatalog(false);
      }
    }
    fetchCatalog();
    return () => {
      cancelled = true;
    };
  }, [supabase]);

  const availablePoolCount = useMemo(() => {
    const filtered =
      selectedTrack === 'ALL' ? catalog : catalog.filter((w) => w.exam === selectedTrack);
    return filtered.filter(
      (w) =>
        Boolean(w.cloze?.sentence?.trim()) &&
        Array.isArray(w.cloze?.options) &&
        w.cloze.options.length >= 2
    ).length;
  }, [catalog, selectedTrack]);

  const questions = roundQuestions;
  const current = questions[idx] ?? questions[0];
  const answeredFinalQuestion = picked !== null && idx + 1 >= questions.length;

  useEffect(() => {
    if (done || !started || answeredFinalQuestion) return;
    timerRef.current = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          if (timerRef.current) window.clearInterval(timerRef.current);
          timerRef.current = null;
          setDone(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [done, started, answeredFinalQuestion]);

  const launchRound = (track: CheckTrack, excludeIds: string[]) => {
    const nextQuestions = drawRoundQuestions(catalog, track, excludeIds);
    setRoundQuestions(nextQuestions);
    setLastRoundIds(nextQuestions.map((q) => q.id));
    setIdx(0);
    setPicked(null);
    setLogs([]);
    setTimeLeft(CHECK_DURATION);
    setDone(false);
    setSerial(generateSerial());
    setStarted(true);
  };

  const handleStart = () => {
    launchRound(selectedTrack, []);
  };

  const handlePick = (optIdx: number) => {
    if (picked !== null || done || !current) return;
    setPicked(optIdx);
    const correct = optIdx === current.answerIndex;
    const matched = catalog.find(
      (w) => w.id === current.id || w.word.trim().toLowerCase() === current.word.trim().toLowerCase()
    );

    appendQuizLogs([
      {
        id: matched?.id ?? current.id,
        word: current.word,
        exam: matched?.exam ?? current.exam,
        correct,
        timestamp: new Date().toISOString(),
      },
    ]);

    setLogs((prev) => [...prev, { word: current.word, correct, trapPair: current.trapPair }]);
  };

  const handleNext = () => {
    if (idx + 1 >= questions.length) {
      setDone(true);
    } else {
      setIdx((i) => i + 1);
      setPicked(null);
    }
  };

  const handleRestart = () => {
    launchRound(selectedTrack, lastRoundIds);
  };

  const handleChangeTrack = () => {
    setStarted(false);
    setDone(false);
    setPicked(null);
    setLogs([]);
    setTimeLeft(CHECK_DURATION);
  };

  const score = logs.filter((l) => l.correct).length;
  const missedLogs = logs.filter((l) => !l.correct);
  const verdict = storyHeadline(score, questions.length, lang);
  const streak = useMemo(() => {
    if (!isClient) return 0;
    const progress = safeReadProgress();
    let offset = progress.days.includes(localDayKey()) ? 0 : -1;
    let n = 0;
    while (progress.days.includes(localDayKey(offset))) {
      n += 1;
      offset -= 1;
    }
    return n;
  }, [isClient]);

  const dateLabel = useMemo(() => {
    if (!isClient) return 'TODAY';
    return new Date().toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-US', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }, [isClient, lang]);

  return (
    <div className="min-h-screen bg-paper text-ink flex flex-col">
      <header className="sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur-md">
        <div className="max-w-[760px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="btn-secondary h-8 px-3 rounded-full text-xs font-medium inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Curio</span>
          </Link>

          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent-ink">
            <Zap className="w-3.5 h-3.5" />
            <span>30s Trap Check</span>
          </span>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeSwitcher />
            <button
              type="button"
              onClick={() => setLang((l) => (l === 'th' ? 'en' : 'th'))}
              className="h-8 px-2.5 rounded-full bg-surface border border-line text-xs font-semibold text-ink cursor-pointer"
            >
              {lang === 'th' ? 'TH' : 'EN'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[760px] w-full mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {!started ? (
          <section className="curio-panel rounded-[24px] p-6 sm:p-10 text-center space-y-6">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-accent-soft text-accent-ink text-xs font-semibold">
                <Shuffle className="w-3.5 h-3.5" />
                <span>
                  {loadingCatalog
                    ? lang === 'th'
                      ? 'กำลังเชื่อมต่อคลังคำศัพท์...'
                      : 'Loading vocabulary pool...'
                    : availablePoolCount > 0
                    ? lang === 'th'
                      ? `สุ่มสดจากคลัง ${availablePoolCount} คำ`
                      : `Live pool: ${availablePoolCount} words`
                    : lang === 'th'
                    ? 'ชุดทดสอบมาตรฐาน 3 ข้อ'
                    : 'Starter 3-question pack'}
                </span>
              </span>
              <h1 className="font-editorial text-[32px] sm:text-[40px] leading-snug text-ink">
                30-Second Trap Check
              </h1>
              <p className="text-ink-secondary leading-relaxed max-w-md mx-auto">
                {lang === 'th'
                  ? '3 ข้อ 30 วินาที เลือกคำที่ถูกบริบท สุ่มโจทย์ใหม่ทุกรอบ เวลาจะเริ่มเมื่อคุณกดปุ่ม'
                  : '3 freshly drawn questions in 30 seconds. The timer starts the moment you press Start.'}
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-ink-secondary">
                {lang === 'th' ? 'เลือกสนามสอบที่อยากวัดใจ' : 'Choose exam focus'}
              </p>
              <div className="inline-flex flex-wrap justify-center gap-1.5 p-1.5 rounded-2xl bg-surface-muted border border-line">
                {TRACKS.map((t) => {
                  const active = selectedTrack === t.key;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setSelectedTrack(t.key)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                        active
                          ? 'bg-surface text-ink shadow-xs'
                          : 'text-ink-secondary hover:text-ink'
                      }`}
                    >
                      {lang === 'th' ? t.labelTh : t.labelEn}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={handleStart}
              disabled={loadingCatalog}
              className="btn-primary w-full sm:w-auto px-8 py-3 rounded-xl font-medium cursor-pointer disabled:opacity-60"
            >
              {lang === 'th' ? 'เริ่มเลย' : 'Start'}
            </button>
          </section>
        ) : done ? (
          <section className="curio-panel rounded-[24px] p-6 sm:p-10 space-y-6">
            <div className="text-center space-y-2">
              <p className="text-xs font-semibold text-accent-ink">
                {lang === 'th' ? 'สรุปผลด่านวัดใจ 30 วินาที' : '30-Second Diagnostic Complete'}
              </p>
              <h1 className="font-editorial text-[36px] sm:text-[46px] leading-tight text-ink">
                {score} / {questions.length}
              </h1>
              <p className="text-[18px] font-semibold text-ink">{verdict.title}</p>
              <p className="text-[14px] text-ink-secondary">{verdict.sub}</p>
            </div>

            {missedLogs.length > 0 && (
              <div className="rounded-2xl bg-terracotta-soft border border-terracotta-border p-4 space-y-2">
                <p className="text-xs font-semibold text-terracotta-ink">
                  {lang === 'th' ? 'จุดที่โดนหลอกรอบนี้:' : 'Traps that caught you:'}
                </p>
                <ul className="space-y-1 text-xs text-terracotta-ink/90">
                  {missedLogs.map((m) => (
                    <li key={m.word}>
                      - <b>{m.word}</b> — {m.trapPair}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="space-y-2.5">
              <StoryTicketButton
                score={score}
                total={questions.length}
                streak={streak}
                serial={serial}
                dateLabel={dateLabel}
                modeLabel={
                  selectedTrack === 'ALL'
                    ? '30S TRAP CHECK'
                    : `30S CHECK • ${selectedTrack.toUpperCase()}`
                }
                logs={logs}
                lang={lang}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <Link
                  href="/pro"
                  className="btn-primary py-3 px-4 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2"
                >
                  <Activity className="w-4 h-4 text-accent-soft" />
                  <span>{lang === 'th' ? 'ดู Trap DNA ใน Pro Lab' : 'Inspect Trap DNA'}</span>
                </Link>
                <Link
                  href="/"
                  className="btn-secondary py-3 px-4 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2"
                >
                  <Compass className="w-4 h-4" />
                  <span>{lang === 'th' ? 'ลุยคลังคำศัพท์หลัก' : 'Open Word Explorer'}</span>
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleRestart}
                  className="btn-tertiary w-full py-2.5 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{lang === 'th' ? 'สุ่มชุดใหม่ ลองอีกครั้ง' : 'New Random Round'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleChangeTrack}
                  className="btn-tertiary w-full py-2.5 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>{lang === 'th' ? 'เปลี่ยนสนามสอบ' : 'Change Exam Track'}</span>
                </button>
              </div>
            </div>
          </section>
        ) : (
          <section className="curio-panel rounded-[24px] p-6 sm:p-10 space-y-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold px-3 py-0.5 rounded-full bg-accent-soft text-accent-ink">
                  {current.exam}
                </span>
                <span className="text-xs font-mono text-ink-secondary">
                  {idx + 1} / {questions.length}
                </span>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold tabular-nums border ${
                  timeLeft <= 10
                    ? 'bg-error-soft border-error-border text-error-ink'
                    : 'bg-surface border-line text-ink'
                }`}
              >
                <Clock className="w-3.5 h-3.5 text-accent" />
                <span>{timeLeft}s</span>
              </span>
            </div>

            <div className="h-1.5 w-full rounded-full bg-surface-muted overflow-hidden">
              <div
                className="h-full bg-accent transition-all duration-300"
                style={{ width: `${((idx + 1) / questions.length) * 100}%` }}
              />
            </div>

            <div className="space-y-2 py-1">
              <p className="text-xs font-semibold text-ink-secondary">
                {lang === 'th' ? 'ระวังคำแฝด! เลือกคำที่ถูกบริบทที่สุด' : 'Watch the look-alike! Choose the right word'}
              </p>
              <h1 className="font-editorial text-[26px] sm:text-[32px] leading-[1.38] text-ink">
                {current.sentence}
              </h1>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {current.options.map((opt, i) => {
                const answered = picked !== null;
                const isRight = i === current.answerIndex;
                const isChosen = picked === i;
                return (
                  <button
                    key={`${current.id}-${opt}-${i}`}
                    type="button"
                    disabled={answered}
                    onClick={() => handlePick(i)}
                    className={`min-h-[56px] px-4 py-3.5 rounded-[14px] border text-left text-[15px] flex items-center justify-between gap-3 transition cursor-pointer disabled:cursor-default ${
                      answered && isRight
                        ? 'bg-success-soft border-success-border text-success-ink font-medium'
                        : answered && isChosen && !isRight
                        ? 'bg-error-soft border-error-border text-error-ink'
                        : answered
                        ? 'bg-surface border-line text-ink-secondary'
                        : 'btn-secondary'
                    }`}
                  >
                    <span>{opt}</span>
                    {answered && isRight && <CheckCircle2 className="w-4 h-4 text-success" />}
                    {answered && isChosen && !isRight && <XCircle className="w-4 h-4 text-error" />}
                  </button>
                );
              })}
            </div>

            {picked !== null && (
              <div className="pt-3 border-t border-line space-y-4">
                <div className="rounded-2xl bg-paper border border-line p-4 space-y-1 text-sm">
                  <p className="text-xs font-semibold text-accent-ink">{current.trapPair}</p>
                  <p className="text-ink leading-relaxed">
                    {lang === 'th' ? current.explanationTh : current.explanationEn}
                  </p>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleNext}
                    className="btn-primary w-full sm:w-auto px-6 py-3 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>
                      {idx + 1 >= questions.length
                        ? lang === 'th'
                          ? 'ดูผลสรุป & รับตั๋ว Story'
                          : 'See Verdict & Story Ticket'
                        : lang === 'th'
                        ? 'ข้อถัดไป'
                        : 'Next'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}