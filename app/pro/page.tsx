'use client';

import { useLang } from '@/lib/use-lang';
import { Skeleton } from '@/components/ui/Skeleton';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { createBrowserClient } from '@supabase/ssr';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  Copy,
  FileText,
  Flame,
  Layers,
  Plus,
  RotateCcw,
  ShieldCheck,
  Swords,
  Ticket,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  applyCustomDeckAnswer,
  computeDiagnosticSummary,
  CUSTOM_DECK_KEY,
  findMatchingVocab,
  importCustomWords,
  localDayKey,
  pickBestVoice,
  PROGRESS_KEY,
  QUIZ_LOGS_KEY,
  REVIEW_INTERVALS,
  safeReadCustomDeck,
  safeReadProgress,
  safeReadQuizLogs,
  safeReadVault,
  saveCustomDeck,
  VAULT_KEY,
  type CustomTrapItem,
  type ExamTrack,
  type PersistedQuizLog,
  type Progress,
  type VocabItem,
} from '@/lib/curio-pro';

type LabKey = 'dna' | 'xray' | 'collocation' | 'boss' | 'custom';
type AccentMode = 'us' | 'uk';

interface XRaySpan {
  id: string;
  text: string;
  kind: 'plain' | 'clue' | 'tone';
  noteTh?: string;
  noteEn?: string;
  distractor?: string;
  distractorTh?: string;
}

interface PassageItem {
  id: string;
  exam: ExamTrack;
  titleTh: string;
  titleEn: string;
  toneLabelTh: string;
  toneLabelEn: string;
  spans: XRaySpan[];
}

interface CollocationEntry {
  id: string;
  exam: ExamTrack;
  baseWord: string;
  naturalPair: string;
  misusePair: string;
  explanationTh: string;
  explanationEn: string;
  nuanceScale: {
    level: number;
    word: string;
    thai: string;
    noteTh: string;
    noteEn: string;
  }[];
}

const emptySubscribe = () => () => {};

const PASSAGES: PassageItem[] = [
  {
    id: 'p-tgat-1',
    exam: 'TGAT1',
    titleTh: 'การเลื่อนกำหนดการประชุม',
    titleEn: 'Rescheduling the Brief',
    toneLabelTh: 'ระมัดระวัง / ประนีประนอม',
    toneLabelEn: 'Cautious & Diplomatic',
    spans: [
      { id: 's1', text: 'Although the committee remained ', kind: 'plain' },
      {
        id: 's2',
        text: 'reluctant',
        kind: 'clue',
        noteTh: 'คำใบ้บริบท: สวนทางกับคำว่า Although ที่แปลว่า "แม้ว่า"',
        noteEn: 'Context clue: contrasts with "Although".',
        distractor: 'redundant',
        distractorTh: 'ฟุ่มเฟือย/ซ้ำซ้อน (คนละความหมาย)',
      },
      { id: 's3', text: ' to delay the launch, ', kind: 'plain' },
      {
        id: 's4',
        text: 'a single missing signature',
        kind: 'tone',
        noteTh: 'น้ำเสียง: ระบุสาเหตุชัดเจนโดยไม่กล่าวหาใคร',
        noteEn: 'Tone marker: names the blocker without blame.',
      },
      { id: 's5', text: ' forced a brief pause.', kind: 'plain' },
    ],
  },
  {
    id: 'p-alevel-1',
    exam: 'A-Level',
    titleTh: 'ข้อถกเถียงเรื่องข้อมูลสังเคราะห์',
    titleEn: 'Synthetic Data Debate',
    toneLabelTh: 'ตั้งคำถามเชิงวิพากษ์',
    toneLabelEn: 'Measured Skepticism',
    spans: [
      { id: 'a1', text: 'Researchers are increasingly ', kind: 'plain' },
      {
        id: 'a2',
        text: 'skeptical',
        kind: 'tone',
        noteTh: 'น้ำเสียงผู้เขียน: ไม่ปักใจเชื่อทันที แต่ไม่ได้ต่อต้านอย่างไร้เหตุผล',
        noteEn: 'Author tone: questioning, not dismissive.',
        distractor: 'cynical',
        distractorTh: 'มองโลกในแง่ร้ายสุดโต่ง',
      },
      { id: 'a3', text: ' of benchmarks that ', kind: 'plain' },
      {
        id: 'a4',
        text: 'mirror prior test sets',
        kind: 'clue',
        noteTh: 'คำใบ้บริบท: บ่งชี้ความเสี่ยงเรื่องข้อมูลรั่วไหล',
        noteEn: 'Context clue: signals potential leakage.',
      },
      { id: 'a5', text: ' without external audits.', kind: 'plain' },
    ],
  },
  {
    id: 'p-toeic-1',
    exam: 'TOEIC',
    titleTh: 'ประกาศนโยบายค่าเดินทาง',
    titleEn: 'Travel Reimbursement Notice',
    toneLabelTh: 'เป็นทางการ / ชัดเจน',
    toneLabelEn: 'Formal & Direct',
    spans: [
      { id: 't1', text: 'Employees must submit ', kind: 'plain' },
      {
        id: 't2',
        text: 'itemized receipts',
        kind: 'clue',
        noteTh: 'คำใบ้บริบท: คู่คำที่มักตามหลังคำว่า reimburse',
        noteEn: 'Context clue: pairs with reimbursement.',
        distractor: 'complimentary',
        distractorTh: 'ฟรี/อภินันทนาการ (คนละบริบท)',
      },
      { id: 't3', text: ' to remain ', kind: 'plain' },
      {
        id: 't4',
        text: 'fully compliant',
        kind: 'tone',
        noteTh: 'น้ำเสียง: กำกับเงื่อนไขตามระเบียบองค์กร',
        noteEn: 'Tone marker: policy compliance.',
      },
      { id: 't5', text: ' with quarterly policy.', kind: 'plain' },
    ],
  },
];

const COLLOCATIONS: CollocationEntry[] = [
  {
    id: 'col-1',
    exam: 'TGAT1',
    baseWord: 'decision',
    naturalPair: 'make / reach a decision',
    misusePair: 'do a decision',
    explanationTh: 'ในภาษาอังกฤษใช้ make หรือ reach คู่กับ decision ไม่ใช้ do',
    explanationEn: 'Use make or reach with decision—do is unnatural.',
    nuanceScale: [
      { level: 1, word: 'hesitate', thai: 'ลังเลชั่วครู่', noteTh: 'หยุดรอก่อนตัดสินใจ', noteEn: 'Brief pause before acting.' },
      { level: 2, word: 'weigh options', thai: 'ชั่งน้ำหนักทางเลือก', noteTh: 'เทียบข้อดี-ข้อเสีย', noteEn: 'Comparing trade-offs.' },
      { level: 3, word: 'commit', thai: 'ตัดสินใจผูกมัด', noteTh: 'ยืนยันเดินหน้าเต็มตัว', noteEn: 'Firm commitment.' },
    ],
  },
  {
    id: 'col-2',
    exam: 'A-Level',
    baseWord: 'reluctant',
    naturalPair: 'reluctant to + verb',
    misusePair: 'reluctant of + verb',
    explanationTh: 'ตามด้วย to + กริยาช่อง 1 เสมอ เมื่อแสดงความไม่เต็มใจทำสิ่งนั้น',
    explanationEn: 'Takes to + infinitive when expressing hesitation.',
    nuanceScale: [
      { level: 1, word: 'lukewarm', thai: 'เฉย ๆ ไม่กระตือรือร้น', noteTh: 'ความสนใจระดับต่ำ', noteEn: 'Mild enthusiasm.' },
      { level: 2, word: 'reluctant', thai: 'ไม่เต็มใจ', noteTh: 'ฝืนใจเล็กน้อยแต่ยังยอม', noteEn: 'Hesitant yet willing.' },
      { level: 3, word: 'adamant', thai: 'ยืนกรานไม่ยอม', noteTh: 'จุดยืนแข็งกร้าวชัดเจน', noteEn: 'Unyielding stance.' },
    ],
  },
  {
    id: 'col-3',
    exam: 'TOEIC',
    baseWord: 'compliant',
    naturalPair: 'compliant with regulations',
    misusePair: 'compliant to regulations',
    explanationTh: 'จับคู่กับบุพบท with เสมอ ส่วน complaint แปลว่าการร้องเรียน',
    explanationEn: 'Pairs with "with"; do not confuse with complaint.',
    nuanceScale: [
      { level: 1, word: 'aligned', thai: 'สอดคล้องแนวทาง', noteTh: 'ทิศทางตรงกัน', noteEn: 'Directionally aligned.' },
      { level: 2, word: 'compliant', thai: 'เป็นไปตามกฎ', noteTh: 'ผ่านเกณฑ์ตรวจสอบ', noteEn: 'Meets standards.' },
      { level: 3, word: 'exemplary', thai: 'เป็นแบบอย่าง', noteTh: 'สูงกว่าเกณฑ์ขั้นต่ำ', noteEn: 'Model adherence.' },
    ],
  },
];

function speakText(text: string, accent: AccentMode, onDone?: () => void) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onDone?.();
    return;
  }
  const synth = window.speechSynthesis;
  synth.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = accent === 'uk' ? 'en-GB' : 'en-US';
  utter.rate = 1.0;
  utter.pitch = 1.02;

  const best = pickBestVoice(synth, accent);
  if (best) utter.voice = best;

  utter.onend = () => onDone?.();
  utter.onerror = () => onDone?.();
  synth.speak(utter);
}

export default function CurioProHubPage() {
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
  const today = useMemo(() => (isClient ? localDayKey() : ''), [isClient]);

  const [lang, setLang] = useLang();
  const [accent, setAccent] = useState<AccentMode>('us');
  const [activeLab, setActiveLab] = useState<LabKey>('dna');
  const [selectedExam, setSelectedExam] = useState<ExamTrack>('TGAT1');

  const [words, setWords] = useState<VocabItem[]>([]);
  const [loadingWords, setLoadingWords] = useState<boolean>(envConfigured);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [progress, setProgress] = useState<Progress>({ cards: {}, days: [] });
  const [vaultIds, setVaultIds] = useState<string[]>([]);
  const [quizLogs, setQuizLogs] = useState<PersistedQuizLog[]>([]);
  const [customDeck, setCustomDeck] = useState<CustomTrapItem[]>([]);

  // Rescue Deck drill state
  const [rescueActive, setRescueActive] = useState(false);
  const [rescueIdx, setRescueIdx] = useState(0);
  const [rescuePicked, setRescuePicked] = useState<number | null>(null);
  const [rescueScore, setRescueScore] = useState(0);

  // Passage X-Ray state
  const [passageId, setPassageId] = useState<string>(PASSAGES[0].id);
  const [showClues, setShowClues] = useState(true);
  const [showTone, setShowTone] = useState(true);
  const [selectedSpanId, setSelectedSpanId] = useState<string | null>(PASSAGES[0].spans[1].id);

  // Collocation Lab state
  const [collocationId, setCollocationId] = useState<string>(COLLOCATIONS[0].id);
  const [nuanceLevel, setNuanceLevel] = useState<number>(2);

  // Trap Boss Arena state
  const BOSS_DURATION = 45;
  const [bossRunning, setBossRunning] = useState(false);
  const [bossTimeLeft, setBossTimeLeft] = useState(BOSS_DURATION);
  const [bossIdx, setBossIdx] = useState(0);
  const [bossPicked, setBossPicked] = useState<string | null>(null);
  const [bossCorrect, setBossCorrect] = useState(0);
  const [bossTotal, setBossTotal] = useState(0);
  const [bossFinished, setBossFinished] = useState(false);
  const [bossTicketSerial, setBossTicketSerial] = useState('BG-000');
  const [copiedTicket, setCopiedTicket] = useState(false);
  const bossIntervalRef = useRef<number | null>(null);

  // Custom Trap Deck state
  const [customInput, setCustomInput] = useState('');
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [isSubmittingImport, setIsSubmittingImport] = useState(false);

  const dnaSectionRef = useRef<HTMLElement | null>(null);

  // Load persisted data safely on mount
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setProgress(safeReadProgress());
      setVaultIds(safeReadVault());
      setQuizLogs(safeReadQuizLogs());
      setCustomDeck(safeReadCustomDeck());
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // Fetch vocab_items from Supabase
  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    async function fetchCatalog() {
      setLoadingWords(true);
      setLoadError(null);
      const { data, error } = await supabase!
        .from('vocab_items')
        .select('*')
        .order('id', { ascending: true });
      if (cancelled) return;
      if (error) {
        setLoadError(error.message);
      } else {
        setWords((data as VocabItem[]) ?? []);
      }
      setLoadingWords(false);
    }
    fetchCatalog();
    return () => {
      cancelled = true;
    };
  }, [supabase]);

  // Cleanup boss timer on unmount or tab change
  useEffect(() => {
    if (!bossRunning) return;
    bossIntervalRef.current = window.setInterval(() => {
      setBossTimeLeft((prev) => {
        if (prev <= 1) {
          if (bossIntervalRef.current) window.clearInterval(bossIntervalRef.current);
          bossIntervalRef.current = null;
          setBossRunning(false);
          setBossFinished(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (bossIntervalRef.current) {
        window.clearInterval(bossIntervalRef.current);
        bossIntervalRef.current = null;
      }
    };
  }, [bossRunning]);

  useEffect(() => {
    return () => {
      if (bossIntervalRef.current) window.clearInterval(bossIntervalRef.current);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const diagnostic = useMemo(
    () => computeDiagnosticSummary(words, progress, quizLogs, selectedExam),
    [words, progress, quizLogs, selectedExam]
  );

  const streak = useMemo(() => {
    if (!isClient) return 0;
    let offset = progress.days.includes(localDayKey()) ? 0 : -1;
    let count = 0;
    while (progress.days.includes(localDayKey(offset))) {
      count += 1;
      offset -= 1;
    }
    return count;
  }, [isClient, progress.days]);

  const jumpToLab = (lab: LabKey, scrollToSection = false) => {
    if (bossIntervalRef.current) {
      window.clearInterval(bossIntervalRef.current);
      bossIntervalRef.current = null;
    }
    setBossRunning(false);
    setActiveLab(lab);
    if (scrollToSection) {
      dnaSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Rescue Deck handlers
  const startRescueDrill = () => {
    if (diagnostic.rescueDeck.length === 0) return;
    setRescueActive(true);
    setRescueIdx(0);
    setRescuePicked(null);
    setRescueScore(0);
  };

  const currentRescueWord = diagnostic.rescueDeck[rescueIdx] ?? null;

  const answerRescueDrill = (idx: number) => {
    if (!currentRescueWord || rescuePicked !== null) return;
    setRescuePicked(idx);
    const correct = idx === currentRescueWord.cloze.answer_index;
    if (correct) setRescueScore((s) => s + 1);
    const nextLogs = [
      ...quizLogs,
      {
        id: currentRescueWord.id,
        word: currentRescueWord.word,
        exam: currentRescueWord.exam,
        correct,
        timestamp: new Date().toISOString(),
      },
    ];
    setQuizLogs(nextLogs);
    try {
      localStorage.setItem(QUIZ_LOGS_KEY, JSON.stringify(nextLogs.slice(-500)));
    } catch {
      // Ignore storage error
    }
  };

  const nextRescueDrill = () => {
    if (rescueIdx + 1 >= diagnostic.rescueDeck.length) {
      setRescueActive(false);
    } else {
      setRescueIdx((i) => i + 1);
      setRescuePicked(null);
    }
  };

  // Boss Arena pool: missed words first, then remaining catalog words
  const bossPool = useMemo(() => {
    if (words.length === 0) return [];
    const missedIds = new Set(diagnostic.rescueDeck.map((w) => w.id));
    return [...diagnostic.rescueDeck, ...words.filter((w) => !missedIds.has(w.id))];
  }, [words, diagnostic.rescueDeck]);

  const currentBossWord = bossPool[bossIdx % Math.max(bossPool.length, 1)] ?? null;

  const bossOptions = useMemo(() => {
    if (!currentBossWord) return [];
    const trap = currentBossWord.nodes.find((n) => n.relation === 'trap')?.word;
    const pool = Array.from(
      new Set([
        currentBossWord.word,
        ...(trap ? [trap] : []),
        ...words.filter((w) => w.id !== currentBossWord.id).map((w) => w.word),
      ])
    ).slice(0, 4);
    return pool.sort((a, b) => a.localeCompare(b));
  }, [currentBossWord, words]);

  const startBossArena = () => {
    if (bossPool.length === 0) return;
    setBossFinished(false);
    setBossIdx(0);
    setBossPicked(null);
    setBossCorrect(0);
    setBossTotal(0);
    setBossTimeLeft(BOSS_DURATION);
    setBossTicketSerial(`BG-${String(Math.floor(100 + Math.random() * 900))}`);
    setCopiedTicket(false);
    setBossRunning(true);
  };

  const answerBoss = (choice: string) => {
    if (!currentBossWord || !bossRunning || bossPicked !== null) return;
    setBossPicked(choice);
    const correct = choice === currentBossWord.word;
    setBossTotal((t) => t + 1);
    if (correct) setBossCorrect((c) => c + 1);

    const entry: PersistedQuizLog = {
      id: currentBossWord.id,
      word: currentBossWord.word,
      exam: currentBossWord.exam,
      correct,
      timestamp: new Date().toISOString(),
    };
    const nextLogs = [...quizLogs, entry];
    setQuizLogs(nextLogs);
    try {
      localStorage.setItem(QUIZ_LOGS_KEY, JSON.stringify(nextLogs.slice(-500)));
    } catch {
      // Ignore storage error
    }
  };

  const nextBossQuestion = () => {
    setBossPicked(null);
    setBossIdx((i) => i + 1);
  };

  const finishBossEarly = () => {
    if (bossIntervalRef.current) {
      window.clearInterval(bossIntervalRef.current);
      bossIntervalRef.current = null;
    }
    setBossRunning(false);
    setBossFinished(true);
  };

  const copyBossTicket = async () => {
    const accuracy = bossTotal > 0 ? Math.round((bossCorrect / bossTotal) * 100) : 0;
    const text =
      lang === 'th'
        ? `Curio Black-Gold Ticket [${bossTicketSerial}]\nTrap Boss Arena: ${bossCorrect}/${bossTotal} (${accuracy}%)`
        : `Curio Black-Gold Ticket [${bossTicketSerial}]\nTrap Boss Arena: ${bossCorrect}/${bossTotal} (${accuracy}%)`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTicket(true);
      setTimeout(() => setCopiedTicket(false), 2000);
    } catch {
      // Ignore clipboard errors
    }
  };

  // Custom Trap Deck handlers
  const handleImportCustom = () => {
    if (!customInput.trim() || isSubmittingImport) return;
    setIsSubmittingImport(true);
    const result = importCustomWords(customInput, words, 'paste');
    setCustomDeck(result.deck);
    setCustomInput('');
    setImportNotice(
      lang === 'th'
        ? `เพิ่ม ${result.addedCount} คำใหม่ (จับคู่กับคลังเดิมได้ ${result.matchedExistingCount} คำ)`
        : `Added ${result.addedCount} unique words (${result.matchedExistingCount} matched existing catalog).`
    );
    setIsSubmittingImport(false);
  };

  const handleImportVaultIntoCustom = () => {
    const vaultWords = words
      .filter((w) => vaultIds.includes(w.id))
      .map((w) => `${w.word} - ${w.thai}`);
    if (vaultWords.length === 0) return;
    const result = importCustomWords(vaultWords.join('\n'), words, 'vault');
    setCustomDeck(result.deck);
    setImportNotice(
      lang === 'th'
        ? `นำเข้าจากคลัง Vault เพิ่ม ${result.addedCount} คำ`
        : `Imported ${result.addedCount} words from Vault.`
    );
  };

  const handleReviewCustomItem = (id: string, correct: boolean) => {
    const day = today || localDayKey();
    const updated = applyCustomDeckAnswer(customDeck, id, correct, day);
    setCustomDeck(updated);
    saveCustomDeck(updated);
  };

  const handleDeleteCustomItem = (id: string) => {
    const updated = customDeck.filter((item) => item.id !== id);
    setCustomDeck(updated);
    saveCustomDeck(updated);
  };

  const activePassage = PASSAGES.find((p) => p.id === passageId) ?? PASSAGES[0];
  const activeSpan = activePassage.spans.find((s) => s.id === selectedSpanId) ?? null;
  const activeCollocation =
    COLLOCATIONS.find((c) => c.id === collocationId) ?? COLLOCATIONS[0];
  const activeNuance =
    activeCollocation.nuanceScale.find((n) => n.level === nuanceLevel) ??
    activeCollocation.nuanceScale[1];

  const labs: {
    key: LabKey;
    icon: typeof Activity;
    titleTh: string;
    titleEn: string;
    descTh: string;
    descEn: string;
    ctaTh: string;
    ctaEn: string;
  }[] = [
    {
      key: 'dna',
      icon: Activity,
      titleTh: 'Trap DNA & Weak-Spot Radar',
      titleEn: 'Trap DNA & Weak-Spot Radar',
      descTh: 'วินิจฉัยรูปแบบคำลวงที่พลาดซ้ำ แยกตามสนามสอบ และเปิดชุดกู้ชีพ 3 นาที',
      descEn: 'Diagnose recurring confusion patterns, exam breakdowns, and a 3-minute rescue drill.',
      ctaTh: 'เปิดเรดาร์วินิจฉัย',
      ctaEn: 'Open DNA Radar',
    },
    {
      key: 'xray',
      icon: FileText,
      titleTh: 'Passage X-Ray',
      titleEn: 'Passage X-Ray',
      descTh: 'อ่านย่อหน้าสไตล์ข้อสอบจริง พร้อมชั้นคำใบ้บริบท น้ำเสียง และตัวหลอกที่แตะตรวจได้',
      descEn: 'Exam-style passages with context clue layers, tone markers, and tap-to-inspect distractors.',
      ctaTh: 'เปิดห้องเอ็กซเรย์',
      ctaEn: 'Inspect Passages',
    },
    {
      key: 'collocation',
      icon: Layers,
      titleTh: 'Collocation & Nuance Lab',
      titleEn: 'Collocation & Nuance Lab',
      descTh: 'เทียบคู่คำที่คนไทยใช้ผิดบ่อย พร้อมแถบปรับระดับน้ำหนักความหมาย',
      descEn: 'Natural pairings, misuse contrasts, and an interactive intensity scale.',
      ctaTh: 'เปิดห้องแล็บคู่คำ',
      ctaEn: 'Open Nuance Lab',
    },
    {
      key: 'boss',
      icon: Swords,
      titleTh: 'Trap Boss Arena',
      titleEn: 'Trap Boss Arena',
      descTh: 'ด่านจับเวลาที่คัดคำพลาดก่อนหน้าขึ้นมาก่อน พร้อมตั๋ว Black-Gold Ticket เมื่อจบรอบ',
      descEn: 'Timed drill prioritizing missed vocabulary with a Black-Gold Ticket on completion.',
      ctaTh: 'เข้าสู่สนามบอส',
      ctaEn: 'Enter Boss Arena',
    },
    {
      key: 'custom',
      icon: Plus,
      titleTh: 'Custom Trap Deck',
      titleEn: 'Custom Trap Deck',
      descTh: 'วางคำศัพท์ที่พลาดจากชีท ตัดคำซ้ำอัตโนมัติ และเชื่อมกับคลังคำเดิมอย่างปลอดภัย',
      descEn: 'Paste exam misses, deduplicate case-insensitively, and link to matching catalog items.',
      ctaTh: 'จัดการเด็คส่วนตัว',
      ctaEn: 'Manage Custom Deck',
    },
  ];

  const bossAccuracy = bossTotal > 0 ? Math.round((bossCorrect / bossTotal) * 100) : 0;

  return (
    <div className="min-h-screen bg-paper text-ink overflow-x-clip">
      <header className="sticky top-0 z-30 bg-paper/92 backdrop-blur-md border-b border-line">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="btn-secondary h-8 px-3 rounded-full text-xs font-medium inline-flex items-center gap-1.5 shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{lang === 'th' ? 'กลับหน้า Curio' : 'Back to Curio'}</span>
            </Link>
            <div className="hidden sm:flex items-baseline gap-2 min-w-0">
              <span className="font-editorial text-[22px] leading-none text-ink">Curio Pro</span>
              <span className="text-xs text-ink-secondary truncate">Intelligence Lab</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex items-center gap-1 h-8 px-2.5 rounded-full bg-surface border border-line text-xs font-medium">
              <Flame className="w-3.5 h-3.5 text-accent" />
              <span className="tabular-nums">{streak}</span>
            </div>

            <button
              type="button"
              onClick={() => setAccent((a) => (a === 'us' ? 'uk' : 'us'))}
              className="h-8 px-2.5 rounded-full bg-surface border border-line text-xs font-semibold text-ink-secondary hover:text-ink cursor-pointer"
            >
              {accent.toUpperCase()}
            </button>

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

      <main className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10">
        {/* HERO SECTION */}
        <section className="curio-panel rounded-[24px] p-6 sm:p-10 lg:p-12 space-y-6">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-accent-ink">
              CURIO PRO • THE VOCABULARY INTELLIGENCE LAB
            </p>
            <h1 className="font-editorial text-balance text-[36px] sm:text-[56px] leading-[1.05] text-ink">
              {lang === 'th' ? 'รู้ทันคำลวง จำคำได้แม่น' : 'Know your traps. Master your words.'}
            </h1>
          </div>

          <p className="text-[15px] sm:text-[16px] text-ink-secondary max-w-2xl leading-relaxed">
            {lang === 'th'
              ? 'เข้าใจความต่าง และเปลี่ยนจุดพลาดให้เป็นจุดแข็ง ด้วยการฝึกคำในบริบทข้อสอบ'
              : 'A focused learning space for vocabulary precision, contextual reading, and exam readiness.'}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => jumpToLab('dna', true)}
              className="btn-primary px-6 py-3 rounded-xl text-[14px] font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <Activity className="w-4 h-4 text-accent-soft" />
              <span>{lang === 'th' ? 'เริ่มวิเคราะห์จุดอ่อน' : 'Start your diagnostic'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <Link
              href="/"
              className="btn-secondary px-5 py-3 rounded-xl text-[14px] font-medium inline-flex items-center gap-2"
            >
              <Compass className="w-4 h-4 text-ink-secondary" />
              <span>{lang === 'th' ? 'สำรวจคำศัพท์หลัก' : 'Open Word Explorer'}</span>
            </Link>
          </div>
        </section>

        {/* DIAGNOSTIC OVERVIEW */}
        <section ref={dnaSectionRef} aria-labelledby="diagnostic-heading" className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-accent-ink">
                {lang === 'th' ? 'ภาพรวมจากการบันทึกจริง' : 'Diagnostic Overview'}
              </p>
              <h2 id="diagnostic-heading" className="font-editorial text-[32px] leading-tight text-ink">
                {lang === 'th' ? 'สถิติและจุดอ่อนจากประวัติการเรียน' : 'Real Learning Diagnostics'}
              </h2>
            </div>

            <div className="inline-flex p-1 rounded-[12px] bg-surface-muted border border-line">
              {(['TGAT1', 'A-Level', 'TOEIC'] as ExamTrack[]).map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => setSelectedExam(ex)}
                  className={`px-3 py-1.5 rounded-[9px] text-xs font-semibold cursor-pointer transition ${
                    selectedExam === ex
                      ? 'bg-surface text-ink shadow-xs'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>

          {loadingWords ? (
            <Skeleton label={lang === 'th' ? 'กำลังโหลด' : 'Loading'} />
          ) : loadError ? (
            <div className="rounded-[20px] bg-[#F8ECEA] border border-[#E6C7C3] p-5 text-sm text-[#7D3A34]">
              {loadError}
            </div>
          ) : diagnostic.totalAnswers === 0 ? (
            <div className="curio-panel rounded-[20px] p-8 text-center space-y-3">
              <p className="text-[16px] font-semibold text-ink">
                {lang === 'th' ? 'ยังไม่มีประวัติการตอบคำถามที่บันทึกไว้' : 'No recorded answers yet'}
              </p>
              <p className="text-[14px] text-ink-secondary max-w-lg mx-auto">
                {lang === 'th'
                  ? 'เริ่มทำควิซในหน้า Curio หรือเข้าสู่ Trap Boss Arena เพื่อสะสมข้อมูลจริงก่อนสร้างเรดาร์จุดอ่อน'
                  : 'Complete questions in Curio Quiz or Trap Boss Arena to generate real diagnostics. No scores are fabricated.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <Link href="/" className="btn-secondary px-4 py-2.5 rounded-xl text-xs font-medium">
                  {lang === 'th' ? 'ไปทำควิซที่หน้าหลัก' : 'Go to Main Quiz'}
                </Link>
                <button
                  type="button"
                  onClick={() => jumpToLab('boss')}
                  className="btn-primary px-4 py-2.5 rounded-xl text-xs font-medium cursor-pointer"
                >
                  {lang === 'th' ? 'ลอง Trap Boss Arena' : 'Launch Boss Arena'}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <div className="curio-card rounded-[18px] p-4">
                  <div className="text-xs text-ink-secondary">
                    {lang === 'th' ? 'คำตอบที่บันทึกทั้งหมด' : 'Recorded Answers'}
                  </div>
                  <div className="font-editorial text-[34px] leading-tight tabular-nums mt-1">
                    {diagnostic.totalAnswers}
                  </div>
                </div>
                <div className="curio-card rounded-[18px] p-4">
                  <div className="text-xs text-ink-secondary">
                    {lang === 'th' ? 'ตอบถูก' : 'Correct'}
                  </div>
                  <div className="font-editorial text-[34px] leading-tight text-[#648B73] tabular-nums mt-1">
                    {diagnostic.correctAnswers}
                  </div>
                </div>
                <div className="curio-card rounded-[18px] p-4">
                  <div className="text-xs text-ink-secondary">
                    {lang === 'th' ? 'ตอบผิด' : 'Incorrect'}
                  </div>
                  <div className="font-editorial text-[34px] leading-tight text-[#C47E66] tabular-nums mt-1">
                    {diagnostic.incorrectAnswers}
                  </div>
                </div>
                <div className="curio-card rounded-[18px] p-4">
                  <div className="text-xs text-ink-secondary">
                    {lang === 'th' ? 'ความแม่นยำรวม' : 'Accuracy'}
                  </div>
                  <div className="font-editorial text-[34px] leading-tight text-accent tabular-nums mt-1">
                    {diagnostic.accuracy}%
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-6 curio-panel rounded-[20px] p-5 space-y-4">
                  <h3 className="text-[15px] font-semibold text-ink">
                    {lang === 'th' ? 'แยกตามสนามสอบ (จากประวัติควิซ)' : 'Exam-Track Breakdown'}
                  </h3>
                  <div className="space-y-3">
                    {diagnostic.byExam.map((row) => (
                      <div key={row.exam} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-ink">{row.exam}</span>
                          <span className="text-ink-secondary tabular-nums">
                            {row.total > 0
                              ? `${row.correct}/${row.total} (${row.accuracy}%)`
                              : lang === 'th'
                              ? 'ยังไม่มีข้อมูล'
                              : 'No records'}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-surface-muted overflow-hidden">
                          <div
                            className="h-full bg-[#648B73]"
                            style={{ width: `${row.total > 0 ? row.accuracy : 0}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-6 curio-panel rounded-[20px] p-5 space-y-3">
                  <h3 className="text-[15px] font-semibold text-ink">
                    {lang === 'th' ? 'คำที่พลาดบ่อยที่สุด' : 'Most Frequently Missed Words'}
                  </h3>
                  {diagnostic.topMissed.length === 0 ? (
                    <p className="text-xs text-ink-secondary">
                      {lang === 'th' ? 'ยังไม่พบคำที่ตอบผิดในประวัติ' : 'No missed words recorded.'}
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {diagnostic.topMissed.map((m) => (
                        <span
                          key={m.word}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F8EDE8] border border-[#E5C6B8] text-xs text-[#83422D]"
                        >
                          <span className="font-editorial text-[15px]">{m.word}</span>
                          <span className="font-mono text-xs">×{m.misses}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {!diagnostic.hasEnoughData && (
                <div className="rounded-2xl bg-[#FBF2DC] border border-[#E6D19E] px-4 py-3 text-xs text-[#6B4D27]">
                  {lang === 'th'
                    ? `ข้อมูลยังมีน้อย (${diagnostic.totalAnswers}/5 คำตอบ) — ระบบจึงยังไม่สรุปรูปแบบจุดอ่อนขั้นสูงจนกว่าจะมีอย่างน้อย 5 คำตอบ`
                    : `Limited data (${diagnostic.totalAnswers}/5 answers). Recurring trap conclusions unlock once at least 5 answers are recorded.`}
                </div>
              )}
            </div>
          )}
        </section>

        {/* FIVE LABORATORY CARDS */}
        <section aria-labelledby="labs-heading" className="space-y-5">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-ink-secondary">
              {lang === 'th' ? 'ห้องปฏิบัติการ 5 โมดูล' : 'Five Intelligence Labs'}
            </p>
            <h2 id="labs-heading" className="font-editorial text-[32px] leading-tight text-ink">
              {lang === 'th' ? 'เลือกพื้นที่ฝึกเฉพาะทาง' : 'Choose a Specialized Lab'}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {labs.map((lab) => {
              const Icon = lab.icon;
              const isSelected = activeLab === lab.key;
              return (
                <article
                  key={lab.key}
                  className={`rounded-[20px] border p-5 flex flex-col justify-between gap-4 transition ${
                    isSelected
                      ? 'bg-surface border-ink shadow-[0_8px_24px_-16px_rgba(33,29,26,0.22)]'
                      : 'curio-card hover:border-line-strong'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="w-9 h-9 rounded-[12px] bg-accent-soft text-[#6B4D27] flex items-center justify-center">
                      <Icon className="w-4 h-4" />
                    </div>
                    <h3 className="text-[17px] font-semibold text-ink">
                      {lang === 'th' ? lab.titleTh : lab.titleEn}
                    </h3>
                    <p className="text-[13px] text-ink-secondary leading-relaxed">
                      {lang === 'th' ? lab.descTh : lab.descEn}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => jumpToLab(lab.key, false)}
                    className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                      isSelected ? 'btn-primary' : 'btn-secondary'
                    }`}
                  >
                    <span>{lang === 'th' ? lab.ctaTh : lab.ctaEn}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </article>
              );
            })}
          </div>
        </section>

        {/* ACTIVE LABORATORY WORKSPACE */}
        <section className="curio-panel rounded-[24px] p-6 sm:p-8 lg:p-10 space-y-6">
          {/* LAB 1: TRAP DNA & 3-MINUTE RESCUE DECK */}
          {activeLab === 'dna' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-accent-ink">
                    Lab 01 • Trap DNA
                  </span>
                  <h3 className="font-editorial text-[30px] leading-tight text-ink">
                    {lang === 'th' ? 'รูปแบบความสับสน & ชุดกู้ชีพ 3 นาที' : 'Confusion Patterns & Rescue Deck'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={startRescueDrill}
                  disabled={diagnostic.rescueDeck.length === 0}
                  className="btn-primary px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Swords className="w-3.5 h-3.5 text-accent-soft" />
                  <span>
                    {lang === 'th'
                      ? `เริ่มชุดกู้ชีพ (${diagnostic.rescueDeck.length} คำ)`
                      : `Launch Rescue Deck (${diagnostic.rescueDeck.length})`}
                  </span>
                </button>
              </div>

              {!diagnostic.hasEnoughData ? (
                <div className="rounded-2xl bg-paper border border-line p-5 text-sm text-ink-secondary">
                  {diagnostic.totalAnswers === 0
                    ? lang === 'th'
                      ? 'ยังไม่มีคำที่พลาดในระบบ ลองทำควิซหรือเด็คกู้ชีพแรกเพื่อเริ่มต้น'
                      : 'First-practice state: no recorded mistakes yet. Try a quiz session first.'
                    : lang === 'th'
                    ? `มีข้อมูล ${diagnostic.totalAnswers} คำตอบ (ต้องการอย่างน้อย 5 คำตอบเพื่อสรุปแพตเทิร์นจุดอ่อน)`
                    : `${diagnostic.totalAnswers} answers recorded so far. At least 5 are required before inferring recurring patterns.`}
                </div>
              ) : diagnostic.patterns.length === 0 ? (
                <div className="rounded-2xl bg-[#EAF3ED] border border-[#C6DDD0] p-5 text-sm text-[#355A44]">
                  {lang === 'th'
                    ? 'ยังไม่พบแพตเทิร์นการพลาดซ้ำที่ชัดเจนจากข้อมูลปัจจุบัน'
                    : 'No recurring multi-word confusion pattern detected from current records.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {diagnostic.patterns.map((p) => (
                    <div key={p.id} className="rounded-2xl bg-paper border border-line p-4 space-y-1">
                      <div className="text-sm font-semibold text-ink">
                        {lang === 'th' ? p.labelTh : p.labelEn}
                      </div>
                      <p className="text-xs text-ink-secondary">
                        {lang === 'th' ? p.evidenceTh : p.evidenceEn}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {rescueActive && currentRescueWord && (
                <div className="rounded-2xl bg-surface border border-line-strong p-5 space-y-4">
                  <div className="flex items-center justify-between text-xs text-ink-secondary">
                    <span>
                      Rescue {rescueIdx + 1}/{diagnostic.rescueDeck.length} • {currentRescueWord.exam}
                    </span>
                    <span className="tabular-nums">
                      {lang === 'th' ? 'ถูก' : 'Score'}: {rescueScore}
                    </span>
                  </div>
                  <p className="font-editorial text-[24px] leading-snug">
                    {currentRescueWord.cloze.sentence}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {currentRescueWord.cloze.options.map((opt, i) => {
                      const done = rescuePicked !== null;
                      const isRight = i === currentRescueWord.cloze.answer_index;
                      const isChosen = rescuePicked === i;
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={done}
                          onClick={() => answerRescueDrill(i)}
                          className={`p-3.5 rounded-xl border text-left text-sm cursor-pointer ${
                            done && isRight
                              ? 'bg-[#EAF3ED] border-[#648B73] text-[#234330] font-medium'
                              : done && isChosen && !isRight
                              ? 'bg-[#F8ECEA] border-[#BB6C65] text-[#7D3A34]'
                              : 'btn-secondary'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {rescuePicked !== null && (
                    <div className="flex items-center justify-between gap-3 pt-2 border-t border-line">
                      <p className="text-xs text-ink-secondary">
                        {lang === 'th'
                          ? currentRescueWord.cloze.explanation_th
                          : currentRescueWord.cloze.explanation_en}
                      </p>
                      <button
                        type="button"
                        onClick={nextRescueDrill}
                        className="btn-primary px-4 py-2 rounded-xl text-xs font-semibold shrink-0 cursor-pointer"
                      >
                        {rescueIdx + 1 >= diagnostic.rescueDeck.length
                          ? lang === 'th'
                            ? 'จบรอบกู้ชีพ'
                            : 'Finish'
                          : lang === 'th'
                          ? 'คำถัดไป'
                          : 'Next'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* LAB 2: PASSAGE X-RAY */}
          {activeLab === 'xray' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-accent-ink">
                    Lab 02 • Passage X-Ray
                  </span>
                  <h3 className="font-editorial text-[30px] leading-tight text-ink">
                    {lang === 'th' ? activePassage.titleTh : activePassage.titleEn}
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {PASSAGES.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setPassageId(p.id);
                        setSelectedSpanId(null);
                      }}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                        passageId === p.id ? 'btn-primary' : 'btn-secondary'
                      }`}
                    >
                      {p.exam}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setShowClues((v) => !v)}
                  className={`px-3 py-1.5 rounded-full border cursor-pointer ${
                    showClues
                      ? 'bg-accent-soft border-[#D8BE95] text-[#6B4D27] font-medium'
                      : 'btn-secondary'
                  }`}
                >
                  {lang === 'th' ? 'คำใบ้บริบท' : 'Context Clues'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowTone((v) => !v)}
                  className={`px-3 py-1.5 rounded-full border cursor-pointer ${
                    showTone
                      ? 'bg-[#EAF3ED] border-[#C6DDD0] text-[#355A44] font-medium'
                      : 'btn-secondary'
                  }`}
                >
                  {lang === 'th' ? 'น้ำเสียงผู้เขียน' : 'Author Tone'}:{' '}
                  {lang === 'th' ? activePassage.toneLabelTh : activePassage.toneLabelEn}
                </button>
              </div>

              <div className="rounded-[20px] bg-paper border border-line p-6 font-editorial text-[23px] sm:text-[26px] leading-[1.75]">
                {activePassage.spans.map((span) => {
                  if (span.kind === 'plain') return <span key={span.id}>{span.text}</span>;
                  const highlighted =
                    (span.kind === 'clue' && showClues) || (span.kind === 'tone' && showTone);
                  const cls =
                    span.kind === 'clue'
                      ? highlighted
                        ? 'bg-accent-soft text-[#6B4D27] border-b-2 border-accent'
                        : ''
                      : highlighted
                      ? 'bg-[#EAF3ED] text-[#355A44] border-b-2 border-[#648B73]'
                      : '';
                  return (
                    <button
                      key={span.id}
                      type="button"
                      onClick={() => {
                        setSelectedSpanId(span.id);
                        speakText(span.text, accent);
                      }}
                      className={`inline-span-btn px-1 rounded-md cursor-pointer transition ${cls}`}
                    >
                      {span.text}
                    </button>
                  );
                })}
              </div>

              {activeSpan && activeSpan.kind !== 'plain' && (
                <div className="rounded-2xl bg-surface border border-line p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1 text-sm">
                    <div className="font-semibold text-ink">{activeSpan.text}</div>
                    <p className="text-xs text-ink-secondary">
                      {lang === 'th' ? activeSpan.noteTh : activeSpan.noteEn}
                    </p>
                    {activeSpan.distractor && (
                      <p className="text-xs text-[#83422D]">
                        {lang === 'th' ? 'ตัวหลอกที่มักสลับ: ' : 'Distractor: '}
                        <b>{activeSpan.distractor}</b> — {activeSpan.distractorTh}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => speakText(activeSpan.text, accent)}
                    className="btn-secondary px-3 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-accent" />
                    <span>{accent.toUpperCase()}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* LAB 3: COLLOCATION & NUANCE LAB */}
          {activeLab === 'collocation' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-accent-ink">
                    Lab 03 • Collocation & Nuance
                  </span>
                  <h3 className="font-editorial text-[30px] leading-tight text-ink">
                    {lang === 'th' ? 'คู่คำธรรมชาติ & ระดับน้ำหนักความหมาย' : 'Natural Pairings & Intensity'}
                  </h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  {COLLOCATIONS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setCollocationId(c.id);
                        setNuanceLevel(2);
                      }}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                        collocationId === c.id ? 'btn-primary' : 'btn-secondary'
                      }`}
                    >
                      {c.baseWord}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-2xl bg-[#EAF3ED]/60 border border-[#C6DDD0] p-5 space-y-1.5">
                  <div className="text-xs font-semibold text-[#355A44]">
                    {lang === 'th' ? 'คู่คำที่เป็นธรรมชาติ' : 'Natural Collocation'}
                  </div>
                  <div className="font-editorial text-[26px] text-ink">
                    {activeCollocation.naturalPair}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#F8ECEA]/70 border border-[#E6C7C3] p-5 space-y-1.5">
                  <div className="text-xs font-semibold text-[#7D3A34]">
                    {lang === 'th' ? 'รูปแบบที่มักใช้ผิด' : 'Common Misuse'}
                  </div>
                  <div className="font-editorial text-[26px] line-through text-[#7D3A34]">
                    {activeCollocation.misusePair}
                  </div>
                </div>
              </div>

              <p className="text-sm text-ink-secondary">
                {lang === 'th'
                  ? activeCollocation.explanationTh
                  : activeCollocation.explanationEn}
              </p>

              <div className="rounded-2xl bg-paper border border-line p-5 space-y-4">
                <div className="flex items-center justify-between text-xs font-semibold text-ink">
                  <span>{lang === 'th' ? 'สเกลระดับความแรง (1–3)' : 'Intensity Scale (1–3)'}</span>
                  <span className="tabular-nums text-accent">Level {nuanceLevel} / 3</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={1}
                  value={nuanceLevel}
                  onChange={(e) => setNuanceLevel(Number(e.target.value))}
                  aria-label="Nuance intensity scale"
                  className="w-full accent-ink cursor-pointer"
                />
                <div className="grid grid-cols-3 gap-2.5">
                  {activeCollocation.nuanceScale.map((step) => (
                    <button
                      key={step.level}
                      type="button"
                      onClick={() => {
                        setNuanceLevel(step.level);
                        speakText(step.word, accent);
                      }}
                      className={`rounded-xl p-3 text-left border cursor-pointer ${
                        step.level === nuanceLevel
                          ? 'bg-surface border-ink'
                          : 'bg-surface/60 border-line'
                      }`}
                    >
                      <div className="font-editorial text-[19px] text-ink">{step.word}</div>
                      <div className="text-xs text-ink-secondary">{step.thai}</div>
                    </button>
                  ))}
                </div>
                <p className="text-xs text-[#4C443C]">
                  <b>{activeNuance.word}:</b>{' '}
                  {lang === 'th' ? activeNuance.noteTh : activeNuance.noteEn}
                </p>
              </div>
            </div>
          )}

          {/* LAB 4: TRAP BOSS ARENA + BLACK-GOLD TICKET */}
          {activeLab === 'boss' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-accent-ink">
                    Lab 04 • Trap Boss Arena
                  </span>
                  <h3 className="font-editorial text-[30px] leading-tight text-ink">
                    {lang === 'th' ? 'ด่านจับเวลาคำลวง & Black-Gold Ticket' : 'Timed Boss Arena & Black-Gold Ticket'}
                  </h3>
                </div>
                {bossRunning && (
                  <div className="flex items-center gap-2">
                    <span className="px-3 py-1.5 rounded-full bg-[#F8ECEA] border border-[#E6C7C3] text-xs font-semibold text-[#7D3A34] tabular-nums">
                      {bossTimeLeft}s
                    </span>
                    <button
                      type="button"
                      onClick={finishBossEarly}
                      className="btn-secondary px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer"
                    >
                      {lang === 'th' ? 'จบรอบ' : 'Finish'}
                    </button>
                  </div>
                )}
              </div>

              {bossFinished ? (
                <div className="max-w-md mx-auto rounded-[24px] bg-ink text-surface border border-accent overflow-hidden">
                  <div className="px-6 py-4 border-b border-accent/40 flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-xs font-semibold text-accent-soft">
                      <Ticket className="w-4 h-4 text-accent" />
                      Black-Gold Ticket
                    </span>
                    <span className="text-xs font-mono text-accent">{bossTicketSerial}</span>
                  </div>
                  <div className="p-7 text-center space-y-4">
                    <div className="font-editorial text-[60px] leading-none text-accent-soft tabular-nums">
                      {bossCorrect} / {bossTotal}
                    </div>
                    <p className="text-xs text-line-strong">
                      {lang === 'th' ? `ความแม่นยำรอบนี้ ${bossAccuracy}%` : `Session accuracy: ${bossAccuracy}%`}
                    </p>
                    <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                      <button
                        type="button"
                        onClick={copyBossTicket}
                        className="px-4 py-2.5 rounded-xl bg-accent-soft text-ink text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedTicket ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>
                          {copiedTicket
                            ? lang === 'th'
                              ? 'คัดลอกตั๋วแล้ว'
                              : 'Copied'
                            : lang === 'th'
                            ? 'คัดลอกตั๋ว Black-Gold'
                            : 'Copy Ticket'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={startBossArena}
                        className="px-4 py-2.5 rounded-xl border border-accent/60 text-accent-soft text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{lang === 'th' ? 'ท้าดวลอีกครั้ง' : 'Play Again'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : bossRunning && currentBossWord ? (
                <div className="rounded-[20px] bg-paper border border-line p-6 space-y-5">
                  <div className="flex items-center justify-between text-xs text-ink-secondary">
                    <span>
                      {lang === 'th' ? 'คำอธิบาย:' : 'Meaning:'} <b>{currentBossWord.thai}</b>
                    </span>
                    <span className="tabular-nums">
                      {bossCorrect}/{bossTotal}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {bossOptions.map((opt) => {
                      const answered = bossPicked !== null;
                      const isRight = opt === currentBossWord.word;
                      const isChosen = bossPicked === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={answered}
                          onClick={() => answerBoss(opt)}
                          className={`p-4 rounded-xl border text-left font-editorial text-[22px] cursor-pointer ${
                            answered && isRight
                              ? 'bg-[#EAF3ED] border-[#648B73] text-[#234330]'
                              : answered && isChosen && !isRight
                              ? 'bg-[#F8ECEA] border-[#BB6C65] text-[#7D3A34]'
                              : 'btn-secondary'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {bossPicked !== null && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={nextBossQuestion}
                        className="btn-primary px-5 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
                      >
                        {lang === 'th' ? 'คำถัดไป →' : 'Next →'}
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-[20px] bg-paper border border-line p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-ink">
                      {lang === 'th'
                        ? `พร้อมลุย ${BOSS_DURATION} วินาที (จัดลำดับคำที่เคยพลาดขึ้นก่อน)`
                        : `${BOSS_DURATION}-second sprint prioritizing previously missed words`}
                    </p>
                    <p className="text-xs text-ink-secondary">
                      {lang === 'th'
                        ? `คำที่จัดลำดับไว้: ${diagnostic.rescueDeck.length} คำจากประวัติจริง`
                        : `${diagnostic.rescueDeck.length} prioritized words from real history`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={startBossArena}
                    disabled={bossPool.length === 0}
                    className="btn-primary px-5 py-3 rounded-xl text-xs font-semibold cursor-pointer shrink-0"
                  >
                    {lang === 'th' ? 'เริ่มด่านบอส' : 'Start Boss Arena'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* LAB 5: CUSTOM TRAP DECK */}
          {activeLab === 'custom' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-accent-ink">
                    Lab 05 • Custom Trap Deck
                  </span>
                  <h3 className="font-editorial text-[30px] leading-tight text-ink">
                    {lang === 'th' ? 'เด็คคำลวงส่วนตัว (ตัดคำซ้ำอัตโนมัติ)' : 'Custom Trap Deck'}
                  </h3>
                </div>
                {vaultIds.length > 0 && (
                  <button
                    type="button"
                    onClick={handleImportVaultIntoCustom}
                    className="btn-secondary px-3.5 py-2 rounded-xl text-xs font-medium cursor-pointer"
                  >
                    {lang === 'th'
                      ? `นำเข้าจาก Vault (${vaultIds.length})`
                      : `Import from Vault (${vaultIds.length})`}
                  </button>
                )}
              </div>

              <div className="space-y-3">
                <textarea
                  rows={3}
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                  placeholder={
                    lang === 'th'
                      ? 'วางคำศัพท์ที่พลาดจากชีท (คั่นด้วยบรรทัดหรือจุลภาค) เช่น:\nreluctant - ไม่เต็มใจ\ncompliant - ปฏิบัติตามกฎ'
                      : 'Paste missed exam words (one per line or comma-separated):\nreluctant - hesitant\ncompliant - following rules'
                  }
                  className="w-full rounded-2xl bg-surface border border-line-strong p-4 text-sm text-ink focus:outline-none focus:border-ink"
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-ink-secondary">
                    {importNotice ??
                      (lang === 'th'
                        ? `บันทึกใน ${CUSTOM_DECK_KEY} แยกจาก Progress.cards เดิม`
                        : `Stored in ${CUSTOM_DECK_KEY} without altering Progress.cards.`)}
                  </span>
                  <button
                    type="button"
                    onClick={handleImportCustom}
                    disabled={!customInput.trim() || isSubmittingImport}
                    className="btn-primary px-5 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    {lang === 'th' ? 'นำเข้าเด็ค' : 'Import Deck'}
                  </button>
                </div>
              </div>

              {customDeck.length === 0 ? (
                <p className="text-sm text-ink-secondary">
                  {lang === 'th' ? 'ยังไม่มีคำในเด็คส่วนตัว' : 'No custom trap items yet.'}
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {customDeck.map((item) => {
                    const matched =
                      item.matchedVocabId
                        ? words.find((w) => w.id === item.matchedVocabId)
                        : findMatchingVocab(item.word, words);
                    const mastered = item.reviewStage >= REVIEW_INTERVALS.length;

                    return (
                      <div
                        key={item.id}
                        className="curio-card rounded-[18px] p-4 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-accent-soft text-[#6B4D27]">
                              {matched ? `${matched.exam} • Matched` : `Custom • ${item.source}`}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteCustomItem(item.id)}
                              className="text-ink-secondary hover:text-[#BB6C65] cursor-pointer"
                              aria-label={`Remove ${item.word}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="font-editorial text-[24px] text-ink">{item.word}</div>
                          {item.note && <p className="text-xs text-ink-secondary">{item.note}</p>}
                          <p className="text-xs text-ink-secondary tabular-nums">
                            {mastered
                              ? lang === 'th'
                                ? 'ทบทวนครบขั้นแล้ว'
                                : 'Completed review cycle'
                              : `${lang === 'th' ? 'กำหนดทวน' : 'Due'}: ${item.due || localDayKey(1)}`}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-line">
                          {!mastered && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleReviewCustomItem(item.id, true)}
                                className="px-3 py-1.5 rounded-lg bg-[#EAF3ED] text-[#355A44] text-xs font-medium cursor-pointer"
                              >
                                {lang === 'th' ? 'จำได้' : 'Got it'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleReviewCustomItem(item.id, false)}
                                className="px-3 py-1.5 rounded-lg bg-[#F8ECEA] text-[#7D3A34] text-xs font-medium cursor-pointer"
                              >
                                {lang === 'th' ? 'ทวนใหม่' : 'Retry'}
                              </button>
                            </>
                          )}
                          {matched && (
                            <Link
                              href={`/?exam=${encodeURIComponent(matched.exam)}`}
                              className="ml-auto text-xs font-medium text-[#6B4D27] hover:underline"
                            >
                              {lang === 'th' ? 'เปิดในคลังหลัก →' : 'Open in Curio →'}
                            </Link>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary pt-2">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#648B73]" />
            {lang === 'th'
              ? 'Curio Pro ยังไม่เปิดรับชำระเงิน • ข้อมูลการเรียนเก็บในเครื่องของคุณ'
              : 'Curio Pro payments are not open yet • Local learning records preserved.'}
          </span>
          <span className="font-mono text-xs text-ink-secondary">
            {VAULT_KEY} • {PROGRESS_KEY} • {QUIZ_LOGS_KEY}
          </span>
        </footer>
      </main>
    </div>
  );
}