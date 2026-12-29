'use client';

import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import { filterByUrgencyPack, type UrgencyPackKey } from '@/lib/curio-growth';
import { GrowthHubBar, StoryTicketButton } from '@/components/GrowthHubBar';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { createBrowserClient } from '@supabase/ssr';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Bookmark,
  BookOpen,
  Brain,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Copy,
  Download,
  Eye,
  EyeOff,
  Flame,
  Layers,
  Lock,
  Repeat2,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Swords,
  Ticket,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import {
  appendQuizLogs,
  PROGRESS_KEY,
  type ExamTrack,
  type Progress,
  type QuizLog,
  type RelationKey,
  type ReviewCard,
  type VocabItem,
  type WordNode,
} from '@/lib/curio-pro';

type LangMode = 'th' | 'en';
type AccentMode = 'us' | 'uk';
type StudyMode = 'cozy' | 'sprint';
type TabKey = 'map' | 'quiz' | 'revenge' | 'vault';
type CardLens = 'traps' | 'roots' | 'cloze';
type VaultSubTab = 'collection' | 'saved';
type StampTier = 'none' | 'bronze' | 'emerald' | 'gold';
type StatusFilter = 'all' | 'unstarted' | 'review' | 'mastered';

const EXAMS: { key: ExamTrack; label: string; subTh: string; subEn: string }[] = [
  { key: 'TGAT1', label: 'TGAT1', subTh: 'ศัพท์ลวงและสำนวนออกบ่อย', subEn: 'Core traps & phrasal verbs' },
  { key: 'A-Level', label: 'A-Level', subTh: 'น้ำเสียงและการอ่านเชิงลึก', subEn: 'Author tone & deep reading' },
  { key: 'TOEIC', label: 'TOEIC', subTh: 'ศัพท์การทำงานและ Part 5', subEn: 'Workplace & Part 5 pairs' },
];

const PRO_PREVIEWS: Record<ExamTrack, string[]> = {
  TGAT1: ['consequence', 'assume', 'accommodate', 'put off', 'frustrated', 'relevant', 'overcome'],
  'A-Level': ['indifferent', 'ambivalent', 'indignant', 'merely', 'alleviate', 'unprecedented', 'surge'],
  TOEIC: ['satisfactory', 'complimentary', 'remind', 'raise', 'eligible', 'reimburse', 'compliant'],
};

const RELATION_STYLE: Record<
  RelationKey,
  {
    labelTh: string;
    labelEn: string;
    symbol: string;
    stroke: string;
    pill: string;
    border: string;
    bg: string;
    backBg: string;
    hintTh: string;
    hintEn: string;
  }
> = {
  synonym: {
    labelTh: 'คำพ้อง',
    labelEn: 'Synonym',
    symbol: '≈',
    stroke: 'var(--success)',
    pill: 'bg-success-soft text-success-ink',
    border: 'border-success-border',
    bg: 'bg-surface',
    backBg: 'bg-[#2E4A39] text-[#FFFEFA]',
    hintTh: 'ความหมายใกล้เคียงกัน ใช้เทียบระดับภาษาและบริบท',
    hintEn: 'Close in meaning—watch tone and collocation.',
  },
  family: {
    labelTh: 'ตระกูลคำ',
    labelEn: 'Word Family',
    symbol: '+',
    stroke: 'var(--accent)',
    pill: 'bg-accent-soft text-accent-ink',
    border: 'border-accent-border',
    bg: 'bg-surface',
    backBg: 'bg-[#5A4226] text-[#FFFEFA]',
    hintTh: 'มาจากรากคำเดียวกัน ต่างกันที่หน้าที่คำ (Part of Speech)',
    hintEn: 'Same root family—check the part of speech.',
  },
  antonym: {
    labelTh: 'คำตรงข้าม',
    labelEn: 'Antonym',
    symbol: '≠',
    stroke: 'var(--error)',
    pill: 'bg-error-soft text-error-ink',
    border: 'border-error-border',
    bg: 'bg-surface',
    backBg: 'bg-[#6B332E] text-[#FFFEFA]',
    hintTh: 'ความหมายตรงข้ามชัดเจน มักเจอในข้อสอบจับน้ำเสียง',
    hintEn: 'Opposite meaning—common in contrast & tone clues.',
  },
  trap: {
    labelTh: 'คำลวง',
    labelEn: 'Trap Word',
    symbol: '!',
    stroke: 'var(--terracotta)',
    pill: 'bg-terracotta-soft text-terracotta-ink',
    border: 'border-terracotta-border',
    bg: 'bg-surface',
    backBg: 'bg-[#6F3826] text-[#FFFEFA]',
    hintTh: 'สะกดหรือออกเสียงใกล้เคียงมาก ข้อสอบมักนำมาลวงให้สลับ',
    hintEn: 'High-risk look-alike frequently used as an exam distractor.',
  },
};

const RELATION_ORDER: RelationKey[] = ['synonym', 'family', 'antonym', 'trap'];

const STAMP_META: Record<
  StampTier,
  {
    th: string;
    en: string;
    cardCls: string;
    badgeCls: string;
    sealCls: string;
  }
> = {
  none: {
    th: 'ยังไม่เริ่มฝึก',
    en: 'Unstarted',
    cardCls: 'bg-surface-muted/55 border-line text-ink-secondary',
    badgeCls: 'bg-surface-muted text-ink-secondary',
    sealCls: 'bg-paper text-ink-secondary/75 border-line-strong',
  },
  bronze: {
    th: 'ฝึกแล้ว',
    en: 'Practiced',
    cardCls: 'bg-surface border-line',
    badgeCls: 'bg-accent-soft text-accent-ink',
    sealCls: 'bg-accent-soft text-accent-ink border-accent-border',
  },
  emerald: {
    th: 'กำลังแม่นยำ',
    en: 'Improving',
    cardCls: 'bg-surface border-success-border',
    badgeCls: 'bg-success-soft text-success-ink',
    sealCls: 'bg-success-soft text-success-ink border-success-border',
  },
  gold: {
    th: 'จำได้แม่นแล้ว',
    en: 'Mastered',
    cardCls: 'bg-surface border-line-strong',
    badgeCls: 'bg-ink text-surface',
    sealCls: 'bg-ink text-surface border-ink',
  },
};

interface DiffSeg {
  text: string;
  diff: boolean;
}

function diffWords(a: string, b: string): [DiffSeg[], DiffSeg[]] {
  const la = a.toLowerCase();
  const lb = b.toLowerCase();
  const m = la.length;
  const n = lb.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = la[i] === lb[j] ? 1 + dp[i + 1][j + 1] : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const resA: DiffSeg[] = [];
  const resB: DiffSeg[] = [];
  const pushSeg = (arr: DiffSeg[], ch: string, diff: boolean) => {
    const last = arr[arr.length - 1];
    if (last && last.diff === diff) last.text += ch;
    else arr.push({ text: ch, diff });
  };

  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (la[i] === lb[j]) {
      pushSeg(resA, a[i], false);
      pushSeg(resB, b[j], false);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      pushSeg(resA, a[i], true);
      i++;
    } else {
      pushSeg(resB, b[j], true);
      j++;
    }
  }
  while (i < m) {
    pushSeg(resA, a[i], true);
    i++;
  }
  while (j < n) {
    pushSeg(resB, b[j], true);
    j++;
  }
  return [resA, resB];
}

const CURIOSITY_HOOKS: Record<string, { th: string; en: string }> = {
  reluctant: {
    th: 'ลองเดาก่อนเปิด: คำนี้แปลว่า "โล่งใจ" หรือ "ไม่เต็มใจ" กันแน่?',
    en: 'Quick check: Does this mean relieved, or hesitant?',
  },
  affect: {
    th: 'ถ้าจะบอกว่า "ส่งผลกระทบต่อคะแนน" ใช้ affect หรือ effect ดี?',
    en: 'Verb or noun? Would you use affect or effect here?',
  },
  persuade: {
    th: 'หลายคนสลับกับ pursue — ตัวไหนแปลว่า "โน้มน้าว" ตัวไหนแปลว่า "ไล่ตาม"?',
    en: 'Often mixed with pursue — which one means to convince?',
  },
  skeptical: {
    th: 'ในบทความ A-Level ถ้าน้ำเสียงผู้เขียนเป็น skeptical แปลว่า "เฉยเมย" หรือ "ไม่ปักใจเชื่อ"?',
    en: 'In reading tone questions: is skeptical apathetic or doubtful?',
  },
  cautious: {
    th: 'บทความที่ใช้คำว่า may / might บ่อย ๆ สะท้อนน้ำเสียงแบบไหน?',
    en: 'When a passage repeats "may" and "might", what tone is that?',
  },
  decline: {
    th: 'นอกจากแปลว่า "ลดลง" เวลาใช้คู่กับคำเชิญ (invitation) คำนี้แปลว่าอะไร?',
    en: 'Beyond "going down", what does decline mean with an invitation?',
  },
  economical: {
    th: 'เปลี่ยนมาใช้หลอดไฟ LED ที่ประหยัดไฟ ใช้ economic หรือ economical?',
    en: 'For saving money on utility bills: economic or economical?',
  },
  considerable: {
    th: 'คำนี้ใช้ชมว่า "นิสัยเกรงใจคนอื่น" หรือบอกว่า "มากพอสมควร"?',
    en: 'Does this describe a thoughtful person, or a large amount?',
  },
  acquire: {
    th: 'acquire / require / inquire หน้าตาคล้ายกันมาก — คำไหนแปลว่า "เข้าซื้อกิจการ"?',
    en: 'Acquire, require, inquire — which one means to buy a firm?',
  },
  indifferent: {
    th: 'จริงไหม? in- + different แปลว่า "ไม่แตกต่าง"? (กับดักระดับตำนาน)',
    en: 'True or false: does indifferent mean "not different"?',
  },
  complimentary: {
    th: 'complimentary (ตัว i) กับ complementary (ตัว e) — ตัวไหนแปลว่า "ฟรี"?',
    en: 'With an "i" or an "e" — which one means free of charge?',
  },
  compliant: {
    th: 'compliant กับ complaint ต่างกันแค่ตัวเดียว — ตัวไหนแปลว่า "ปฏิบัติตามกฎ"?',
    en: 'One letter apart from complaint — which means following the rules?',
  },
};

function getCuriosityHook(item: VocabItem, lang: LangMode): string {
  const custom = CURIOSITY_HOOKS[item.word.toLowerCase()];
  if (custom) return custom[lang];
  const trap = item.nodes.find((n) => n.relation === 'trap');
  if (trap) {
    return lang === 'th'
      ? `หยุดคิดสักครู่: "${item.word}" กับ "${trap.word}" หน้าตาคล้ายกัน แต่ต่างกันตรงไหน?`
      : `Pause for a moment: How does "${item.word}" differ from "${trap.word}"?`;
  }
  return lang === 'th'
    ? `ลองนึกความหมายของ "${item.word}" ในใจก่อน แล้วแตะเพื่อเปิดเฉลย`
    : `Picture the meaning of "${item.word}" first, then tap to reveal.`;
}

function ticketPersona(score: number, total: number, lang: LangMode) {
  const ratio = total > 0 ? score / total : 0;
  if (ratio >= 0.9) {
    return lang === 'th'
      ? { title: 'สายตาเฉียบแยกคำแฝด', sub: 'คำลวงระดับข้อสอบหลอกคุณแทบไม่ได้เลย' }
      : { title: 'Sharp-Eyed Curator', sub: 'Exam look-alikes barely stand a chance.' };
  }
  if (ratio >= 0.7) {
    return lang === 'th'
      ? { title: 'นักแกะรอยคำลวง', sub: 'จับทางได้แม่น เหลือเก็บรายละเอียดอีกนิดเดียว' }
      : { title: 'Trap-Word Detective', sub: 'Strong instincts—just a few subtle pairs left.' };
  }
  if (ratio >= 0.4) {
    return lang === 'th'
      ? { title: 'นักสำรวจขี้สงสัย', sub: 'เจอจุดที่ข้อสอบชอบหลอกแล้ว เก็บไปแก้มือต่อได้เลย' }
      : { title: 'Curious Explorer', sub: 'Spotted the tricky traps—ready for a quick rematch.' };
  }
  return lang === 'th'
    ? { title: 'มือใหม่สายเอ๊ะ (กำลังอัปเวล)', sub: 'พลาดวันนี้ดีกว่าพลาดในห้องสอบจริง' }
    : { title: 'Freshly Curious', sub: 'Better to catch these traps here than on test day.' };
}

function formatTicketDate(lang: LangMode) {
  const d = new Date();
  return d.toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawTopRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const SOLVED_KEY = 'curio_solved_v1';
const LARGE_TEXT_KEY = 'curio_large_text_v1';
const INTERVALS = [1, 3, 7, 14, 30];

type Status = 'due' | 'learning' | 'improving' | 'mastered';

const STATUS_LABEL: Record<Status, { th: string; en: string; cls: string }> = {
  due: { th: 'ถึงเวลาทบทวน', en: 'Review Due', cls: 'bg-warning-soft text-warning-ink' },
  learning: { th: 'กำลังเรียนรู้', en: 'Learning', cls: 'bg-surface-muted text-ink-secondary' },
  improving: { th: 'กำลังดีขึ้น', en: 'Improving', cls: 'bg-success-soft text-success-ink' },
  mastered: { th: 'จำได้แล้ว', en: 'Mastered', cls: 'bg-ink text-surface' },
};

function dayKey(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function statusOf(c: ReviewCard, today: string): Status {
  if (c.stage >= INTERVALS.length) return 'mastered';
  if (today && c.due <= today) return 'due';
  return c.stage === 0 ? 'learning' : 'improving';
}

function getStampTier(
  wordId: string,
  card: ReviewCard | undefined,
  today: string,
  solvedIds: string[]
): StampTier {
  if (card && statusOf(card, today) === 'mastered') return 'gold';
  if (card && card.stage >= 1) return 'emerald';
  if (solvedIds.includes(wordId) || (card && card.right > 0)) return 'bronze';
  return 'none';
}

function applyAnswer(p: Progress, id: string, correct: boolean): Progress {
  const today = dayKey();
  const days = p.days.includes(today) ? p.days : [...p.days, today].slice(-400);
  const old = p.cards[id];
  if (!correct) {
    const card = { stage: 0, due: dayKey(INTERVALS[0]), right: old?.right ?? 0, wrong: (old?.wrong ?? 0) + 1 };
    return { days, cards: { ...p.cards, [id]: card } };
  }
  if (!old || statusOf(old, today) !== 'due') return { ...p, days };
  const stage = old.stage + 1;
  const card = { ...old, stage, right: old.right + 1, due: stage >= INTERVALS.length ? '' : dayKey(INTERVALS[stage]) };
  return { days, cards: { ...p.cards, [id]: card } };
}

function streakOf(days: string[]) {
  let offset = days.includes(dayKey()) ? 0 : -1;
  let n = 0;
  while (days.includes(dayKey(offset))) {
    n++;
    offset--;
  }
  return n;
}

interface Question {
  kind: 'cloze' | 'toWord' | 'toThai';
  prompt: string;
  options: string[];
  answer: string;
}

function shuffle<T>(list: T[]) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function buildQuestion(w: VocabItem, card: ReviewCard, all: VocabItem[]): Question {
  let kind = (['cloze', 'toWord', 'toThai'] as const)[(card.right + card.wrong) % 3];
  const others = shuffle(all.filter((x) => x.id !== w.id));
  if (others.length === 0 && w.cloze?.options?.length) kind = 'cloze';
  if (kind === 'cloze' && w.cloze?.sentence) {
    return { kind, prompt: w.cloze.sentence, options: shuffle(w.cloze.options), answer: w.cloze.options[w.cloze.answer_index] };
  }
  const toThai = kind === 'toThai';
  const answer = toThai ? w.thai : w.word;
  const wrong = Array.from(new Set(others.map((x) => (toThai ? x.thai : x.word)))).filter((x) => x !== answer).slice(0, 3);
  return { kind: toThai ? 'toThai' : 'toWord', prompt: toThai ? w.word : w.thai, options: shuffle([answer, ...wrong]), answer };
}

interface Session {
  ids: string[];
  i: number;
  q: Question;
  picked: string | null;
  won: number;
  done: boolean;
}

interface SvgCurve {
  idx: number;
  d: string;
  color: string;
  active: boolean;
}

interface ConnectedWordsStageProps {
  word: VocabItem;
  lang: LangMode;
  speechSupported: boolean;
  speakingText: string | null;
  speakingPair: boolean;
  onSpeak: (text: string) => void;
  onSpeakPair: (a: string, b: string) => void;
}

const emptySubscribe = () => () => {};

function ConnectedWordsStage({
  word,
  lang,
  speechSupported,
  speakingText,
  speakingPair,
  onSpeak,
  onSpeakPair,
}: ConnectedWordsStageProps) {
  const nodes = useMemo(() => word.nodes ?? [], [word.nodes]);
  const trapNodes = useMemo(() => nodes.filter((n) => n.relation === 'trap'), [nodes]);
  const [trapIdx, setTrapIdx] = useState<number>(0);

  const defaultIdx = useMemo(() => {
    const trapI = nodes.findIndex((n) => n.relation === 'trap');
    return trapI >= 0 ? trapI : 0;
  }, [nodes]);

  const [mode, setMode] = useState<'explore' | 'sort'>('explore');
  const [activeIdx, setActiveIdx] = useState<number>(defaultIdx);
  const [flippedMap, setFlippedMap] = useState<Record<number, boolean>>({});

  const [sortOrder, setSortOrder] = useState<number[]>([]);
  const [sortSolved, setSortSolved] = useState<Record<number, boolean>>({});
  const [sortTargetIdx, setSortTargetIdx] = useState<number | null>(null);
  const [wrongGuess, setWrongGuess] = useState<RelationKey | null>(null);
  const [sortMistakes, setSortMistakes] = useState<number>(0);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const hubRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const [curves, setCurves] = useState<SvgCurve[]>([]);
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  const leftItems = useMemo(
    () =>
      nodes
        .map((node, idx) => ({ node, idx }))
        .filter(({ node }) => node.relation === 'synonym' || node.relation === 'family'),
    [nodes]
  );

  const rightItems = useMemo(
    () =>
      nodes
        .map((node, idx) => ({ node, idx }))
        .filter(({ node }) => node.relation === 'antonym' || node.relation === 'trap'),
    [nodes]
  );

  const recomputeCurves = useCallback(() => {
    const stageEl = stageRef.current;
    const hubEl = hubRef.current;
    if (!stageEl || !hubEl || mode !== 'explore') {
      setCurves([]);
      return;
    }

    const sRect = stageEl.getBoundingClientRect();
    setStageSize({ w: sRect.width, h: sRect.height });

    if (sRect.width < 600) {
      setCurves([]);
      return;
    }

    const hRect = hubEl.getBoundingClientRect();
    const hubCenterY = hRect.top - sRect.top + hRect.height / 2;
    const hubLeftX = hRect.left - sRect.left;
    const hubRightX = hRect.right - sRect.left;

    const nextCurves: SvgCurve[] = [];

    nodes.forEach((node, idx) => {
      const el = cardRefs.current[idx];
      if (!el) return;
      const cRect = el.getBoundingClientRect();
      const cardMidY = cRect.top - sRect.top + cRect.height / 2;
      const isLeft = node.relation === 'synonym' || node.relation === 'family';

      const x1 = isLeft ? hubLeftX : hubRightX;
      const y1 = hubCenterY;
      const x2 = isLeft ? cRect.right - sRect.left : cRect.left - sRect.left;
      const y2 = cardMidY;
      const dx = Math.abs(x2 - x1) * 0.5;
      const cx1 = isLeft ? x1 - dx : x1 + dx;
      const cx2 = isLeft ? x2 + dx : x2 - dx;

      const style = RELATION_STYLE[node.relation] ?? RELATION_STYLE.family;
      nextCurves.push({
        idx,
        d: `M ${x1} ${y1} C ${cx1} ${y1}, ${cx2} ${y2}, ${x2} ${y2}`,
        color: style.stroke,
        active: idx === activeIdx,
      });
    });

    setCurves(nextCurves);
  }, [mode, nodes, activeIdx]);

  useEffect(() => {
    recomputeCurves();
    const stageEl = stageRef.current;
    if (!stageEl || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => recomputeCurves());
    ro.observe(stageEl);
    window.addEventListener('resize', recomputeCurves);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', recomputeCurves);
    };
  }, [recomputeCurves]);

  const activeTrap = trapNodes[trapIdx] ?? trapNodes[0] ?? null;
  const trapDiff = useMemo(() => {
    if (!activeTrap) return null;
    return diffWords(word.word, activeTrap.word);
  }, [word.word, activeTrap]);

  const activeNode = nodes[activeIdx] ?? nodes[0] ?? null;
  const activeStyle = activeNode ? RELATION_STYLE[activeNode.relation] ?? RELATION_STYLE.family : null;

  const handleExploreCardClick = (idx: number) => {
    if (activeIdx === idx) {
      setFlippedMap((prev) => ({ ...prev, [idx]: !prev[idx] }));
    } else {
      setActiveIdx(idx);
      setFlippedMap((prev) => ({ ...prev, [idx]: false }));
      if (nodes[idx]?.relation === 'trap') {
        const matchingTrapI = trapNodes.findIndex((t) => t.word === nodes[idx].word);
        if (matchingTrapI >= 0) setTrapIdx(matchingTrapI);
      }
      if (speechSupported && nodes[idx]) onSpeak(nodes[idx].word);
    }
  };

  const enterSortMode = () => {
    const order = shuffle(nodes.map((_, i) => i));
    setSortOrder(order);
    setSortSolved({});
    setSortTargetIdx(order[0] ?? null);
    setWrongGuess(null);
    setSortMistakes(0);
    setMode('sort');
  };

  const handleSortGuess = (guess: RelationKey) => {
    if (sortTargetIdx === null) return;
    const target = nodes[sortTargetIdx];
    if (!target) return;

    if (target.relation === guess) {
      const nextSolved = { ...sortSolved, [sortTargetIdx]: true };
      setSortSolved(nextSolved);
      setWrongGuess(null);
      if (speechSupported) onSpeak(target.word);

      const nextUnsolved = sortOrder.find((idx) => !nextSolved[idx]);
      setSortTargetIdx(nextUnsolved ?? null);
    } else {
      setWrongGuess(guess);
      setSortMistakes((m) => m + 1);
      setTimeout(() => setWrongGuess(null), 420);
    }
  };

  const solvedCount = Object.keys(sortSolved).length;
  const allSorted = nodes.length > 0 && solvedCount === nodes.length;
  const currentSortNode = sortTargetIdx !== null ? nodes[sortTargetIdx] : null;

  const renderExploreCard = (node: WordNode, idx: number) => {
    const style = RELATION_STYLE[node.relation] ?? RELATION_STYLE.family;
    const isActive = idx === activeIdx;
    const isFlipped = !!flippedMap[idx];

    return (
      <button
        key={`${node.word}-${idx}`}
        ref={(el) => {
          cardRefs.current[idx] = el;
        }}
        type="button"
        onClick={() => handleExploreCardClick(idx)}
        className="curio-perspective w-full text-left cursor-pointer group focus:outline-none"
      >
        <div
          className={`curio-flip-inner relative w-full min-h-[104px] transition-transform duration-300 ${
            isFlipped ? 'curio-flipped' : ''
          }`}
        >
          <div
            className={`curio-flip-face absolute inset-0 rounded-2xl border p-3.5 flex flex-col justify-between transition duration-200 ${style.bg} ${
              isActive
                ? 'border-ink ring-1 ring-ink/15 shadow-[0_6px_18px_-10px_rgba(0,0,0,0.2)]'
                : `${style.border} hover:border-accent`
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full ${style.pill}`}
              >
                <span className="font-semibold">{style.symbol}</span>
                <span>{lang === 'th' ? style.labelTh : style.labelEn}</span>
              </span>
              <Repeat2
                className={`w-3.5 h-3.5 transition ${
                  isActive ? 'text-ink-secondary' : 'text-ink-secondary/70 opacity-70 group-hover:opacity-100'
                }`}
              />
            </div>

            <div>
              <div className="font-editorial text-[20px] leading-snug text-ink">
                {node.word}
              </div>
              <div className="text-[13px] text-ink-secondary mt-0.5 line-clamp-1">{node.thai}</div>
            </div>
          </div>

          <div
            className={`curio-flip-face curio-flip-back absolute inset-0 rounded-2xl border border-line-strong p-3.5 flex flex-col justify-between ${style.backBg}`}
          >
            <div className="flex items-center justify-between gap-1 text-[11px] font-medium opacity-85">
              <span>
                {style.symbol} {lang === 'th' ? style.labelTh : style.labelEn}
              </span>
              <span>{lang === 'th' ? 'แตะพลิกกลับ' : 'Flip'}</span>
            </div>
            <div>
              <div className="text-[13px] font-medium leading-snug">{node.thai}</div>
              <p className="text-[12px] opacity-85 mt-1 leading-snug">
                {lang === 'th' ? style.hintTh : style.hintEn}
              </p>
            </div>
          </div>
        </div>
      </button>
    );
  };

  return (
    <div className="curio-fade-slide space-y-8">
      {activeTrap && trapDiff ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-accent-ink">
                {lang === 'th' ? 'จุดเปรียบเทียบสำคัญ' : 'Trap Twin Spotlight'}
              </p>
              <h3 className="text-[18px] sm:text-[20px] font-semibold text-ink">
                {lang === 'th' ? 'แยกคำแฝดที่ข้อสอบชอบหลอก' : 'Distinguish the Commonly Confused Pair'}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {trapNodes.length > 1 && (
                <div className="inline-flex items-center gap-1 p-1 rounded-full bg-surface-muted">
                  {trapNodes.map((tn, idx) => (
                    <button
                      key={tn.word}
                      type="button"
                      onClick={() => setTrapIdx(idx)}
                      className={`text-xs px-2.5 py-1 rounded-full transition cursor-pointer ${
                        idx === trapIdx
                          ? 'bg-surface text-ink font-medium shadow-xs'
                          : 'text-ink-secondary hover:text-ink'
                      }`}
                    >
                      vs {tn.word}
                    </button>
                  ))}
                </div>
              )}

              {speechSupported && (
                <button
                  type="button"
                  onClick={() => onSpeakPair(word.word, activeTrap.word)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer transition ${
                    speakingPair ? 'btn-primary' : 'btn-secondary'
                  }`}
                >
                  <Volume2 className={`w-3.5 h-3.5 ${speakingPair ? 'animate-pulse text-accent-soft' : 'text-accent'}`} />
                  <span>{lang === 'th' ? 'ฟังเทียบคู่' : 'Listen Pair'}</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-[18px] bg-success-soft border border-success-border p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-success-ink">
                  <CheckCircle2 className="w-3.5 h-3.5 text-success" />
                  <span>{lang === 'th' ? 'คำเป้าหมาย (ตัวจริง)' : 'Target Word'}</span>
                </span>
                {speechSupported && (
                  <button
                    type="button"
                    onClick={() => onSpeak(word.word)}
                    className={`p-1.5 rounded-full border transition cursor-pointer ${
                      speakingText === word.word
                        ? 'bg-success border-success text-surface'
                        : 'bg-surface border-success-border text-success-ink hover:border-success'
                    }`}
                    aria-label={`Listen to ${word.word}`}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div>
                <div className="font-editorial text-[30px] sm:text-[34px] leading-tight tracking-wide text-ink">
                  {trapDiff[0].map((seg, i) => (
                    <span
                      key={i}
                      className={
                        seg.diff
                          ? 'bg-success/20 text-success-ink px-1 rounded-md underline decoration-success decoration-2 underline-offset-4'
                          : ''
                      }
                    >
                      {seg.text}
                    </span>
                  ))}
                </div>
                <p className="text-[14px] text-success-ink/90 mt-2 leading-relaxed">{word.thai}</p>
              </div>
            </div>

            <div className="rounded-[18px] bg-terracotta-soft border border-terracotta-border p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-terracotta-ink">
                  <AlertTriangle className="w-3.5 h-3.5 text-terracotta" />
                  <span>{lang === 'th' ? 'คำแฝดที่ชอบจำสลับ' : 'Commonly Confused Twin'}</span>
                </span>
                {speechSupported && (
                  <button
                    type="button"
                    onClick={() => onSpeak(activeTrap.word)}
                    className={`p-1.5 rounded-full border transition cursor-pointer ${
                      speakingText === activeTrap.word
                        ? 'bg-terracotta border-terracotta text-surface'
                        : 'bg-surface border-terracotta-border text-terracotta-ink hover:border-terracotta'
                    }`}
                    aria-label={`Listen to ${activeTrap.word}`}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div>
                <div className="font-editorial text-[30px] sm:text-[34px] leading-tight tracking-wide text-ink">
                  {trapDiff[1].map((seg, i) => (
                    <span
                      key={i}
                      className={
                        seg.diff
                          ? 'bg-terracotta/20 text-terracotta-ink px-1 rounded-md underline decoration-terracotta decoration-2 underline-offset-4'
                          : ''
                      }
                    >
                      {seg.text}
                    </span>
                  ))}
                </div>
                <p className="text-[14px] text-terracotta-ink/90 mt-2 leading-relaxed">{activeTrap.thai}</p>
              </div>
            </div>
          </div>

          {word.trap_pair && (
            <div className="rounded-2xl bg-paper border border-line px-4 py-3.5 flex items-start gap-2.5 text-[14px] text-ink-secondary leading-relaxed">
              <Sparkles className="w-4 h-4 text-accent shrink-0 mt-0.5" />
              <p>
                <span className="font-semibold text-ink">
                  {lang === 'th' ? 'หลักสังเกต: ' : 'Memory Cue: '}
                </span>
                {word.trap_pair}
              </p>
            </div>
          )}
        </section>
      ) : (
        word.trap_pair && (
          <div className="rounded-2xl bg-warning-soft border border-warning-border px-4 py-3.5 flex items-start gap-2.5 text-[14px] text-warning-ink leading-relaxed">
            <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
            <p>
              <span className="font-semibold text-ink">
                {lang === 'th' ? 'จุดหลอกที่ออกสอบบ่อย: ' : 'Exam Trap: '}
              </span>
              {word.trap_pair}
            </p>
          </div>
        )
      )}

      <hr className="border-line" />

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-secondary/75">
              {lang === 'th' ? 'แผนภาพความสัมพันธ์' : 'Word Relationship Map'}
            </p>
            <h3 className="text-[18px] sm:text-[20px] font-semibold text-ink">
              {mode === 'explore'
                ? lang === 'th'
                  ? 'เครือข่ายความหมายรอบคำนี้'
                  : 'Semantic Network Around This Word'
                : lang === 'th'
                ? 'ทายเร็ว: แยกประเภทคำเชื่อมโยง'
                : 'Quick Sort: Classify Connected Words'}
            </h3>
            <p className="text-[13px] text-ink-secondary">
              {mode === 'explore'
                ? lang === 'th'
                  ? 'แตะการ์ดเพื่อฟังเสียงและดึงเส้นเชื่อม • แตะซ้ำใบเดิมเพื่อพลิกดูคำอธิบาย'
                  : 'Tap a card to connect & listen • Tap again to flip for notes'
                : lang === 'th'
                ? 'เลือกหมวดให้ตรงกับคำที่กำหนดเพื่อพลิกเปิดเฉลยทีละใบ'
                : 'Pick the matching relation to reveal each card'}
            </p>
          </div>

          {nodes.length > 0 && (
            <div className="inline-flex p-1 rounded-full bg-surface-muted border border-line">
              <button
                type="button"
                onClick={() => setMode('explore')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                  mode === 'explore'
                    ? 'bg-ink text-surface'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {lang === 'th' ? 'สำรวจ' : 'Explore'}
              </button>
              <button
                type="button"
                onClick={enterSortMode}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                  mode === 'sort'
                    ? 'bg-ink text-surface'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {lang === 'th' ? 'ทายเร็ว' : 'Quick Sort'}
              </button>
            </div>
          )}
        </div>

        {nodes.length === 0 ? (
          <p className="text-sm text-ink-secondary py-6">
            {lang === 'th' ? 'ยังไม่มีข้อมูลคำเชื่อมโยงสำหรับคำนี้' : 'No connected words yet.'}
          </p>
        ) : mode === 'explore' ? (
          <div className="space-y-4">
            <div
              ref={stageRef}
              className="relative rounded-[20px] bg-paper border border-line p-4 sm:p-6 overflow-hidden"
            >
              {curves.length > 0 && stageSize.w > 0 && (
                <svg
                  className="pointer-events-none absolute inset-0 z-0"
                  width={stageSize.w}
                  height={stageSize.h}
                  viewBox={`0 0 ${stageSize.w} ${stageSize.h}`}
                >
                  {curves.map((c) => (
                    <path
                      key={c.idx}
                      d={c.d}
                      fill="none"
                      stroke={c.active ? c.color : 'var(--border-strong)'}
                      strokeWidth={c.active ? 2.2 : 1.25}
                      strokeDasharray={c.active ? '6 5' : '3 5'}
                      strokeLinecap="round"
                      className={c.active ? 'curio-dash-flow' : ''}
                      opacity={c.active ? 0.95 : 0.7}
                    />
                  ))}
                </svg>
              )}

              <div className="relative z-10 grid grid-cols-1 md:grid-cols-11 gap-4 items-center">
                <div className="md:col-span-4 space-y-2.5 order-2 md:order-1">
                  <div className="px-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-success">
                    {lang === 'th' ? 'กลุ่มความหมายเดียวกัน (≈ / +)' : 'Related & Family (≈ / +)'}
                  </div>
                  {leftItems.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 gap-2.5">
                      {leftItems.map(({ node, idx }) => renderExploreCard(node, idx))}
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-surface-muted/50 border border-line p-4 text-center text-xs text-ink-secondary">
                      {lang === 'th' ? 'ไม่มีคำในกลุ่มนี้' : 'None in this group'}
                    </div>
                  )}
                </div>

                <div className="md:col-span-3 flex flex-col items-center justify-center order-1 md:order-2 py-2">
                  <div
                    ref={hubRef}
                    className="rounded-[20px] bg-[#161310] text-[#FAF6F0] border border-[#C99A45]/40 px-5 py-5 text-center w-full max-w-[210px] space-y-1.5 shadow-[0_12px_28px_-14px_rgba(0,0,0,0.45)]"
                  >
                    <div className="text-[11px] uppercase tracking-[0.12em] text-[#E5C69A]">
                      {word.pos}
                    </div>
                    <div className="font-editorial text-[28px] leading-tight break-words">
                      {word.word}
                    </div>
                    <div className="text-[13px] text-[#D3C6B4] line-clamp-2">{word.thai}</div>
                  </div>
                </div>

                <div className="md:col-span-4 space-y-2.5 order-3">
                  <div className="px-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-terracotta">
                    {lang === 'th' ? 'ขั้วตรงข้าม & คำลวง (≠ / !)' : 'Opposites & Traps (≠ / !)'}
                  </div>
                  {rightItems.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 gap-2.5">
                      {rightItems.map(({ node, idx }) => renderExploreCard(node, idx))}
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-surface-muted/50 border border-line p-4 text-center text-xs text-ink-secondary">
                      {lang === 'th' ? 'ไม่มีคำในกลุ่มนี้' : 'None in this group'}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {activeNode && activeStyle && (
              <div className="rounded-2xl bg-surface border border-line px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5 text-[14px]">
                  <span className="font-editorial text-[20px] text-ink">{word.word}</span>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-0.5 rounded-full ${activeStyle.pill}`}
                  >
                    <span>{activeStyle.symbol}</span>
                    <span>{lang === 'th' ? activeStyle.labelTh : activeStyle.labelEn}</span>
                  </span>
                  <span className="font-editorial text-[20px] text-ink">{activeNode.word}</span>
                  <span className="text-[13px] text-ink-secondary">— {activeNode.thai}</span>
                </div>

                {speechSupported && (
                  <button
                    type="button"
                    onClick={() => onSpeakPair(word.word, activeNode.word)}
                    className="btn-tertiary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-accent" />
                    <span>{lang === 'th' ? 'ฟังเทียบสองคำ' : 'Play Pair'}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="curio-fade-slide space-y-4">
            {allSorted ? (
              <div className="curio-success-pop rounded-[20px] bg-success-soft border border-success-border p-6 text-center space-y-3">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-surface text-success-ink border border-success-border">
                  <CheckCircle2 className="w-3.5 h-3.5 text-success" />
                  <span>{lang === 'th' ? 'แยกความสัมพันธ์ครบทุกคำแล้ว' : 'All Words Sorted'}</span>
                </span>
                <p className="text-[14px] text-success-ink">
                  {lang === 'th'
                    ? sortMistakes === 0
                      ? `ยอดเยี่ยม! แยกครบทั้ง ${nodes.length} คำโดยไม่พลาดเลย`
                      : `แยกครบทั้ง ${nodes.length} คำแล้ว (ทายพลาด ${sortMistakes} ครั้ง)`
                    : sortMistakes === 0
                    ? `Flawless! Sorted all ${nodes.length} words with zero misses.`
                    : `Sorted all ${nodes.length} words (${sortMistakes} misses).`}
                </p>
                <div className="flex items-center justify-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={enterSortMode}
                    className="btn-secondary px-4 py-2 rounded-xl text-xs font-medium cursor-pointer"
                  >
                    {lang === 'th' ? 'ทายอีกครั้ง' : 'Sort Again'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('explore')}
                    className="btn-primary px-4 py-2 rounded-xl text-xs font-medium cursor-pointer"
                  >
                    {lang === 'th' ? 'กลับหน้าสำรวจ' : 'Back to Explore'}
                  </button>
                </div>
              </div>
            ) : (
              currentSortNode && (
                <div className="rounded-[20px] bg-paper border border-line p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-ink-secondary">
                      {lang === 'th'
                        ? `เทียบกับ "${word.word}" — คำด้านล่างสัมพันธ์กันแบบไหน?`
                        : `Compared with "${word.word}" — how does this word relate?`}
                    </span>
                    <span className="font-mono text-ink-secondary/75">
                      {solvedCount}/{nodes.length}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 bg-surface rounded-2xl border border-line-strong px-5 py-3.5">
                    <div>
                      <div className="font-editorial text-[28px] leading-tight text-ink">
                        {currentSortNode.word}
                      </div>
                      <div className="text-xs text-ink-secondary mt-0.5">
                        {lang === 'th' ? 'เลือกประเภทความสัมพันธ์ด้านล่าง' : 'Select the relation below'}
                      </div>
                    </div>
                    {speechSupported && (
                      <button
                        type="button"
                        onClick={() => onSpeak(currentSortNode.word)}
                        className="btn-secondary p-2.5 rounded-full cursor-pointer"
                        aria-label={`Listen to ${currentSortNode.word}`}
                      >
                        <Volume2 className="w-4 h-4 text-ink" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {RELATION_ORDER.map((rel) => {
                      const st = RELATION_STYLE[rel];
                      const isWrong = wrongGuess === rel;
                      return (
                        <button
                          key={rel}
                          type="button"
                          onClick={() => handleSortGuess(rel)}
                          className={`py-2.5 px-3 rounded-xl text-[13px] font-medium flex items-center justify-center gap-1.5 cursor-pointer transition ${
                            isWrong
                              ? 'curio-gentle-shake bg-error-soft border border-error-border text-error-ink'
                              : 'btn-secondary'
                          }`}
                        >
                          <span className="font-semibold">{st.symbol}</span>
                          <span>{lang === 'th' ? st.labelTh : st.labelEn}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {sortOrder.map((origIdx) => {
                const node = nodes[origIdx];
                const solved = !!sortSolved[origIdx];
                const isCurrent = sortTargetIdx === origIdx;
                const style = RELATION_STYLE[node.relation] ?? RELATION_STYLE.family;

                return (
                  <button
                    key={`${node.word}-${origIdx}`}
                    type="button"
                    onClick={() => {
                      if (!solved) setSortTargetIdx(origIdx);
                      else if (speechSupported) onSpeak(node.word);
                    }}
                    className="curio-perspective text-left cursor-pointer"
                  >
                    <div
                      className={`curio-flip-inner relative w-full min-h-[96px] transition-transform duration-300 ${
                        solved ? 'curio-flipped' : ''
                      }`}
                    >
                      <div
                        className={`curio-flip-face absolute inset-0 rounded-2xl border p-3.5 flex flex-col justify-between transition ${
                          isCurrent
                            ? 'bg-surface border-ink ring-1 ring-ink/15'
                            : 'bg-surface-muted/60 border-line hover:border-line-strong'
                        }`}
                      >
                        <span className="text-[11px] font-medium text-ink-secondary">
                          {isCurrent
                            ? lang === 'th'
                              ? 'กำลังทาย'
                              : 'Active'
                            : lang === 'th'
                            ? 'รอทาย'
                            : 'Pending'}
                        </span>
                        <div className="font-editorial text-[20px] text-ink">
                          {node.word}
                        </div>
                      </div>

                      <div
                        className={`curio-flip-face curio-flip-back absolute inset-0 rounded-2xl border p-3.5 flex flex-col justify-between bg-surface ${style.border}`}
                      >
                        <span
                          className={`inline-flex items-center gap-1 self-start text-[11px] font-medium px-2 py-0.5 rounded-full ${style.pill}`}
                        >
                          <span>{style.symbol}</span>
                          <span>{lang === 'th' ? style.labelTh : style.labelEn}</span>
                        </span>
                        <div>
                          <div className="font-editorial text-[20px] text-ink">
                            {node.word}
                          </div>
                          <div className="text-xs text-ink-secondary line-clamp-1">{node.thai}</div>
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}


interface ExtendedRootTree {
  root?: string;
  meaning_th?: string;
  meaning_en?: string;
  prefix?: string;
  prefix_meaning?: string;
  root_meaning?: string;
  suffix?: string;
  suffix_meaning?: string;
  relatives?: { word: string; thai: string }[];
}

type RootDataStatus = 'structured' | 'matched' | 'unparsed' | 'missing';

interface MorphemePiece {
  role: 'prefix' | 'root' | 'suffix';
  text: string;
  meaning?: string;
}

interface ParsedRootAnalysis {
  status: RootDataStatus;
  pieces: MorphemePiece[];
  coreRootLabel: string;
  rootMeaning: string;
  stemsForHighlight: string[];
  relatives: { word: string; thai: string }[];
}

const COMMON_PREFIX_HINTS: { affix: string; th: string; en: string }[] = [
  { affix: 'un', th: 'ไม่ / ตรงข้าม', en: 'not / opposite' },
  { affix: 'in', th: 'ไม่ / ข้างใน', en: 'not / into' },
  { affix: 'im', th: 'ไม่ / ข้างใน', en: 'not / into' },
  { affix: 'ir', th: 'ไม่', en: 'not' },
  { affix: 'il', th: 'ไม่', en: 'not' },
  { affix: 're', th: 'อีกครั้ง / กลับ', en: 'again / back' },
  { affix: 'dis', th: 'แยก / ไม่', en: 'apart / not' },
  { affix: 'pre', th: 'ก่อน', en: 'before' },
  { affix: 'post', th: 'หลัง', en: 'after' },
  { affix: 'sub', th: 'ใต้ / รอง', en: 'under / below' },
  { affix: 'inter', th: 'ระหว่าง', en: 'between' },
  { affix: 'trans', th: 'ข้าม / เปลี่ยน', en: 'across / change' },
  { affix: 'over', th: 'มากเกิน / เหนือ', en: 'excessive / over' },
  { affix: 'under', th: 'ต่ำกว่า / ใต้', en: 'below / under' },
  { affix: 'mis', th: 'ผิดพลาด', en: 'wrongly' },
  { affix: 'de', th: 'ลดลง / แยกออก', en: 'down / away' },
  { affix: 'con', th: 'ร่วมกัน', en: 'together / with' },
  { affix: 'com', th: 'ร่วมกัน', en: 'together / with' },
  { affix: 'ex', th: 'ออก / อดีต', en: 'out / former' },
  { affix: 'pro', th: 'ไปข้างหน้า / สนับสนุน', en: 'forward / in favor' },
  { affix: 'anti', th: 'ต่อต้าน', en: 'against' },
  { affix: 'auto', th: 'ด้วยตนเอง', en: 'self' },
  { affix: 'non', th: 'ไม่ / ไร้', en: 'not' },
  { affix: 'en', th: 'ทำให้เป็น', en: 'cause to be' },
  { affix: 'em', th: 'ทำให้เป็น', en: 'cause to be' },
  { affix: 'ac', th: 'มุ่งสู่ / เพิ่ม', en: 'toward' },
  { affix: 'af', th: 'มุ่งสู่ / ส่งผล', en: 'toward' },
  { affix: 'ad', th: 'มุ่งสู่', en: 'toward' },
  { affix: 'per', th: 'ทะลุ / อย่างทั่วถึง', en: 'through / thoroughly' },
];

const COMMON_SUFFIX_HINTS: { affix: string; th: string; en: string }[] = [
  { affix: 'tion', th: 'คำนาม (การกระทำ/ภาวะ)', en: 'noun (action/state)' },
  { affix: 'sion', th: 'คำนาม (การกระทำ/ภาวะ)', en: 'noun (action/state)' },
  { affix: 'ment', th: 'คำนาม (ผลลัพธ์/ภาวะ)', en: 'noun (result/state)' },
  { affix: 'ness', th: 'คำนาม (คุณสมบัติ)', en: 'noun (quality)' },
  { affix: 'ance', th: 'คำนาม (สภาพ/การ)', en: 'noun (state/quality)' },
  { affix: 'ence', th: 'คำนาม (สภาพ/การ)', en: 'noun (state/quality)' },
  { affix: 'able', th: 'คำคุณศัพท์ (สามารถ...ได้)', en: 'adj. (capable of)' },
  { affix: 'ible', th: 'คำคุณศัพท์ (สามารถ...ได้)', en: 'adj. (capable of)' },
  { affix: 'ical', th: 'คำคุณศัพท์ (เกี่ยวกับ)', en: 'adj. (pertaining to)' },
  { affix: 'ious', th: 'คำคุณศัพท์ (เต็มไปด้วย)', en: 'adj. (full of)' },
  { affix: 'ous', th: 'คำคุณศัพท์ (มีลักษณะ)', en: 'adj. (characterized by)' },
  { affix: 'ive', th: 'คำคุณศัพท์ (มีแนวโน้ม)', en: 'adj. (tending to)' },
  { affix: 'ant', th: 'คำคุณศัพท์/นาม (ผู้/ที่มีลักษณะ)', en: 'adj./noun (state/agent)' },
  { affix: 'ent', th: 'คำคุณศัพท์/นาม (ผู้/ที่มีลักษณะ)', en: 'adj./noun (state/agent)' },
  { affix: 'ful', th: 'คำคุณศัพท์ (เต็มไปด้วย)', en: 'adj. (full of)' },
  { affix: 'less', th: 'คำคุณศัพท์ (ปราศจาก)', en: 'adj. (without)' },
  { affix: 'ity', th: 'คำนาม (ภาวะ/ความเป็น)', en: 'noun (state/quality)' },
  { affix: 'ize', th: 'คำกริยา (ทำให้เป็น)', en: 'verb (make/become)' },
  { affix: 'ise', th: 'คำกริยา (ทำให้เป็น)', en: 'verb (make/become)' },
  { affix: 'ify', th: 'คำกริยา (ทำให้เป็น)', en: 'verb (make/cause)' },
  { affix: 'ate', th: 'คำกริยา/คุณศัพท์', en: 'verb/adj.' },
  { affix: 'ary', th: 'คำคุณศัพท์/นาม (เกี่ยวข้อง)', en: 'adj./noun (relating to)' },
  { affix: 'ory', th: 'คำคุณศัพท์/นาม (เกี่ยวข้อง)', en: 'adj./noun (relating to)' },
  { affix: 'ial', th: 'คำคุณศัพท์ (เกี่ยวกับ)', en: 'adj. (relating to)' },
  { affix: 'al', th: 'คำคุณศัพท์ (เกี่ยวกับ)', en: 'adj. (relating to)' },
  { affix: 'ic', th: 'คำคุณศัพท์ (เกี่ยวกับ)', en: 'adj. (relating to)' },
  { affix: 'ly', th: 'คำวิเศษณ์ (อย่าง...)', en: 'adv. (in a manner)' },
  { affix: 'er', th: 'คำนาม (ผู้กระทำ/เครื่องมือ)', en: 'noun (person/thing)' },
  { affix: 'or', th: 'คำนาม (ผู้กระทำ)', en: 'noun (person/agent)' },
];

function extractCandidateStems(rawRoot: string): string[] {
  const withoutParens = rawRoot.replace(/\([^)]*\)/g, ' ');
  return Array.from(
    new Set(
      withoutParens
        .split(/[/,|•·+]/)
        .map((part) => part.replace(/[^a-zA-Z]/g, '').toLowerCase())
        .filter((stem) => stem.length >= 2)
    )
  ).sort((a, b) => b.length - a.length);
}

function lookupAffixHint(
  text: string,
  role: 'prefix' | 'suffix',
  lang: LangMode
): string | undefined {
  const clean = text.replace(/[^a-zA-Z]/g, '').toLowerCase();
  const list = role === 'prefix' ? COMMON_PREFIX_HINTS : COMMON_SUFFIX_HINTS;
  const hit = list.find((item) => item.affix === clean);
  return hit ? hit[lang] : undefined;
}

function parseRootAnalysis(
  word: string,
  rawRootTree: VocabItem['root_tree'] | undefined,
  lang: LangMode
): ParsedRootAnalysis {
  const rt = (rawRootTree ?? null) as ExtendedRootTree | null;
  const relatives = Array.isArray(rt?.relatives) ? rt.relatives : [];
  const rawRoot = (rt?.root ?? '').trim();
  const rootMeaning =
    (lang === 'th' ? rt?.meaning_th || rt?.root_meaning || rt?.meaning_en : rt?.meaning_en || rt?.root_meaning || rt?.meaning_th)?.trim() ??
    '';

  if (!rt || (!rawRoot && !rt.prefix && !rt.suffix)) {
    return {
      status: 'missing',
      pieces: [],
      coreRootLabel: '',
      rootMeaning: '',
      stemsForHighlight: [],
      relatives,
    };
  }

  // Case 1: Explicit prefix / root / suffix columns from DB
  if (rt.prefix || rt.suffix) {
    const pieces: MorphemePiece[] = [];
    if (rt.prefix?.trim()) {
      const pText = rt.prefix.trim();
      pieces.push({
        role: 'prefix',
        text: pText.endsWith('-') ? pText : `${pText}-`,
        meaning: rt.prefix_meaning?.trim() || lookupAffixHint(pText, 'prefix', lang),
      });
    }
    if (rawRoot) {
      pieces.push({
        role: 'root',
        text: rawRoot,
        meaning: rootMeaning || undefined,
      });
    }
    if (rt.suffix?.trim()) {
      const sText = rt.suffix.trim();
      pieces.push({
        role: 'suffix',
        text: sText.startsWith('-') ? sText : `-${sText}`,
        meaning: rt.suffix_meaning?.trim() || lookupAffixHint(sText, 'suffix', lang),
      });
    }
    return {
      status: 'structured',
      pieces,
      coreRootLabel: rawRoot || word,
      rootMeaning,
      stemsForHighlight: extractCandidateStems(rawRoot),
      relatives,
    };
  }

  // Case 2: Formula syntax inside root string (e.g. "re- + luct + -ant")
  if (rawRoot.includes('+')) {
    const tokens = rawRoot
      .split('+')
      .map((t) => t.trim())
      .filter(Boolean);
    const pieces: MorphemePiece[] = tokens.map((tok, idx) => {
      if (tok.endsWith('-') && !tok.startsWith('-')) {
        return {
          role: 'prefix',
          text: tok,
          meaning: lookupAffixHint(tok, 'prefix', lang),
        };
      }
      if (tok.startsWith('-') && !tok.endsWith('-')) {
        return {
          role: 'suffix',
          text: tok,
          meaning: lookupAffixHint(tok, 'suffix', lang),
        };
      }
      if (idx === 0 && tokens.length >= 2 && lookupAffixHint(tok, 'prefix', lang)) {
        return {
          role: 'prefix',
          text: `${tok}-`,
          meaning: lookupAffixHint(tok, 'prefix', lang),
        };
      }
      if (idx === tokens.length - 1 && tokens.length >= 2 && lookupAffixHint(tok, 'suffix', lang)) {
        return {
          role: 'suffix',
          text: `-${tok}`,
          meaning: lookupAffixHint(tok, 'suffix', lang),
        };
      }
      return {
        role: 'root',
        text: tok,
        meaning: rootMeaning || undefined,
      };
    });

    const corePiece = pieces.find((p) => p.role === 'root');
    return {
      status: 'structured',
      pieces,
      coreRootLabel: corePiece?.text || rawRoot,
      rootMeaning,
      stemsForHighlight: extractCandidateStems(corePiece?.text || rawRoot),
      relatives,
    };
  }

  // Case 3: Single root string — check if it's a true morpheme inside the word (not just the full word itself)
  const cleanWord = word.trim();
  const lowerWord = cleanWord.toLowerCase();
  const stems = extractCandidateStems(rawRoot);
  const isSameAsFullWord =
    stems.length === 1 && stems[0] === lowerWord.replace(/[^a-z]/g, '');

  if (!isSameAsFullWord && !lowerWord.includes(' ')) {
    const matchedStem = stems.find((stem) => stem.length >= 2 && lowerWord.includes(stem));
    if (matchedStem && matchedStem.length < lowerWord.length) {
      const idx = lowerWord.indexOf(matchedStem);
      const before = cleanWord.slice(0, idx);
      const core = cleanWord.slice(idx, idx + matchedStem.length);
      const after = cleanWord.slice(idx + matchedStem.length);

      const pieces: MorphemePiece[] = [];
      if (before) {
        pieces.push({
          role: 'prefix',
          text: `${before}-`,
          meaning: lookupAffixHint(before, 'prefix', lang),
        });
      }
      pieces.push({
        role: 'root',
        text: core,
        meaning: rootMeaning || undefined,
      });
      if (after) {
        pieces.push({
          role: 'suffix',
          text: `-${after}`,
          meaning: lookupAffixHint(after, 'suffix', lang),
        });
      }

      return {
        status: 'matched',
        pieces,
        coreRootLabel: rawRoot,
        rootMeaning,
        stemsForHighlight: stems,
        relatives,
      };
    }
  }

  // Case 4: Root in DB equals full word or uses classical spelling (e.g. Latin root not verbatim in modern word)
  // Still offer light affix hints if clearly present, while transparently marking status as 'unparsed'
  const hintPieces: MorphemePiece[] = [];
  if (!lowerWord.includes(' ') && lowerWord.length >= 5) {
    const pref = COMMON_PREFIX_HINTS.find(
      (p) => lowerWord.startsWith(p.affix) && lowerWord.length - p.affix.length >= 3
    );
    const remainAfterPref = pref ? cleanWord.slice(pref.affix.length) : cleanWord;
    const suff = COMMON_SUFFIX_HINTS.find(
      (s) =>
        remainAfterPref.toLowerCase().endsWith(s.affix) &&
        remainAfterPref.length - s.affix.length >= 3
    );
    const middle = suff
      ? remainAfterPref.slice(0, remainAfterPref.length - suff.affix.length)
      : remainAfterPref;

    if (pref || suff) {
      if (pref) {
        hintPieces.push({
          role: 'prefix',
          text: `${cleanWord.slice(0, pref.affix.length)}-`,
          meaning: pref[lang],
        });
      }
      hintPieces.push({
        role: 'root',
        text: middle,
        meaning: rootMeaning || undefined,
      });
      if (suff) {
        hintPieces.push({
          role: 'suffix',
          text: `-${remainAfterPref.slice(remainAfterPref.length - suff.affix.length)}`,
          meaning: suff[lang],
        });
      }
    }
  }

  return {
    status: 'unparsed',
    pieces: hintPieces,
    coreRootLabel: rawRoot,
    rootMeaning,
    stemsForHighlight: isSameAsFullWord
      ? hintPieces.filter((p) => p.role === 'root').map((p) => p.text.toLowerCase())
      : stems,
    relatives,
  };
}

function highlightRootInWord(
  targetWord: string,
  stems: string[]
): { text: string; hit: boolean }[] {
  if (!stems.length) return [{ text: targetWord, hit: false }];
  const lower = targetWord.toLowerCase();
  for (const stem of stems) {
    if (stem.length < 3) continue;
    const idx = lower.indexOf(stem);
    if (idx >= 0) {
      const segs: { text: string; hit: boolean }[] = [];
      if (idx > 0) segs.push({ text: targetWord.slice(0, idx), hit: false });
      segs.push({ text: targetWord.slice(idx, idx + stem.length), hit: true });
      if (idx + stem.length < targetWord.length) {
        segs.push({ text: targetWord.slice(idx + stem.length), hit: false });
      }
      return segs;
    }
  }
  return [{ text: targetWord, hit: false }];
}

interface RootTreeStageProps {
  word: VocabItem;
  lang: LangMode;
  speechSupported: boolean;
  speakingText: string | null;
  onSpeak: (text: string) => void;
  onSwitchLens: (lens: CardLens) => void;
}

function RootTreeStage({
  word,
  lang,
  speechSupported,
  speakingText,
  onSpeak,
  onSwitchLens,
}: RootTreeStageProps) {
  const analysis = useMemo(
    () => parseRootAnalysis(word.word, word.root_tree, lang),
    [word.word, word.root_tree, lang]
  );

  const statusBadge = {
    structured: {
      cls: 'bg-success-soft border-success-border text-success-ink',
      th: 'แยกชิ้นรากครบแล้ว',
      en: 'Structured Root',
    },
    matched: {
      cls: 'bg-accent-soft border-accent-border text-accent-ink',
      th: 'แยกชิ้นจากรากหลัก',
      en: 'Root Breakdown',
    },
    unparsed: {
      cls: 'bg-warning-soft border-warning-border text-warning-ink',
      th: 'ยังไม่ได้แยกชิ้นรากในฐานข้อมูล',
      en: 'Pending Morpheme Split',
    },
    missing: {
      cls: 'bg-surface-muted border-line text-ink-secondary',
      th: 'ยังไม่มีข้อมูลรากศัพท์',
      en: 'No Root Data Yet',
    },
  }[analysis.status];

  const roleMeta: Record<
    MorphemePiece['role'],
    { labelTh: string; labelEn: string; cardCls: string; pillCls: string }
  > = {
    prefix: {
      labelTh: 'คำนำหน้า (Prefix)',
      labelEn: 'Prefix',
      cardCls: 'bg-surface border-line-strong',
      pillCls: 'bg-surface-muted text-ink-secondary',
    },
    root: {
      labelTh: 'รากหลัก (Root)',
      labelEn: 'Core Root',
      cardCls: 'bg-accent-soft/75 border-accent-border',
      pillCls: 'bg-ink text-surface',
    },
    suffix: {
      labelTh: 'คำลงท้าย (Suffix)',
      labelEn: 'Suffix',
      cardCls: 'bg-surface border-line-strong',
      pillCls: 'bg-surface-muted text-ink-secondary',
    },
  };

  if (analysis.status === 'missing') {
    return (
      <div className="curio-fade-slide rounded-[20px] bg-paper border border-line p-7 sm:p-10 text-center space-y-4">
        <span
          className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1 rounded-full border ${statusBadge.cls}`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>{lang === 'th' ? statusBadge.th : statusBadge.en}</span>
        </span>
        <div className="space-y-1.5 max-w-md mx-auto">
          <h3 className="text-[18px] font-semibold text-ink">
            {lang === 'th'
              ? `คำว่า "${word.word}" ยังไม่ได้เพิ่มผังรากศัพท์`
              : `No root breakdown yet for "${word.word}"`}
          </h3>
          <p className="text-[14px] text-ink-secondary leading-relaxed">
            {lang === 'th'
              ? 'ฐานข้อมูลของคำนี้ยังไม่มีฟิลด์ prefix / root / suffix — แนะนำให้สลับไปดูจุดเปรียบเทียบคำแฝดหรือฝึกเติมคำในบริบทแทนก่อนได้'
              : 'This entry does not have prefix/root/suffix metadata in the database yet. Try Trap Pairs or Cloze Practice instead.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => onSwitchLens('traps')}
            className="btn-primary px-4 py-2.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5 text-accent-soft" />
            <span>{lang === 'th' ? 'ดูคำแฝด & จับคำ' : 'View Traps & Relations'}</span>
          </button>
          <button
            type="button"
            onClick={() => onSwitchLens('cloze')}
            className="btn-secondary px-4 py-2.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Brain className="w-3.5 h-3.5 text-accent" />
            <span>{lang === 'th' ? 'ลองทำข้อสอบ Cloze' : 'Try Cloze Practice'}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="curio-fade-slide space-y-6">
      {/* Header + Data Status Pill */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-accent-ink">
            {lang === 'th' ? 'โครงสร้างแยกชิ้นรากศัพท์' : 'Morpheme & Root Anatomy'}
          </p>
          <h3 className="text-[19px] sm:text-[21px] font-semibold text-ink">
            {lang === 'th'
              ? 'ถอดรหัสส่วนประกอบคำ + แตกกิ่งคำร่วมราก'
              : 'Word Anatomy & Shared-Root Family'}
          </h3>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1 rounded-full border ${statusBadge.cls}`}
        >
          {analysis.status === 'unparsed' ? (
            <AlertTriangle className="w-3.5 h-3.5" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5" />
          )}
          <span>{lang === 'th' ? statusBadge.th : statusBadge.en}</span>
        </span>
      </div>

      {/* Section 1: Morpheme Dissection Stage */}
      <div className="rounded-[20px] bg-paper border border-line p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-line">
          <div className="space-y-0.5">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-secondary">
              {lang === 'th' ? 'รากศัพท์ต้นทางในฐานข้อมูล' : 'Core Etymology'}
            </span>
            <div className="flex items-baseline gap-2.5 flex-wrap">
              <span className="font-editorial text-[30px] sm:text-[34px] leading-tight text-ink">
                {analysis.coreRootLabel}
              </span>
              {analysis.rootMeaning && (
                <span className="text-[15px] text-ink-secondary">
                  — {analysis.rootMeaning}
                </span>
              )}
            </div>
          </div>

          {speechSupported && (
            <button
              type="button"
              onClick={() => onSpeak(word.word)}
              className="btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5 text-accent" />
              <span>{word.word}</span>
            </button>
          )}
        </div>

        {/* Visual Pieces: [Prefix] + [Root] + [Suffix] */}
        {analysis.pieces.length > 0 ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[12px] font-medium text-ink-secondary">
                {analysis.status === 'unparsed'
                  ? lang === 'th'
                    ? 'แยกส่วนประกอบเบื้องต้น (อัตโนมัติ — รอเติมข้อมูลรากเชิงลึกในฐานข้อมูล)'
                    : 'Auto-detected parts (pending detailed morpheme data)'
                  : lang === 'th'
                  ? 'แยกชิ้นส่วนคำศัพท์ (Prefix + Root + Suffix)'
                  : 'Morpheme Breakdown (Prefix + Root + Suffix)'}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              {analysis.pieces.map((piece, idx) => {
                const meta = roleMeta[piece.role];
                return (
                  <div key={`${piece.role}-${idx}`} className="flex-1 flex items-center gap-2.5">
                    {idx > 0 && (
                      <span className="hidden sm:inline-flex text-ink-secondary/70 font-semibold text-base shrink-0">
                        +
                      </span>
                    )}
                    <div
                      className={`w-full rounded-2xl border p-4 space-y-1.5 ${meta.cardCls}`}
                    >
                      <span
                        className={`inline-block text-[10px] font-semibold uppercase tracking-[0.08em] px-2 py-0.5 rounded-full ${meta.pillCls}`}
                      >
                        {lang === 'th' ? meta.labelTh : meta.labelEn}
                      </span>
                      <div className="font-editorial text-[26px] leading-tight text-ink">
                        {piece.text}
                      </div>
                      <p className="text-[12px] text-ink-secondary leading-snug min-h-[18px]">
                        {piece.meaning
                          ? piece.meaning
                          : piece.role === 'root'
                          ? lang === 'th'
                            ? 'แกนความหมายหลักของคำ'
                            : 'Core meaning stem'
                          : lang === 'th'
                          ? 'ส่วนขยายความหมาย/หน้าที่คำ'
                          : 'Modifier / part-of-speech affix'}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-warning-soft/60 border border-warning-border px-4 py-3.5 flex items-start gap-2.5 text-[13px] text-warning-ink leading-relaxed">
            <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
            <p>
              {lang === 'th'
                ? `คำว่า "${word.word}" เป็นรากเดี่ยวหรือยังไม่ได้แยกฟิลด์ prefix / suffix ในตาราง vocab_items — ดูคำร่วมตระกูลด้านล่าง หรือสลับไปหน้าคำแฝดเพื่อเทียบคำลวงได้เลย`
                : `"${word.word}" is either a single-stem word or has no prefix/suffix metadata in vocab_items yet.`}
            </p>
          </div>
        )}
      </div>

      {/* Section 2: Branching Root Family Tree */}
      {analysis.relatives.length > 0 ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-ink-secondary">
              {lang === 'th'
                ? `สายคำร่วมราก (${analysis.relatives.length} คำ — แตะเพื่อฟังเสียง)`
                : `Shared-Root Family (${analysis.relatives.length} words — tap to listen)`}
            </p>
          </div>

          <div className="relative pl-5 sm:pl-6 border-l-2 border-accent/45 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {analysis.relatives.map((rel, i) => {
                const segs = highlightRootInWord(rel.word, analysis.stemsForHighlight);
                return (
                  <button
                    key={`${rel.word}-${i}`}
                    type="button"
                    onClick={() => onSpeak(rel.word)}
                    className="relative rounded-2xl bg-surface border border-line hover:border-accent p-4 text-left transition cursor-pointer flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-editorial text-[22px] leading-snug text-ink">
                        {segs.map((seg, sIdx) =>
                          seg.hit ? (
                            <span
                              key={sIdx}
                              className="bg-accent-soft text-accent-ink px-0.5 rounded underline decoration-accent decoration-2 underline-offset-4"
                            >
                              {seg.text}
                            </span>
                          ) : (
                            <span key={sIdx}>{seg.text}</span>
                          )
                        )}
                      </span>
                      {speechSupported && (
                        <Volume2
                          className={`w-4 h-4 shrink-0 ${
                            speakingText === rel.word
                              ? 'text-ink animate-pulse'
                              : 'text-accent'
                          }`}
                        />
                      )}
                    </div>
                    <p className="text-[13px] text-ink-secondary leading-relaxed">
                      {rel.thai}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-surface-muted/50 border border-line px-4 py-3.5 text-[13px] text-ink-secondary flex items-center justify-between gap-3 flex-wrap">
          <span>
            {lang === 'th'
              ? 'ยังไม่มีรายการคำร่วมราก (relatives) สำหรับคำนี้'
              : 'No shared-root relatives listed for this word yet.'}
          </span>
          <button
            type="button"
            onClick={() => onSwitchLens('traps')}
            className="text-xs font-semibold text-accent-ink hover:underline cursor-pointer"
          >
            {lang === 'th' ? 'ดูแผนภาพคำแฝดแทน →' : 'Open Trap Map →'}
          </button>
        </div>
      )}
    </div>
  );
}

export default function CurioHome() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';

  const envMissing =
    !supabaseUrl ||
    !supabaseKey ||
    supabaseUrl.includes('วาง_') ||
    supabaseKey.includes('วาง_');

  const supabase = useMemo(() => {
    if (envMissing) return null;
    return createBrowserClient(supabaseUrl, supabaseKey);
  }, [envMissing, supabaseUrl, supabaseKey]);

  const isClient = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const speechSupported = useSyncExternalStore(
    emptySubscribe,
    () => typeof window !== 'undefined' && 'speechSynthesis' in window,
    () => false
  );

  const [lang, setLang] = useState<LangMode>('th');
  const [accent, setAccent] = useState<AccentMode>('us');
  const [speakingText, setSpeakingText] = useState<string | null>(null);
  const [speakingPair, setSpeakingPair] = useState<boolean>(false);
  const [largeText, setLargeText] = useState<boolean>(false);
  const pairTimerRef = useRef<number | null>(null);

  const [studyMode, setStudyMode] = useState<StudyMode>('cozy');
  const [activeExam, setActiveExam] = useState<ExamTrack>('TGAT1');
  const [urgencyPack, setUrgencyPack] = useState<UrgencyPackKey>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [activeTab, setActiveTab] = useState<TabKey>('map');
  const [activeLens, setActiveLens] = useState<CardLens>('traps');
  const [vaultSubTab, setVaultSubTab] = useState<VaultSubTab>('collection');

  const [words, setWords] = useState<VocabItem[]>([]);
  const [loading, setLoading] = useState(!envMissing);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedWordId, setSelectedWordId] = useState<string | null>(null);
  const [inlineChoice, setInlineChoice] = useState<number | null>(null);

  const [curiosityMode, setCuriosityMode] = useState<boolean>(true);
  const [revealedIds, setRevealedIds] = useState<string[]>([]);

  const [vaultIds, setVaultIds] = useState<string[]>([]);
  const [solvedIds, setSolvedIds] = useState<string[]>([]);
  const [progress, setProgress] = useState<Progress>({ cards: {}, days: [] });
  const today = useMemo(() => (isClient ? dayKey() : ''), [isClient]);
  const streak = useMemo(() => (isClient ? streakOf(progress.days) : 0), [isClient, progress.days]);
  const ticketDate = useMemo(() => (isClient ? formatTicketDate(lang) : ''), [isClient, lang]);
  const [session, setSession] = useState<Session | null>(null);

  const [quizIdx, setQuizIdx] = useState(0);
  const [quizChoice, setQuizChoice] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);
  const [quizLogs, setQuizLogs] = useState<QuizLog[]>([]);
  const [ticketSerial, setTicketSerial] = useState('CU-001');
  const [timeLeft, setTimeLeft] = useState(60);
  const [copied, setCopied] = useState(false);
  const [savedPng, setSavedPng] = useState(false);

  const [showUnlockModal, setShowUnlockModal] = useState(false);

  useEffect(() => {
    if (speechSupported) window.speechSynthesis.getVoices();
    return () => {
      if (pairTimerRef.current) window.clearTimeout(pairTimerRef.current);
      if (speechSupported) window.speechSynthesis.cancel();
    };
  }, [speechSupported]);

  const pickBestVoice = useCallback((synth: SpeechSynthesis, chosenAccent: AccentMode) => {
    const targetLang = chosenAccent === 'uk' ? 'en-GB' : 'en-US';
    const voices = synth.getVoices();
    return (
      voices.find(
        (v) =>
          v.lang.toLowerCase() === targetLang.toLowerCase() &&
          /samantha|daniel|google|natural|enhanced/i.test(v.name)
      ) ??
      voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ??
      voices.find((v) => v.lang.toLowerCase().startsWith('en'))
    );
  }, []);

  const speakWord = useCallback(
    (text: string, chosenAccent: AccentMode = accent) => {
      if (!speechSupported || typeof window === 'undefined') return;
      if (pairTimerRef.current) {
        window.clearTimeout(pairTimerRef.current);
        pairTimerRef.current = null;
      }
      setSpeakingPair(false);

      const synth = window.speechSynthesis;
      synth.cancel();

      const targetLang = chosenAccent === 'uk' ? 'en-GB' : 'en-US';
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = targetLang;
      utter.rate = 0.92;

      const matched = pickBestVoice(synth, chosenAccent);
      if (matched) utter.voice = matched;

      utter.onstart = () => setSpeakingText(text);
      utter.onend = () => setSpeakingText((cur) => (cur === text ? null : cur));
      utter.onerror = () => setSpeakingText((cur) => (cur === text ? null : cur));

      synth.speak(utter);
    },
    [accent, pickBestVoice, speechSupported]
  );

  const speakPair = (firstWord: string, secondWord: string) => {
    if (!speechSupported || typeof window === 'undefined') return;
    if (pairTimerRef.current) {
      window.clearTimeout(pairTimerRef.current);
      pairTimerRef.current = null;
    }

    const synth = window.speechSynthesis;
    synth.cancel();
    setSpeakingPair(true);

    const targetLang = accent === 'uk' ? 'en-GB' : 'en-US';
    const matched = pickBestVoice(synth, accent);

    const u1 = new SpeechSynthesisUtterance(firstWord);
    u1.lang = targetLang;
    u1.rate = 0.9;
    if (matched) u1.voice = matched;

    u1.onstart = () => setSpeakingText(firstWord);
    u1.onend = () => {
      pairTimerRef.current = window.setTimeout(() => {
        const u2 = new SpeechSynthesisUtterance(secondWord);
        u2.lang = targetLang;
        u2.rate = 0.9;
        if (matched) u2.voice = matched;
        u2.onstart = () => setSpeakingText(secondWord);
        u2.onend = () => {
          setSpeakingText(null);
          setSpeakingPair(false);
        };
        u2.onerror = () => {
          setSpeakingText(null);
          setSpeakingPair(false);
        };
        synth.speak(u2);
      }, 360);
    };
    u1.onerror = () => {
      setSpeakingText(null);
      setSpeakingPair(false);
    };

    synth.speak(u1);
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const savedVault = localStorage.getItem('curio_vault_v1');
        if (savedVault) setVaultIds(JSON.parse(savedVault));

        const savedSolved = localStorage.getItem(SOLVED_KEY);
        if (savedSolved) setSolvedIds(JSON.parse(savedSolved));

        const savedProgress = JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? 'null');
        if (savedProgress?.cards && Array.isArray(savedProgress.days)) setProgress(savedProgress);

        const savedLarge = localStorage.getItem(LARGE_TEXT_KEY);
        if (savedLarge === '1') setLargeText(true);
      } catch {
        // ignore storage errors
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.style.fontSize = largeText ? '112.5%' : '';
    try {
      localStorage.setItem(LARGE_TEXT_KEY, largeText ? '1' : '0');
    } catch {
      // ignore
    }
    return () => {
      document.documentElement.style.fontSize = '';
    };
  }, [largeText]);

  const markSolved = (id: string) => {
    setSolvedIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      try {
        localStorage.setItem(SOLVED_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const recordAnswer = (id: string, correct: boolean) => {
    if (correct) markSolved(id);
    setProgress((prev) => {
      const next = applyAnswer(prev, id, correct);
      try {
        localStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const toggleVault = (id: string) => {
    setVaultIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem('curio_vault_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  useEffect(() => {
    if (!supabase) return;

    let cancelled = false;
    async function loadVocab() {
      setLoading(true);
      setErrorMsg(null);
      const { data, error } = await supabase!
        .from('vocab_items')
        .select('*')
        .order('id', { ascending: true });

      if (cancelled) return;

      if (error) setErrorMsg(error.message);
      else setWords((data as VocabItem[]) ?? []);
      setLoading(false);
    }

    loadVocab();
    return () => {
      cancelled = true;
    };
  }, [supabase]);

  const baseExamWords = useMemo(
    () =>
      filterByUrgencyPack(
        words.filter((w) => w.exam === activeExam),
        urgencyPack,
        progress,
        solvedIds,
        today
      ),
    [words, activeExam, urgencyPack, progress, solvedIds, today]
  );

  const getWordFilterBucket = useCallback(
    (item: VocabItem): Exclude<StatusFilter, 'all'> => {
      const card = progress.cards[item.id];
      if (card) {
        return statusOf(card, today) === 'mastered' ? 'mastered' : 'review';
      }
      return solvedIds.includes(item.id) ? 'mastered' : 'unstarted';
    },
    [progress.cards, solvedIds, today]
  );

  const statusCounts = useMemo(() => {
    const counts = { all: baseExamWords.length, unstarted: 0, review: 0, mastered: 0 };
    for (const item of baseExamWords) {
      counts[getWordFilterBucket(item)] += 1;
    }
    return counts;
  }, [baseExamWords, getWordFilterBucket]);

  const examWords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return baseExamWords.filter((item) => {
      if (statusFilter !== 'all' && getWordFilterBucket(item) !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const inBasic =
        item.word.toLowerCase().includes(q) ||
        item.thai.toLowerCase().includes(q) ||
        (item.pos ?? '').toLowerCase().includes(q) ||
        (item.trap_pair ?? '').toLowerCase().includes(q) ||
        (item.root_tree?.root ?? '').toLowerCase().includes(q);
      if (inBasic) return true;
      return (item.nodes ?? []).some(
        (n) => n.word.toLowerCase().includes(q) || n.thai.toLowerCase().includes(q)
      );
    });
  }, [baseExamWords, searchQuery, statusFilter, getWordFilterBucket]);

  const currentIdx = useMemo(() => {
    if (examWords.length === 0) return 0;
    const idx = examWords.findIndex((w) => w.id === selectedWordId);
    return idx >= 0 ? idx : 0;
  }, [examWords, selectedWordId]);

  const currentWord = examWords[currentIdx] ?? null;

  const vaultWords = useMemo(
    () => words.filter((w) => vaultIds.includes(w.id)),
    [words, vaultIds]
  );

  const isRevealed = currentWord
    ? !curiosityMode || revealedIds.includes(currentWord.id)
    : false;

  const revealWord = (id: string) => {
    setRevealedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const hideWord = (id: string) => {
    setRevealedIds((prev) => prev.filter((x) => x !== id));
  };

  useEffect(() => {
    if (activeTab !== 'map' || showUnlockModal || !currentWord) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (examWords.length > 1) {
          const next = (currentIdx + 1) % examWords.length;
          setSelectedWordId(examWords[next].id);
          setInlineChoice(null);
          setActiveLens('traps');
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (examWords.length > 1) {
          const prev = (currentIdx - 1 + examWords.length) % examWords.length;
          setSelectedWordId(examWords[prev].id);
          setInlineChoice(null);
          setActiveLens('traps');
        }
      } else if (e.code === 'Space' && curiosityMode) {
        if (target && target.tagName === 'BUTTON') return;
        e.preventDefault();
        if (revealedIds.includes(currentWord.id)) {
          hideWord(currentWord.id);
        } else {
          revealWord(currentWord.id);
        }
      } else if (e.key.toLowerCase() === 's' && speechSupported) {
        e.preventDefault();
        speakWord(currentWord.word);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, showUnlockModal, currentWord, examWords, currentIdx, curiosityMode, revealedIds, speechSupported, speakWord]);

  useEffect(() => {
    if (activeTab !== 'quiz' || studyMode !== 'sprint' || quizDone || words.length === 0) {
      return;
    }
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setQuizDone(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [activeTab, studyMode, quizDone, words.length]);

  const handleToggleStudyMode = () => {
    setStudyMode((m) => (m === 'cozy' ? 'sprint' : 'cozy'));
    setTimeLeft(60);
  };

  const handleSelectExam = (exam: ExamTrack) => {
    setActiveExam(exam);
    setSelectedWordId(null);
    setInlineChoice(null);
    setActiveLens('traps');
  };

  const handleSelectWord = (id: string) => {
    setSelectedWordId(id);
    setInlineChoice(null);
    setActiveLens('traps');
  };

  const stepWord = (delta: number) => {
    if (examWords.length <= 1) return;
    const next = (currentIdx + delta + examWords.length) % examWords.length;
    handleSelectWord(examWords[next].id);
  };

  const handleInlineAnswer = (idx: number) => {
    if (!currentWord || inlineChoice !== null) return;
    setInlineChoice(idx);
    const correct = idx === currentWord.cloze.answer_index;
    recordAnswer(currentWord.id, correct);
    if (!correct && !vaultIds.includes(currentWord.id)) {
      toggleVault(currentWord.id);
    }
  };

  const startQuiz = () => {
    setQuizIdx(0);
    setQuizChoice(null);
    setQuizScore(0);
    setQuizDone(false);
    setQuizLogs([]);
    setTicketSerial(`CU-${String(Math.floor(100 + Math.random() * 900))}`);
    setTimeLeft(60);
    setCopied(false);
    setSavedPng(false);
  };

  const quizPool = words;
  const currentQuizWord = quizPool[quizIdx] ?? null;

  const handleQuizAnswer = (idx: number) => {
    if (!currentQuizWord || quizChoice !== null) return;
    setQuizChoice(idx);
    const correct = idx === currentQuizWord.cloze.answer_index;
    recordAnswer(currentQuizWord.id, correct);
    const entry: QuizLog = {
      id: currentQuizWord.id,
      word: currentQuizWord.word,
      exam: currentQuizWord.exam,
      correct,
      timestamp: new Date().toISOString(),
    };
    setQuizLogs((prev) => [...prev, entry]);
    appendQuizLogs([entry]);
    if (correct) {
      setQuizScore((s) => s + 1);
    } else if (!vaultIds.includes(currentQuizWord.id)) {
      toggleVault(currentQuizWord.id);
    }
  };

  const handleQuizNext = () => {
    if (quizIdx + 1 >= quizPool.length) setQuizDone(true);
    else {
      setQuizIdx((i) => i + 1);
      setQuizChoice(null);
    }
  };

  const handleCopyScore = async () => {
    const persona = ticketPersona(quizScore, quizPool.length, lang);
    const missed = quizLogs.filter((l) => !l.correct).map((l) => l.word);
    const shareText =
      lang === 'th'
        ? `Curio Ticket [${ticketSerial}]\nฉายา: ${persona.title}\nคะแนน: ${quizScore}/${quizPool.length}${
            missed.length ? `\nคำลวงที่เกือบพลาด: ${missed.join(', ')}` : '\nผ่านคำลวงครบทุกข้อ!'
          }`
        : `Curio Ticket [${ticketSerial}]\nTitle: ${persona.title}\nScore: ${quizScore}/${quizPool.length}${
            missed.length ? `\nTraps caught: ${missed.join(', ')}` : '\nClean sweep!'
          }`;
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleDownloadTicketPng = async () => {
    if (typeof document === 'undefined') return;
    try {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
    } catch {
      // ignore
    }

    const persona = ticketPersona(quizScore, quizPool.length, lang);
    const accuracy = quizPool.length ? Math.round((quizScore / quizPool.length) * 100) : 0;
    const missedCount = quizLogs.filter((l) => !l.correct).length;

    const W = 900;
    const H = 1220;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sansFont = '"Inter", "IBM Plex Sans Thai", -apple-system, BlinkMacSystemFont, sans-serif';
    const serifFont = '"Fraunces", "DM Serif Display", Georgia, serif';

    ctx.fillStyle = '#F7F4EC';
    ctx.fillRect(0, 0, W, H);

    const tx = 70;
    const ty = 64;
    const tw = W - 140;
    const th = H - 128;

    drawRoundRect(ctx, tx, ty + 8, tw, th, 36);
    ctx.fillStyle = '#E5DED1';
    ctx.fill();

    drawRoundRect(ctx, tx, ty, tw, th, 36);
    ctx.fillStyle = '#FFFEFA';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#D3C6B4';
    ctx.stroke();

    const headerH = 104;
    drawTopRoundRect(ctx, tx, ty, tw, headerH, 36);
    ctx.fillStyle = '#211D1A';
    ctx.fill();

    ctx.fillStyle = '#F1E5D2';
    ctx.font = `600 22px ${sansFont}`;
    ctx.textAlign = 'left';
    ctx.fillText('CURIO  •  ADMIT ONE', tx + 44, ty + 62);

    ctx.fillStyle = '#A49A8C';
    ctx.font = `600 21px ui-monospace, SFMono-Regular, monospace`;
    ctx.textAlign = 'right';
    ctx.fillText(ticketSerial, tx + tw - 44, ty + 62);

    ctx.fillStyle = '#A49A8C';
    ctx.font = `600 19px ui-monospace, SFMono-Regular, monospace`;
    ctx.textAlign = 'center';
    const modeLabel = studyMode === 'sprint' ? 'SPRINT 60S' : 'COZY MODE';
    ctx.fillText(`${(ticketDate || 'TODAY').toUpperCase()}  •  ${modeLabel}`, W / 2, ty + 168);

    ctx.fillStyle = '#211D1A';
    ctx.font = `600 42px ${sansFont}`;
    ctx.fillText(persona.title, W / 2, ty + 236);

    ctx.fillStyle = '#6E655B';
    ctx.font = `400 23px ${sansFont}`;
    ctx.fillText(persona.sub, W / 2, ty + 278);

    const scoreStr = `${quizScore}`;
    const totalStr = ` / ${quizPool.length}`;
    ctx.font = `400 132px ${serifFont}`;
    const scoreW = ctx.measureText(scoreStr).width;
    ctx.font = `400 52px ${serifFont}`;
    const totalW = ctx.measureText(totalStr).width;
    const startX = (W - (scoreW + totalW)) / 2;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#211D1A';
    ctx.font = `400 132px ${serifFont}`;
    ctx.fillText(scoreStr, startX, ty + 432);

    ctx.fillStyle = '#A49A8C';
    ctx.font = `400 52px ${serifFont}`;
    ctx.fillText(totalStr, startX + scoreW, ty + 432);

    const statY = ty + 490;
    const statGap = 18;
    const statW = (tw - 88 - statGap * 2) / 3;
    const statH = 110;
    const stats = [
      { val: `${accuracy}%`, label: lang === 'th' ? 'ความแม่นยำ' : 'Accuracy', color: '#211D1A' },
      { val: `${streak}`, label: lang === 'th' ? 'สตรีควันนี้' : 'Streak', color: '#B68B58' },
      { val: `${missedCount}`, label: lang === 'th' ? 'ส่งเข้าแก้มือ' : 'To Revenge', color: '#C47E66' },
    ];

    stats.forEach((st, idx) => {
      const sx = tx + 44 + idx * (statW + statGap);
      drawRoundRect(ctx, sx, statY, statW, statH, 20);
      ctx.fillStyle = '#F7F4EC';
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.fillStyle = st.color;
      ctx.font = `600 34px ${sansFont}`;
      ctx.fillText(st.val, sx + statW / 2, statY + 54);

      ctx.fillStyle = '#6E655B';
      ctx.font = `500 18px ${sansFont}`;
      ctx.fillText(st.label, sx + statW / 2, statY + 86);
    });

    const tearY = ty + 656;
    ctx.save();
    drawRoundRect(ctx, tx + 2, ty + 2, tw - 4, th - 4, 34);
    ctx.clip();
    ctx.fillStyle = '#F7F4EC';
    ctx.fillRect(tx, tearY, tw, ty + th - tearY);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.setLineDash([10, 10]);
    ctx.moveTo(tx + 24, tearY);
    ctx.lineTo(tx + tw - 24, tearY);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#D3C6B4';
    ctx.stroke();
    ctx.restore();

    [tx, tx + tw].forEach((nx) => {
      ctx.beginPath();
      ctx.arc(nx, tearY, 20, 0, Math.PI * 2);
      ctx.fillStyle = '#F7F4EC';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#D3C6B4';
      ctx.stroke();
    });
    ctx.fillStyle = '#F7F4EC';
    ctx.fillRect(0, tearY - 24, tx - 1, 48);
    ctx.fillRect(tx + tw + 1, tearY - 24, W - (tx + tw), 48);

    ctx.fillStyle = '#6E655B';
    ctx.font = `600 19px ui-monospace, SFMono-Regular, monospace`;
    ctx.textAlign = 'left';
    ctx.fillText(lang === 'th' ? 'บันทึกคำศัพท์รอบนี้' : 'VOCABULARY LOG', tx + 44, tearY + 58);
    ctx.textAlign = 'right';
    ctx.fillText(`${quizLogs.length} WORDS`, tx + tw - 44, tearY + 58);

    let cx = tx + 44;
    let cy = tearY + 86;
    const maxRight = tx + tw - 44;
    const pillH = 46;
    const pillGapX = 12;
    const pillGapY = 14;

    ctx.font = `500 21px ${sansFont}`;
    ctx.textAlign = 'left';

    quizLogs.forEach((item) => {
      const symbol = item.correct ? '✓ ' : '✕ ';
      const text = `${symbol}${item.word}`;
      const textW = ctx.measureText(text).width;
      const pw = textW + 32;

      if (cx + pw > maxRight) {
        cx = tx + 44;
        cy += pillH + pillGapY;
      }

      if (cy + pillH < ty + th - 84) {
        drawRoundRect(ctx, cx, cy, pw, pillH, 23);
        ctx.fillStyle = item.correct ? '#EAF3ED' : '#F8EDE8';
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = item.correct ? '#C6DDD0' : '#E5C6B8';
        ctx.stroke();

        ctx.fillStyle = item.correct ? '#355A44' : '#83422D';
        ctx.fillText(text, cx + 16, cy + 30);
        cx += pw + pillGapX;
      }
    });

    ctx.fillStyle = '#A49A8C';
    ctx.font = `600 17px ui-monospace, SFMono-Regular, monospace`;
    ctx.textAlign = 'left';
    ctx.fillText('CURIO • EDITORIAL VOCABULARY PLATFORM', tx + 44, ty + th - 36);
    ctx.textAlign = 'right';
    ctx.fillText('KEEP FOR REVIEW', tx + tw - 44, ty + th - 36);

    const link = document.createElement('a');
    link.download = `curio-ticket-${ticketSerial.toLowerCase()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();

    setSavedPng(true);
    setTimeout(() => setSavedPng(false), 2200);
  };

  const tracked = words.filter((w) => progress.cards[w.id]);
  const dueWords = tracked.filter((w) => statusOf(progress.cards[w.id], today) === 'due');
  const masteredCount = tracked.filter((w) => statusOf(progress.cards[w.id], today) === 'mastered').length;
  const fighting = tracked
    .filter((w) => statusOf(progress.cards[w.id], today) !== 'mastered')
    .sort((a, b) => progress.cards[a.id].due.localeCompare(progress.cards[b.id].due));
  const sessionWord = session ? words.find((w) => w.id === session.ids[session.i]) : undefined;

  const collectedCount = useMemo(
    () => words.filter((w) => getStampTier(w.id, progress.cards[w.id], today, solvedIds) !== 'none').length,
    [words, progress.cards, today, solvedIds]
  );
  const progressPct = words.length ? Math.round((collectedCount / words.length) * 100) : 0;

  const questionFor = (id: string) => buildQuestion(words.find((w) => w.id === id)!, progress.cards[id], words);

  const startRevenge = () => {
    const ids = dueWords.map((w) => w.id);
    if (ids.length) setSession({ ids, i: 0, q: questionFor(ids[0]), picked: null, won: 0, done: false });
  };

  const answerRevenge = (opt: string) => {
    if (!session || session.picked !== null) return;
    const correct = opt === session.q.answer;
    recordAnswer(session.ids[session.i], correct);
    setSession({ ...session, picked: opt, won: session.won + (correct ? 1 : 0) });
  };

  const nextRevenge = () => {
    if (!session) return;
    const i = session.i + 1;
    if (i >= session.ids.length) setSession({ ...session, done: true });
    else setSession({ ...session, i, q: questionFor(session.ids[i]), picked: null });
  };

  const renderAudioControl = (wordText: string, stopBubble = false) => {
    if (!speechSupported) return null;
    const isPlaying = speakingText === wordText;
    return (
      <div
        className="inline-flex items-center rounded-full bg-paper border border-line p-0.5"
        onClick={(e) => {
          if (stopBubble) e.stopPropagation();
        }}
      >
        <button
          type="button"
          onClick={(e) => {
            if (stopBubble) e.stopPropagation();
            speakWord(wordText);
          }}
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
            isPlaying ? 'bg-ink text-surface' : 'text-ink hover:bg-surface'
          }`}
          aria-label={`Listen to ${wordText}`}
        >
          <Volume2 className={`w-3.5 h-3.5 ${isPlaying ? 'animate-pulse text-accent' : 'text-accent'}`} />
          <span>{lang === 'th' ? 'ฟังเสียง' : 'Listen'}</span>
        </button>
        <button
          type="button"
          onClick={(e) => {
            if (stopBubble) e.stopPropagation();
            const nextAccent: AccentMode = accent === 'us' ? 'uk' : 'us';
            setAccent(nextAccent);
            speakWord(wordText, nextAccent);
          }}
          className="px-2.5 py-1 rounded-full text-[11px] font-semibold tracking-wider text-ink-secondary hover:text-ink transition cursor-pointer"
          title={lang === 'th' ? 'สลับสำเนียง US / UK' : 'Switch US / UK accent'}
        >
          {accent.toUpperCase()}
        </button>
      </div>
    );
  };

  if (envMissing) {
    return (
      <main className="min-h-screen bg-paper text-ink flex items-center justify-center p-6">
        <div className="curio-panel max-w-md w-full rounded-[20px] p-6 space-y-3">
          <div className="flex items-center gap-2 text-terracotta-ink font-semibold">
            <AlertTriangle className="w-5 h-5 text-terracotta" />
            <span>ยังไม่ได้ใส่คีย์ Supabase ในไฟล์ .env.local</span>
          </div>
          <p className="text-[14px] text-ink-secondary leading-relaxed">
            กรุณาเปิดไฟล์ <code className="bg-surface-muted px-1.5 py-0.5 rounded text-ink">.env.local</code> แล้วใส่{' '}
            <code className="bg-surface-muted px-1.5 py-0.5 rounded text-ink">NEXT_PUBLIC_SUPABASE_URL</code> กับ{' '}
            <code className="bg-surface-muted px-1.5 py-0.5 rounded text-ink">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>{' '}
            จากนั้นกดหยุด Terminal (<kbd>Ctrl + C</kbd>) แล้วรัน{' '}
            <code className="bg-surface-muted px-1.5 py-0.5 rounded text-ink">npm run dev</code> ใหม่อีกครั้ง
          </p>
        </div>
      </main>
    );
  }

  const activeExamMeta = EXAMS.find((e) => e.key === activeExam) ?? EXAMS[0];

  return (
    <div className="min-h-screen bg-paper text-ink overflow-x-clip selection:bg-accent-soft">
      {/* GLOBAL APPLICATION HEADER */}
      <header className="sticky top-0 z-30 bg-paper/92 backdrop-blur-md border-b border-line">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-8 h-8 rounded-[10px] bg-ink text-surface flex items-center justify-center shrink-0">
              <span className="font-editorial text-[20px] leading-none">C</span>
            </div>
            <div className="flex items-baseline gap-2.5 min-w-0">
              <h1 className="font-editorial text-[26px] leading-none tracking-tight text-ink">
                Curio
              </h1>
              <span className="hidden md:inline text-[12px] text-ink-secondary truncate border-l border-line-strong pl-2.5">
                {lang === 'th' ? 'คลังศัพท์เชิงลึก TGAT • A-Level • TOEIC' : 'Where vocabulary becomes an experience'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-full bg-surface border border-line text-xs font-medium text-ink"
              title={lang === 'th' ? 'สตรีคการเรียนต่อเนื่อง' : 'Daily learning streak'}
            >
              <Flame className="w-3.5 h-3.5 text-accent" />
              <span className="tabular-nums">{streak}</span>
            </div>

            <ThemeSwitcher />

            <button
              type="button"
              onClick={handleToggleStudyMode}
              className={`hidden md:inline-flex h-8 px-2.5 sm:px-3 rounded-full text-xs font-medium items-center gap-1.5 cursor-pointer transition ${
                studyMode === 'sprint'
                  ? 'bg-terracotta-soft border border-terracotta-border text-terracotta-ink'
                  : 'bg-surface border border-line text-ink-secondary hover:text-ink hover:border-line-strong'
              }`}
              title={lang === 'th' ? 'สลับโหมดสบาย / สปรินต์ 60 วินาที' : 'Toggle Cozy / Sprint 60s mode'}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">
                {studyMode === 'cozy'
                  ? lang === 'th'
                    ? 'โหมดสบาย'
                    : 'Cozy'
                  : lang === 'th'
                  ? 'สปรินต์ 60วิ'
                  : 'Sprint 60s'}
              </span>
              <span className="sm:hidden">{studyMode === 'cozy' ? (lang === 'th' ? 'สบาย' : 'Cozy') : '60s'}</span>
            </button>

            <button
              type="button"
              onClick={() => setLargeText((v) => !v)}
              className={`hidden sm:inline-flex items-center justify-center h-8 px-2.5 rounded-full text-xs font-medium border cursor-pointer transition ${
                largeText
                  ? 'bg-accent-soft border-accent-border text-accent-ink'
                  : 'bg-surface border-line text-ink-secondary hover:text-ink'
              }`}
              title={lang === 'th' ? 'ปรับขนาดตัวหนังสือ ปกติ / ใหญ่' : 'Toggle text size'}
            >
              {largeText ? 'A+' : 'A'}
            </button>

            <button
              type="button"
              onClick={() => setLang((l) => (l === 'th' ? 'en' : 'th'))}
              className="h-8 px-2.5 rounded-full bg-surface border border-line text-xs font-semibold text-ink hover:border-line-strong transition cursor-pointer"
            >
              {lang === 'th' ? 'TH' : 'EN'}
            </button>

            <Link
              href="/pro"
              className="btn-primary h-8 px-3 sm:px-3.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Lock className="w-3 h-3 text-accent-soft" />
              <span>Pro</span>
            </Link>
          </div>
        </div>

        {/* Desktop Unified Horizontal Navigation */}
        <div className="hidden md:block border-t border-line/70 bg-paper/75">
          <nav
            aria-label="Primary navigation"
            className="max-w-[1160px] mx-auto px-6 lg:px-8 flex items-center gap-8"
          >
            {[
              { key: 'map' as TabKey, icon: Compass, th: 'สำรวจคำ', en: 'Word Explorer', badge: null },
              { key: 'quiz' as TabKey, icon: Brain, th: 'ควิซคำลวง', en: 'Trap Quiz', badge: null },
              {
                key: 'revenge' as TabKey,
                icon: Swords,
                th: 'แก้มือ',
                en: 'Word Revenge',
                badge: dueWords.length > 0 ? dueWords.length : null,
              },
              {
                key: 'vault' as TabKey,
                icon: Bookmark,
                th: 'คลัง',
                en: 'Vocabulary Vault',
                badge: words.length > 0 ? `${collectedCount}/${words.length}` : null,
              },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.key);
                    if (tab.key === 'quiz') startQuiz();
                  }}
                  className={`relative py-3 text-[14px] font-medium inline-flex items-center gap-2 transition cursor-pointer ${
                    active ? 'text-ink' : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${active ? 'text-accent' : 'text-ink-secondary/75'}`} />
                  <span>{lang === 'th' ? tab.th : tab.en}</span>
                  {tab.badge !== null && (
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full tabular-nums ${
                        tab.key === 'revenge'
                          ? 'bg-warning-soft text-warning-ink'
                          : 'bg-surface-muted text-ink-secondary'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                  {active && (
                    <span className="absolute bottom-0 inset-x-0 h-[2px] bg-ink rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Mobile Fixed Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 grid grid-cols-4 bg-surface/95 backdrop-blur-md border-t border-line px-2 pt-1.5 pb-[calc(0.45rem+env(safe-area-inset-bottom))]"
      >
        {[
          { key: 'map' as TabKey, icon: Compass, th: 'สำรวจคำ', en: 'Explore', count: 0 },
          { key: 'quiz' as TabKey, icon: Brain, th: 'ควิซคำลวง', en: 'Quiz', count: 0 },
          { key: 'revenge' as TabKey, icon: Swords, th: 'แก้มือ', en: 'Revenge', count: dueWords.length },
          { key: 'vault' as TabKey, icon: Bookmark, th: 'คลัง', en: 'Vault', count: vaultIds.length },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setActiveTab(tab.key);
                if (tab.key === 'quiz') startQuiz();
              }}
              className={`relative flex flex-col items-center justify-center gap-1 min-h-[52px] rounded-xl text-[11px] font-medium transition cursor-pointer ${
                active ? 'text-ink bg-paper' : 'text-ink-secondary'
              }`}
            >
              <div className="relative">
                <Icon className={`w-[18px] h-[18px] ${active ? 'text-accent' : ''}`} />
                {tab.count > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-ink text-surface text-[10px] font-semibold flex items-center justify-center tabular-nums">
                    {tab.count}
                  </span>
                )}
              </div>
              <span className="truncate max-w-full px-1">{lang === 'th' ? tab.th : tab.en}</span>
            </button>
          );
        })}
      </nav>

      <main className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-28 md:py-10">
        {errorMsg && (
          <div className="mb-6 rounded-2xl bg-error-soft border border-error-border px-5 py-4 flex items-start gap-3 text-[14px] text-error-ink">
            <AlertTriangle className="w-5 h-5 text-error shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">
                {lang === 'th' ? 'ดึงข้อมูลคำศัพท์จาก Supabase ไม่สำเร็จ' : 'Failed to load vocabulary from Supabase'}
              </p>
              <p className="text-[13px] mt-0.5 opacity-90">{errorMsg}</p>
            </div>
          </div>
        )}

        {loading && (
          <div className="curio-panel rounded-[20px] p-14 text-center space-y-3">
            <div className="w-8 h-8 rounded-full border-2 border-line border-t-accent animate-spin mx-auto" />
            <p className="text-[14px] text-ink-secondary">
              {lang === 'th' ? 'กำลังจัดเตรียมคลังคำศัพท์ Curio...' : 'Preparing your Curio vocabulary archive...'}
            </p>
          </div>
        )}

        {/* TAB 1: WORD EXPLORER */}
        {!loading && activeTab === 'map' && (
          <>
            <GrowthHubBar
              words={words}
              activeExam={activeExam}
              urgencyPack={urgencyPack}
              onChangePack={(pack) => {
                setUrgencyPack(pack);
                setSelectedWordId(null);
                setInlineChoice(null);
              }}
              progress={progress}
              solvedIds={solvedIds}
              today={today}
              lang={lang}
              supabase={supabase}
              onRecordDailyAnswer={(wordId, word, exam, correct) => {
                recordAnswer(wordId, correct);
                appendQuizLogs([
                  { id: wordId, word, exam, correct, timestamp: new Date().toISOString() },
                ]);
              }}
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
              <aside className="lg:col-span-4 xl:col-span-3 space-y-6 lg:sticky lg:top-[128px]">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-secondary/75">
                      {lang === 'th' ? 'เลือกชุดข้อสอบ' : 'Exam Track'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCuriosityMode((v) => !v)}
                      className={`inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full border transition cursor-pointer ${
                        curiosityMode
                          ? 'bg-accent-soft border-accent-border text-accent-ink'
                          : 'bg-surface border-line text-ink-secondary'
                      }`}
                    >
                      {curiosityMode ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      <span>
                        {curiosityMode
                          ? lang === 'th'
                            ? 'ทายก่อนเปิด'
                            : 'Curiosity On'
                          : lang === 'th'
                          ? 'เปิดเฉลยเลย'
                          : 'Show All'}
                      </span>
                    </button>
                  </div>

                  <div className="grid grid-cols-3 p-1 rounded-[14px] bg-surface-muted border border-line">
                    {EXAMS.map((ex) => {
                      const active = activeExam === ex.key;
                      return (
                        <button
                          key={ex.key}
                          type="button"
                          onClick={() => handleSelectExam(ex.key)}
                          className={`py-2 px-2 rounded-[10px] text-[13px] font-semibold transition cursor-pointer ${
                            active
                              ? 'bg-surface text-ink shadow-xs'
                              : 'text-ink-secondary hover:text-ink'
                          }`}
                        >
                          {ex.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[13px] text-ink-secondary px-0.5">
                    {lang === 'th' ? activeExamMeta.subTh : activeExamMeta.subEn}
                  </p>
                </div>

                {words.length > 0 && (
                  <div className="space-y-2 pb-5 border-b border-line">
                    <div className="flex items-baseline justify-between text-[13px]">
                      <span className="text-ink-secondary">
                        {lang === 'th' ? 'ความคืบหน้าการฝึก' : 'Learning Progress'}
                      </span>
                      <span className="font-semibold text-ink tabular-nums">
                        {collectedCount}/{words.length}{' '}
                        <span className="text-ink-secondary font-normal">({progressPct}%)</span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-surface-muted overflow-hidden">
                      <div
                        className="h-full bg-success rounded-full transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  <div className="flex items-center justify-between px-0.5">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-secondary/75">
                      {lang === 'th'
                        ? `สารบัญคำศัพท์ (${examWords.length}/${baseExamWords.length})`
                        : `Word Index (${examWords.length}/${baseExamWords.length})`}
                    </span>
                    {(searchQuery.trim() !== '' || statusFilter !== 'all') && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setStatusFilter('all');
                        }}
                        className="text-[11px] font-medium text-accent-ink hover:underline cursor-pointer"
                      >
                        {lang === 'th' ? 'ล้างตัวกรอง' : 'Reset'}
                      </button>
                    )}
                  </div>

                  {/* Search Input (16px on mobile prevents iOS Safari auto-zoom) */}
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-ink-secondary/70" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={
                        lang === 'th'
                          ? 'ค้นหาคำศัพท์, ความหมาย หรือคำแฝด...'
                          : 'Search word, meaning, or trap...'
                      }
                      aria-label={lang === 'th' ? 'ค้นหาคำศัพท์' : 'Search vocabulary'}
                      className="w-full h-9 pl-9 pr-8 rounded-xl bg-surface border border-line focus:border-accent focus:outline-none text-[16px] sm:text-[13px] text-ink placeholder:text-ink-secondary/60 transition"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label={lang === 'th' ? 'ล้างคำค้นหา' : 'Clear search'}
                        className="!min-h-0 !min-w-0 absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full text-ink-secondary hover:text-ink hover:bg-surface-muted flex items-center justify-center transition cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Status Filter Pills */}
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { key: 'all' as StatusFilter, th: 'ทั้งหมด', en: 'All', count: statusCounts.all },
                        { key: 'unstarted' as StatusFilter, th: 'ยังไม่ฝึก', en: 'New', count: statusCounts.unstarted },
                        { key: 'review' as StatusFilter, th: 'ต้องทวน', en: 'Review', count: statusCounts.review },
                        { key: 'mastered' as StatusFilter, th: 'ผ่านแล้ว', en: 'Done', count: statusCounts.mastered },
                      ]
                    ).map((f) => {
                      const active = statusFilter === f.key;
                      return (
                        <button
                          key={f.key}
                          type="button"
                          onClick={() => setStatusFilter(f.key)}
                          className={`!min-h-0 !min-w-0 px-2.5 py-1 rounded-full text-[11px] font-medium border transition cursor-pointer inline-flex items-center gap-1 ${
                            active
                              ? 'bg-ink text-surface border-ink'
                              : 'bg-surface border-line text-ink-secondary hover:border-line-strong hover:text-ink'
                          }`}
                        >
                          <span>{lang === 'th' ? f.th : f.en}</span>
                          <span
                            className={`tabular-nums text-[10px] ${
                              active ? 'opacity-80' : 'text-ink-secondary/75'
                            }`}
                          >
                            {f.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex lg:flex-col gap-2 lg:gap-1 overflow-x-auto lg:overflow-y-auto lg:max-h-[420px] pb-1 lg:pb-0 lg:pr-1 -mx-1 px-1 lg:mx-0 lg:px-0">
                    {examWords.map((item, idx) => {
                      const selected = currentWord?.id === item.id;
                      const saved = vaultIds.includes(item.id);
                      const tier = getStampTier(item.id, progress.cards[item.id], today, solvedIds);
                      const needsRevenge =
                        progress.cards[item.id] && statusOf(progress.cards[item.id], today) !== 'mastered';
                      const itemRevealed = !curiosityMode || revealedIds.includes(item.id);

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectWord(item.id)}
                          className={`shrink-0 lg:shrink lg:w-full text-left rounded-[14px] px-3.5 py-3 transition cursor-pointer flex items-center justify-between gap-3 border ${
                            selected
                              ? 'bg-surface border-line-strong shadow-xs'
                              : 'bg-transparent border-transparent hover:bg-surface-muted/60'
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span
                              className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                                tier === 'gold'
                                  ? 'bg-ink'
                                  : tier === 'emerald' || tier === 'bronze'
                                  ? 'bg-success'
                                  : needsRevenge
                                  ? 'bg-warning'
                                  : 'bg-line-strong'
                              }`}
                            />
                            <div className="min-w-0">
                              <div className="flex items-baseline gap-2">
                                <span className="text-[11px] font-mono text-ink-secondary/75">
                                  {String(idx + 1).padStart(2, '0')}
                                </span>
                                <span
                                  className={`font-editorial text-[20px] leading-tight truncate ${
                                    selected ? 'text-ink' : 'text-ink/80'
                                  }`}
                                >
                                  {item.word}
                                </span>
                              </div>
                              <p className="hidden lg:block text-[12px] text-ink-secondary mt-0.5 truncate">
                                {itemRevealed
                                  ? item.thai
                                  : lang === 'th'
                                  ? 'แตะเพื่อเปิดเฉลย'
                                  : 'Tap to reveal'}
                              </p>
                            </div>
                          </div>

                          {saved && (
                            <Bookmark className="w-3.5 h-3.5 fill-accent text-accent shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="hidden lg:block rounded-[16px] bg-surface-muted/60 border border-line p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-ink">
                      {lang === 'th' ? `ชุดเพิ่มเติม ${activeExam}` : `More in ${activeExam}`}
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-accent-soft text-accent-ink">
                      Pro
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {PRO_PREVIEWS[activeExam].map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => setShowUnlockModal(true)}
                        className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full bg-surface border border-line text-ink-secondary hover:border-accent hover:text-ink transition cursor-pointer"
                      >
                        <Lock className="w-2.5 h-2.5 text-ink-secondary/75" />
                        <span>{w}</span>
                      </button>
                    ))}
                  </div>
                  <Link
                    href="/pro"
                    className="inline-block text-[12px] font-medium text-accent-ink hover:underline"
                  >
                    {lang === 'th' ? 'เปิดห้องแล็บ Curio Pro →' : 'Explore Curio Pro Lab →'}
                  </Link>
                </div>
              </aside>

              <div className="lg:col-span-8 xl:col-span-9 space-y-6 min-w-0">
                {currentWord ? (
                  !isRevealed ? (
                    <section
                      onClick={() => revealWord(currentWord.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          revealWord(currentWord.id);
                        }
                      }}
                      className="curio-panel group rounded-[24px] p-8 sm:p-12 lg:p-14 text-center space-y-7 transition hover:border-line-strong cursor-pointer"
                    >
                      <div className="flex items-center justify-center gap-2.5 text-[12px] text-ink-secondary flex-wrap">
                        <span className="font-semibold px-3 py-0.5 rounded-full bg-accent-soft text-accent-ink">
                          {currentWord.exam}
                        </span>
                        <span className="text-line-strong">/</span>
                        <span className="font-mono text-ink-secondary/75">
                          {String(currentIdx + 1).padStart(2, '0')} of {String(examWords.length).padStart(2, '0')}
                        </span>
                        {currentWord.ipa && (
                          <>
                            <span className="text-line-strong">/</span>
                            <span className="text-ink-secondary">{currentWord.ipa}</span>
                          </>
                        )}
                      </div>

                      <div className="space-y-3 py-2">
                        <h2 className="font-editorial text-[48px] sm:text-[60px] lg:text-[72px] leading-[1.04] tracking-tight text-ink">
                          {currentWord.word}
                        </h2>
                        <div className="flex items-center justify-center gap-3 flex-wrap">
                          <span className="font-editorial italic text-[18px] text-ink-secondary">
                            {currentWord.pos}
                          </span>
                          {renderAudioControl(currentWord.word, true)}
                        </div>
                      </div>

                      <div className="max-w-lg mx-auto rounded-[18px] bg-paper border border-line px-6 py-5 space-y-1.5">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent-ink">
                          {lang === 'th' ? 'ชวนคิดก่อนเปิดเฉลย' : 'Curiosity Check'}
                        </p>
                        <p className="text-[15px] sm:text-[16px] text-ink leading-relaxed">
                          {getCuriosityHook(currentWord, lang)}
                        </p>
                      </div>

                      <div className="pt-1">
                        <span className="btn-primary inline-flex items-center gap-2 px-6 py-3 rounded-xl text-[14px] font-medium">
                          <Sparkles className="w-4 h-4 text-accent-soft" />
                          <span>
                            {lang === 'th'
                              ? 'คลี่ความหมายและจุดเปรียบเทียบ'
                              : 'Reveal meaning & trap analysis'}
                          </span>
                        </span>
                      </div>
                    </section>
                  ) : (
                    <article className="curio-fade-slide curio-panel rounded-[24px] overflow-hidden">
                      <div className="px-6 pt-6 pb-0 sm:px-8 sm:pt-8 lg:px-10 lg:pt-10 space-y-6">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <span className="text-[12px] font-semibold px-3 py-0.5 rounded-full bg-accent-soft text-accent-ink">
                              {currentWord.exam}
                            </span>
                            {(() => {
                              const tier = getStampTier(
                                currentWord.id,
                                progress.cards[currentWord.id],
                                today,
                                solvedIds
                              );
                              if (tier === 'none') return null;
                              const m = STAMP_META[tier];
                              return (
                                <span
                                  className={`inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full ${m.badgeCls}`}
                                >
                                  <Award className="w-3 h-3" />
                                  <span>{m[lang]}</span>
                                </span>
                              );
                            })()}
                            {currentWord.ipa && (
                              <span className="text-[13px] text-ink-secondary">
                                {currentWord.ipa}
                              </span>
                            )}
                            {renderAudioControl(currentWord.word)}
                          </div>

                          <div className="flex items-center gap-2">
                            {curiosityMode && (
                              <button
                                type="button"
                                onClick={() => hideWord(currentWord.id)}
                                className="btn-tertiary inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[10px] text-xs font-medium cursor-pointer"
                                title={lang === 'th' ? 'พับเก็บเพื่อลองทายใหม่' : 'Fold card'}
                              >
                                <EyeOff className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">{lang === 'th' ? 'พับเก็บ' : 'Fold'}</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => toggleVault(currentWord.id)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] text-xs font-medium border transition cursor-pointer ${
                                vaultIds.includes(currentWord.id)
                                  ? 'bg-accent-soft border-accent-border text-accent-ink'
                                  : 'btn-secondary'
                              }`}
                            >
                              <Bookmark
                                className={`w-3.5 h-3.5 ${
                                  vaultIds.includes(currentWord.id) ? 'fill-accent text-accent' : 'text-ink-secondary'
                                }`}
                              />
                              <span>
                                {vaultIds.includes(currentWord.id)
                                  ? lang === 'th'
                                    ? 'บันทึกแล้ว'
                                    : 'Saved'
                                  : lang === 'th'
                                  ? 'บันทึกเข้าคลัง'
                                  : 'Save'}
                              </span>
                            </button>
                          </div>
                        </div>

                        <div className="space-y-2.5">
                          <div className="flex items-baseline gap-3.5 flex-wrap">
                            <h2 className="font-editorial text-[46px] sm:text-[58px] lg:text-[68px] leading-[1.02] tracking-tight text-ink">
                              {currentWord.word}
                            </h2>
                            <span className="font-editorial italic text-[20px] sm:text-[22px] text-ink-secondary">
                              {currentWord.pos}
                            </span>
                          </div>
                          <p className="text-[18px] sm:text-[20px] text-ink leading-relaxed max-w-2xl">
                            {currentWord.thai}
                          </p>
                        </div>

                        <div className="flex items-center gap-6 sm:gap-8 border-b border-line overflow-x-auto -mx-6 px-6 sm:mx-0 sm:px-0">
                          {[
                            {
                              key: 'traps' as CardLens,
                              icon: Layers,
                              th: 'คำแฝด & จับคำ',
                              en: 'Traps & Relations',
                            },
                            {
                              key: 'roots' as CardLens,
                              icon: BookOpen,
                              th: 'รากศัพท์',
                              en: 'Root Tree',
                            },
                            {
                              key: 'cloze' as CardLens,
                              icon: Brain,
                              th: 'ลองข้อสอบ',
                              en: 'Cloze Practice',
                            },
                          ].map((lens) => {
                            const Icon = lens.icon;
                            const active = activeLens === lens.key;
                            return (
                              <button
                                key={lens.key}
                                type="button"
                                onClick={() => setActiveLens(lens.key)}
                                className={`relative shrink-0 pb-3.5 pt-1 inline-flex items-center gap-2 text-[14px] font-medium transition cursor-pointer ${
                                  active ? 'text-ink' : 'text-ink-secondary hover:text-ink'
                                }`}
                              >
                                <Icon className={`w-4 h-4 ${active ? 'text-accent' : 'text-ink-secondary/75'}`} />
                                <span>{lang === 'th' ? lens.th : lens.en}</span>
                                {active && (
                                  <span className="absolute bottom-0 inset-x-0 h-[2px] bg-ink rounded-full" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="p-6 sm:p-8 lg:p-10">
                        {activeLens === 'traps' && (
                          <ConnectedWordsStage
                            key={currentWord.id}
                            word={currentWord}
                            lang={lang}
                            speechSupported={speechSupported}
                            speakingText={speakingText}
                            speakingPair={speakingPair}
                            onSpeak={(txt) => speakWord(txt)}
                            onSpeakPair={(a, b) => speakPair(a, b)}
                          />
                        )}

                        {activeLens === 'roots' && (
                          <RootTreeStage
                            key={currentWord.id}
                            word={currentWord}
                            lang={lang}
                            speechSupported={speechSupported}
                            speakingText={speakingText}
                            onSpeak={(txt) => speakWord(txt)}
                            onSwitchLens={(lens) => setActiveLens(lens)}
                          />
                        )}

                        {activeLens === 'cloze' && (
                          <div className="curio-fade-slide space-y-6 max-w-2xl">
                            {currentWord.cloze?.sentence ? (
                              <>
                                <div className="flex items-center justify-between gap-3">
                                  <div>
                                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-accent-ink">
                                      {lang === 'th' ? 'ฝึกเติมคำในบริบท' : 'Contextual Practice'}
                                    </p>
                                    <h3 className="text-[18px] font-semibold text-ink mt-0.5">
                                      {lang === 'th' ? 'เลือกคำที่ถูกต้องสำหรับประโยคนี้' : 'Choose the right word for this context'}
                                    </h3>
                                  </div>
                                  {inlineChoice !== null && (
                                    <button
                                      type="button"
                                      onClick={() => setInlineChoice(null)}
                                      className="btn-secondary px-3 py-1.5 rounded-[10px] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                                    >
                                      <RotateCcw className="w-3.5 h-3.5" />
                                      <span>{lang === 'th' ? 'ทำอีกครั้ง' : 'Retry'}</span>
                                    </button>
                                  )}
                                </div>

                                <p className="font-editorial text-[24px] sm:text-[28px] leading-[1.45] text-ink">
                                  {currentWord.cloze.sentence}
                                </p>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                  {currentWord.cloze.options.map((opt, idx) => {
                                    const answered = inlineChoice !== null;
                                    const isCorrect = idx === currentWord.cloze.answer_index;
                                    const isSelected = inlineChoice === idx;
                                    const letter = String.fromCharCode(65 + idx);

                                    let cls =
                                      'bg-surface border-line text-ink hover:border-accent hover:bg-paper';
                                    if (answered && isCorrect) {
                                      cls =
                                        'curio-success-pop bg-success-soft border-success-border text-success-ink font-medium';
                                    } else if (answered && isSelected && !isCorrect) {
                                      cls =
                                        'curio-gentle-shake bg-error-soft border-error-border text-error-ink';
                                    } else if (answered) {
                                      cls = 'bg-surface border-line text-ink-secondary/75';
                                    }

                                    return (
                                      <button
                                        key={opt}
                                        type="button"
                                        disabled={answered}
                                        onClick={() => handleInlineAnswer(idx)}
                                        className={`min-h-[54px] px-4 py-3 rounded-[14px] border text-left text-[15px] flex items-center justify-between gap-3 transition cursor-pointer disabled:cursor-default ${cls}`}
                                      >
                                        <span className="flex items-center gap-3">
                                          <span className="w-6 h-6 rounded-full bg-surface-muted text-ink-secondary text-[11px] font-semibold flex items-center justify-center shrink-0">
                                            {letter}
                                          </span>
                                          <span>{opt}</span>
                                        </span>
                                        {answered && isCorrect && (
                                          <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
                                        )}
                                        {answered && isSelected && !isCorrect && (
                                          <XCircle className="w-4 h-4 text-error shrink-0" />
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>

                                {inlineChoice !== null && (
                                  <div className="curio-fade-slide rounded-2xl bg-paper border border-line p-5 space-y-1.5">
                                    <p className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                                      {inlineChoice === currentWord.cloze.answer_index
                                        ? lang === 'th'
                                          ? 'ถูกต้อง — คำอธิบายบริบท'
                                          : 'Correct — Context Explanation'
                                        : lang === 'th'
                                        ? 'เกือบถูก — บันทึกเข้าแก้มือแล้ว'
                                        : 'Not quite — Saved for Review'}
                                    </p>
                                    <p className="text-[15px] text-ink leading-relaxed">
                                      {lang === 'th'
                                        ? currentWord.cloze.explanation_th
                                        : currentWord.cloze.explanation_en}
                                    </p>
                                  </div>
                                )}
                              </>
                            ) : (
                              <p className="text-sm text-ink-secondary py-8 text-center">
                                {lang === 'th' ? 'ยังไม่มีโจทย์สำหรับคำนี้' : 'No cloze question available.'}
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="px-6 py-4 sm:px-8 lg:px-10 bg-paper/70 border-t border-line flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => stepWord(-1)}
                          className="btn-secondary inline-flex items-center gap-2 px-4 py-2 rounded-[10px] text-[13px] font-medium cursor-pointer"
                        >
                          <ArrowLeft className="w-4 h-4" />
                          <span>{lang === 'th' ? 'คำก่อนหน้า' : 'Previous'}</span>
                        </button>

                        <div className="hidden sm:flex items-center gap-4 text-[12px] text-ink-secondary/75">
                          <span>
                            <kbd className="px-1.5 py-0.5 rounded bg-surface border border-line font-mono text-[10px] text-ink-secondary">
                              Space
                            </kbd>{' '}
                            {lang === 'th' ? 'เปิด/พับ' : 'Reveal'}
                          </span>
                          <span>
                            <kbd className="px-1.5 py-0.5 rounded bg-surface border border-line font-mono text-[10px] text-ink-secondary">
                              ← →
                            </kbd>{' '}
                            {lang === 'th' ? 'เปลี่ยนคำ' : 'Navigate'}
                          </span>
                          {speechSupported && (
                            <span>
                              <kbd className="px-1.5 py-0.5 rounded bg-surface border border-line font-mono text-[10px] text-ink-secondary">
                                S
                              </kbd>{' '}
                              {lang === 'th' ? 'ฟังเสียง' : 'Audio'}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => stepWord(1)}
                          className="btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-[10px] text-[13px] font-medium cursor-pointer"
                        >
                          <span>{lang === 'th' ? 'คำถัดไป' : 'Next Word'}</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </article>
                  )
                ) : (
                  <div className="curio-panel rounded-[20px] p-10 sm:p-12 text-center space-y-3">
                    <div className="w-10 h-10 rounded-full bg-surface-muted text-ink-secondary flex items-center justify-center mx-auto">
                      <Search className="w-4 h-4" />
                    </div>
                    <p className="text-[15px] font-medium text-ink">
                      {searchQuery.trim()
                        ? lang === 'th'
                          ? `ไม่พบคำที่ตรงกับ "${searchQuery.trim()}" ในชุด ${activeExam}`
                          : `No words matching "${searchQuery.trim()}" in ${activeExam}`
                        : lang === 'th'
                        ? 'ไม่พบคำศัพท์ตามตัวกรองที่เลือก'
                        : 'No words match the selected filter.'}
                    </p>
                    {(searchQuery.trim() !== '' || statusFilter !== 'all') && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setStatusFilter('all');
                        }}
                        className="btn-secondary px-4 py-2 rounded-xl text-xs font-medium cursor-pointer"
                      >
                        {lang === 'th' ? 'แสดงคำศัพท์ทั้งหมดในชุดนี้' : 'Show all words in this track'}
                      </button>
                    )}
                  </div>
                )}

                <div className="lg:hidden rounded-[18px] bg-surface-muted/60 border border-line p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] font-semibold text-ink">
                        {lang === 'th' ? `คำลวงเพิ่มเติมใน ${activeExam}` : `More ${activeExam} traps`}
                      </span>
                      <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-accent-soft text-accent-ink">
                        Curio Pro
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {PRO_PREVIEWS[activeExam].map((w) => (
                        <button
                          key={w}
                          type="button"
                          onClick={() => setShowUnlockModal(true)}
                          className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full bg-surface border border-line text-ink-secondary cursor-pointer"
                        >
                          <Lock className="w-2.5 h-2.5 text-ink-secondary/75" />
                          <span>{w}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <Link
                    href="/pro"
                    className="btn-secondary shrink-0 px-4 py-2 rounded-[10px] text-xs font-medium self-start sm:self-center"
                  >
                    {lang === 'th' ? 'เปิดห้องแล็บ Pro →' : 'Open Pro Lab →'}
                  </Link>
                </div>
              </div>
            </div>
          </>
        )}

        {/* TAB 2: TRAP QUIZ & CURIO TICKET */}
        {!loading && activeTab === 'quiz' && (
          <section className="max-w-[740px] mx-auto">
            {quizPool.length === 0 ? (
              <div className="curio-panel rounded-[20px] p-12 text-center text-sm text-ink-secondary">
                {lang === 'th' ? 'ยังไม่มีคำศัพท์ให้ทดสอบ' : 'No words available for quiz.'}
              </div>
            ) : quizDone ? (
              (() => {
                const persona = ticketPersona(quizScore, quizPool.length, lang);
                const accuracy = quizPool.length ? Math.round((quizScore / quizPool.length) * 100) : 0;
                const missedCount = quizLogs.filter((l) => !l.correct).length;

                return (
                  <div className="curio-fade-slide max-w-[480px] mx-auto space-y-6">
                    <div className="curio-panel rounded-[24px] overflow-hidden border-line-strong">
                      <div className="bg-[#161310] text-[#FAF6F0] px-6 py-4 flex items-center justify-between border-b border-[#C99A45]/30">
                        <div className="flex items-center gap-2">
                          <Ticket className="w-4 h-4 text-[#F1E5D2]" />
                          <span className="text-[11px] font-semibold tracking-[0.16em] uppercase text-[#F1E5D2]">
                            Curio Ticket
                          </span>
                        </div>
                        <span className="text-[12px] font-mono text-[#A49A8C]">{ticketSerial}</span>
                      </div>

                      <div className="px-6 py-8 text-center space-y-4">
                        <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-ink-secondary/75">
                          {ticketDate || 'TODAY'} • {studyMode === 'sprint' ? 'SPRINT 60S' : 'COZY MODE'}
                        </p>

                        <div className="space-y-1">
                          <h2 className="text-[24px] font-semibold tracking-tight text-ink">
                            {persona.title}
                          </h2>
                          <p className="text-[14px] text-ink-secondary">{persona.sub}</p>
                        </div>

                        <div className="py-2 flex items-baseline justify-center gap-2">
                          <span className="font-editorial text-[72px] leading-none tabular-nums text-ink">
                            {quizScore}
                          </span>
                          <span className="font-editorial text-[28px] text-ink-secondary/75">
                            / {quizPool.length}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2.5 pt-2">
                          <div className="rounded-2xl bg-paper border border-line py-3 px-2">
                            <div className="text-[16px] font-semibold tabular-nums text-ink">
                              {accuracy}%
                            </div>
                            <div className="text-[11px] text-ink-secondary mt-0.5">
                              {lang === 'th' ? 'ความแม่นยำ' : 'Accuracy'}
                            </div>
                          </div>
                          <div className="rounded-2xl bg-paper border border-line py-3 px-2">
                            <div className="text-[16px] font-semibold tabular-nums text-accent">
                              {streak}
                            </div>
                            <div className="text-[11px] text-ink-secondary mt-0.5">
                              {lang === 'th' ? 'สตรีควันนี้' : 'Streak'}
                            </div>
                          </div>
                          <div className="rounded-2xl bg-paper border border-line py-3 px-2">
                            <div className="text-[16px] font-semibold tabular-nums text-terracotta">
                              {missedCount}
                            </div>
                            <div className="text-[11px] text-ink-secondary mt-0.5">
                              {lang === 'th' ? 'ส่งเข้าแก้มือ' : 'Missed'}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="relative flex items-center bg-paper">
                        <div className="w-5 h-5 rounded-full bg-paper border-r border-line-strong -ml-2.5 shrink-0" />
                        <div className="w-full border-t border-dashed border-line-strong" />
                        <div className="w-5 h-5 rounded-full bg-paper border-l border-line-strong -mr-2.5 shrink-0" />
                      </div>

                      <div className="px-6 py-5 space-y-3.5 bg-paper/75">
                        <div className="flex items-center justify-between text-[11px] font-mono text-ink-secondary">
                          <span>{lang === 'th' ? 'บันทึกคำศัพท์รอบนี้' : 'VOCABULARY LOG'}</span>
                          <span>{quizLogs.length} WORDS</span>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {quizLogs.map((item, i) => (
                            <span
                              key={`${item.id}-${i}`}
                              className={`inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full border ${
                                item.correct
                                  ? 'bg-success-soft border-success-border text-success-ink'
                                  : 'bg-terracotta-soft border-terracotta-border text-terracotta-ink font-medium'
                              }`}
                            >
                              {item.correct ? (
                                <Check className="w-3 h-3 text-success" />
                              ) : (
                                <XCircle className="w-3 h-3 text-terracotta" />
                              )}
                              <span>{item.word}</span>
                            </span>
                          ))}
                        </div>

                        <div className="pt-2 flex items-center justify-between text-[10px] font-mono text-ink-secondary/75">
                          <span>CURIO • EDITORIAL ARCHIVE</span>
                          <span>KEEP FOR REVIEW</span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={handleDownloadTicketPng}
                        className="btn-primary w-full py-3 px-4 rounded-xl text-[14px] font-medium flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {savedPng ? (
                          <Check className="w-4 h-4 text-success" />
                        ) : (
                          <Download className="w-4 h-4 text-accent-soft" />
                        )}
                        <span>
                          {savedPng
                            ? lang === 'th'
                              ? 'บันทึกรูปตั๋วลงเครื่องแล้ว'
                              : 'Ticket PNG Saved'
                            : lang === 'th'
                            ? 'บันทึกรูปตั๋ว (PNG)'
                            : 'Download Ticket Image (PNG)'}
                        </span>
                      </button>

                      <StoryTicketButton
                        score={quizScore}
                        total={quizPool.length}
                        streak={streak}
                        serial={ticketSerial}
                        dateLabel={ticketDate || 'TODAY'}
                        modeLabel={studyMode === 'sprint' ? 'SPRINT 60S' : 'COZY MODE'}
                        logs={quizLogs}
                        lang={lang}
                      />

                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={handleCopyScore}
                          className="btn-secondary py-2.5 px-4 rounded-xl text-[13px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          {copied ? <Check className="w-4 h-4 text-success" /> : <Copy className="w-4 h-4" />}
                          <span>
                            {copied
                              ? lang === 'th'
                                ? 'คัดลอกแล้ว'
                                : 'Copied'
                              : lang === 'th'
                              ? 'คัดลอกคะแนน'
                              : 'Copy Score'}
                          </span>
                        </button>

                        {missedCount > 0 ? (
                          <button
                            type="button"
                            onClick={() => setActiveTab('revenge')}
                            className="py-2.5 px-4 rounded-xl bg-terracotta-soft border border-terracotta-border text-terracotta-ink hover:opacity-90 text-[13px] font-medium flex items-center justify-center gap-1.5 transition cursor-pointer"
                          >
                            <Swords className="w-4 h-4" />
                            <span>
                              {lang === 'th' ? `แก้มือ ${missedCount} คำ` : `Revenge (${missedCount})`}
                            </span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={startQuiz}
                            className="btn-secondary py-2.5 px-4 rounded-xl text-[13px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <RotateCcw className="w-4 h-4" />
                            <span>{lang === 'th' ? 'ทำควิซอีกครั้ง' : 'Restart Quiz'}</span>
                          </button>
                        )}
                      </div>

                      {missedCount > 0 && (
                        <button
                          type="button"
                          onClick={startQuiz}
                          className="btn-tertiary w-full py-2 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{lang === 'th' ? 'เริ่มทำควิซรอบใหม่' : 'Restart Quiz'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()
            ) : (
              currentQuizWord && (
                <div className="curio-panel rounded-[24px] p-6 sm:p-8 lg:p-10 space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="text-xs font-semibold px-3 py-0.5 rounded-full bg-accent-soft text-accent-ink">
                        {currentQuizWord.exam}
                      </span>
                      <span className="text-[13px] font-mono text-ink-secondary tabular-nums">
                        {String(quizIdx + 1).padStart(2, '0')} / {String(quizPool.length).padStart(2, '0')}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {studyMode === 'sprint' && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-error-soft border border-error-border text-xs font-semibold text-error-ink tabular-nums">
                          <Clock className="w-3.5 h-3.5 text-error" />
                          {timeLeft}s
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={handleToggleStudyMode}
                        className="btn-secondary px-3 py-1 rounded-full text-xs font-medium cursor-pointer"
                      >
                        {studyMode === 'cozy'
                          ? lang === 'th'
                            ? 'โหมดสบาย • ไม่จับเวลา'
                            : 'Cozy • Untimed'
                          : lang === 'th'
                          ? 'สปรินต์ 60วิ'
                          : 'Sprint 60s'}
                      </button>
                    </div>
                  </div>

                  <div className="h-1 w-full rounded-full bg-surface-muted overflow-hidden">
                    <div
                      className="h-full bg-accent transition-all duration-300"
                      style={{ width: `${((quizIdx + 1) / quizPool.length) * 100}%` }}
                    />
                  </div>

                  <div className="py-2 space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-secondary/75">
                      {lang === 'th' ? 'เลือกคำที่เหมาะกับบริบทที่สุด' : 'Select the word that best completes the sentence'}
                    </p>
                    <p className="font-editorial text-[26px] sm:text-[32px] leading-[1.38] text-ink">
                      {currentQuizWord.cloze.sentence}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {currentQuizWord.cloze.options.map((opt, idx) => {
                      const answered = quizChoice !== null;
                      const isCorrect = idx === currentQuizWord.cloze.answer_index;
                      const isSelected = quizChoice === idx;
                      const letter = String.fromCharCode(65 + idx);

                      let cls =
                        'bg-surface border-line text-ink hover:border-accent hover:bg-paper';
                      if (answered && isCorrect) {
                        cls =
                          'curio-success-pop bg-success-soft border-success-border text-success-ink font-medium';
                      } else if (answered && isSelected && !isCorrect) {
                        cls =
                          'curio-gentle-shake bg-error-soft border-error-border text-error-ink';
                      } else if (answered) {
                        cls = 'bg-surface border-line text-ink-secondary/75';
                      }

                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={answered}
                          onClick={() => handleQuizAnswer(idx)}
                          className={`min-h-[56px] px-4 py-3.5 rounded-[14px] border text-left text-[15px] flex items-center justify-between gap-3 transition cursor-pointer disabled:cursor-default ${cls}`}
                        >
                          <span className="flex items-center gap-3">
                            <span className="w-6 h-6 rounded-full bg-surface-muted text-ink-secondary text-[11px] font-semibold flex items-center justify-center shrink-0">
                              {letter}
                            </span>
                            <span>{opt}</span>
                          </span>
                          {answered && isCorrect && (
                            <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
                          )}
                          {answered && isSelected && !isCorrect && (
                            <XCircle className="w-4 h-4 text-error shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {quizChoice !== null && (
                    <div className="curio-fade-slide space-y-4 pt-2 border-t border-line">
                      <div className="rounded-2xl bg-paper border border-line p-5 space-y-1.5">
                        <p
                          className={`text-xs font-semibold ${
                            quizChoice === currentQuizWord.cloze.answer_index
                              ? 'text-success-ink'
                              : 'text-terracotta-ink'
                          }`}
                        >
                          {quizChoice === currentQuizWord.cloze.answer_index
                            ? lang === 'th'
                              ? 'ถูกต้อง'
                              : 'Correct'
                            : lang === 'th'
                            ? 'ตอบพลาด — เก็บเข้าคลังแก้มือให้อัตโนมัติแล้ว'
                            : 'Incorrect — Added to Word Revenge'}
                        </p>
                        <p className="text-[15px] text-ink leading-relaxed">
                          {lang === 'th'
                            ? currentQuizWord.cloze.explanation_th
                            : currentQuizWord.cloze.explanation_en}
                        </p>
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={handleQuizNext}
                          className="btn-primary w-full sm:w-auto px-6 py-3 rounded-xl text-[14px] font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <span>
                            {quizIdx + 1 >= quizPool.length
                              ? lang === 'th'
                                ? 'ออกตั๋วสรุปผล Curio Ticket'
                                : 'View Curio Ticket'
                              : lang === 'th'
                              ? 'ข้อถัดไป'
                              : 'Next Question'}
                          </span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )
            )}
          </section>
        )}

        {/* TAB 3: WORD REVENGE */}
        {!loading && activeTab === 'revenge' && (
          <section className="max-w-[840px] mx-auto space-y-6">
            {session?.done ? (
              <div className="curio-fade-slide curio-panel rounded-[24px] p-8 sm:p-10 text-center space-y-6 max-w-xl mx-auto">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-success-soft text-success-ink">
                  <CheckCircle2 className="w-3.5 h-3.5 text-success" />
                  <span>{lang === 'th' ? 'จบรอบทบทวนแล้ว' : 'Review Session Complete'}</span>
                </span>
                <h2 className="font-editorial text-[36px] sm:text-[42px] leading-tight text-ink">
                  Revenge Completed
                </h2>

                <dl className="grid grid-cols-3 gap-3">
                  {[
                    [session.ids.length, lang === 'th' ? 'คำที่ทบทวน' : 'Reviewed', 'text-ink'],
                    [session.won, lang === 'th' ? 'ตอบถูก' : 'Defeated', 'text-success'],
                    [session.ids.length - session.won, lang === 'th' ? 'ทวนซ้ำพรุ่งนี้' : 'Retry Next', 'text-terracotta'],
                  ].map(([n, label, colorCls]) => (
                    <div key={String(label)} className="rounded-2xl bg-paper border border-line py-4 px-2">
                      <dd className={`font-editorial text-[36px] leading-none tabular-nums ${colorCls}`}>{n}</dd>
                      <dt className="text-[12px] text-ink-secondary mt-2">{label}</dt>
                    </div>
                  ))}
                </dl>

                <button
                  type="button"
                  onClick={() => setSession(null)}
                  className="btn-primary w-full py-3 rounded-xl text-[14px] font-medium cursor-pointer"
                >
                  {lang === 'th' ? 'กลับหน้า Word Revenge' : 'Back to Word Revenge'}
                </button>
              </div>
            ) : session && sessionWord ? (
              <div className="curio-panel rounded-[24px] p-6 sm:p-8 lg:p-10 space-y-6 max-w-[700px] mx-auto">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[13px] font-mono text-ink-secondary tabular-nums">
                    {lang === 'th' ? 'ทบทวนข้อที่' : 'Review'} {session.i + 1} / {session.ids.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSession(null)}
                    className="btn-tertiary px-3 py-1.5 rounded-[10px] text-xs font-medium cursor-pointer"
                  >
                    {lang === 'th' ? 'พักก่อน' : 'Pause'}
                  </button>
                </div>

                <div className="h-1 w-full rounded-full bg-surface-muted overflow-hidden">
                  <div
                    className="h-full bg-success transition-all duration-300"
                    style={{ width: `${((session.i + 1) / session.ids.length) * 100}%` }}
                  />
                </div>

                <div className="space-y-2 py-1">
                  <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-accent-ink">
                    {session.q.kind === 'cloze'
                      ? lang === 'th'
                        ? 'เติมคำให้ถูกบริบท'
                        : 'Fill in the blank'
                      : session.q.kind === 'toWord'
                      ? lang === 'th'
                        ? 'คำศัพท์ใดตรงกับความหมายนี้'
                        : 'Which word matches this meaning?'
                      : lang === 'th'
                      ? 'คำนี้หมายความว่าอย่างไร'
                      : 'What does this word mean?'}
                  </p>
                  <p className="font-editorial text-[26px] sm:text-[32px] leading-[1.38] text-ink">
                    {session.q.prompt}
                  </p>
                </div>

                <div className="space-y-2.5">
                  {session.q.options.map((opt, idx) => {
                    const answered = session.picked !== null;
                    const right = answered && opt === session.q.answer;
                    const bad = answered && opt === session.picked && !right;
                    const letter = String.fromCharCode(65 + idx);
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={answered}
                        onClick={() => answerRevenge(opt)}
                        className={`w-full min-h-[56px] px-4 py-3.5 rounded-[14px] border text-left text-[15px] flex items-center justify-between gap-3 transition cursor-pointer disabled:cursor-default ${
                          right
                            ? 'curio-success-pop bg-success-soft border-success-border text-success-ink font-medium'
                            : bad
                            ? 'curio-gentle-shake bg-error-soft border-error-border text-error-ink'
                            : answered
                            ? 'bg-surface border-line text-ink-secondary/75'
                            : 'bg-surface border-line text-ink hover:border-accent hover:bg-paper'
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          <span className="w-6 h-6 rounded-full bg-surface-muted text-ink-secondary text-[11px] font-semibold flex items-center justify-center shrink-0">
                            {letter}
                          </span>
                          <span>{opt}</span>
                        </span>
                        {right && <CheckCircle2 className="w-4 h-4 text-success shrink-0" />}
                        {bad && <XCircle className="w-4 h-4 text-error shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                {session.picked !== null && (
                  <div className="curio-fade-slide space-y-4 pt-2 border-t border-line" aria-live="polite">
                    <div className="rounded-2xl bg-paper border border-line p-4 text-[14px] leading-relaxed text-ink">
                      <span className="font-editorial text-[20px] mr-2">{sessionWord.word}</span>
                      <span className="text-ink-secondary">{sessionWord.thai}</span>
                      {sessionWord.cloze && (
                        <p className="mt-2 text-ink-secondary">
                          {lang === 'th' ? sessionWord.cloze.explanation_th : sessionWord.cloze.explanation_en}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={nextRevenge}
                      className="btn-primary w-full py-3 rounded-xl text-[14px] font-medium cursor-pointer"
                    >
                      {session.i + 1 >= session.ids.length
                        ? lang === 'th'
                          ? 'สรุปผลการทบทวน'
                          : 'See Results'
                        : lang === 'th'
                        ? 'ข้อถัดไป'
                        : 'Next Word'}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-8">
                <div className="space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-accent-ink">
                    {lang === 'th' ? 'ระบบทบทวนเว้นระยะ (Spaced Repetition)' : 'Spaced Repetition Review'}
                  </p>
                  <h2 className="font-editorial text-[34px] sm:text-[40px] leading-tight text-ink">
                    {lang === 'th' ? 'เปลี่ยนคำที่พลาด ให้จำแม่นขึ้นทุกวัน' : 'Turn Missed Words Into Mastery'}
                  </h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                  <div className="md:col-span-7 rounded-[22px] bg-[#161310] text-[#FAF6F0] border border-[#C99A45]/35 p-7 flex flex-col justify-between gap-6">
                    <div className="space-y-2">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#F1E5D2]">
                        {lang === 'th' ? 'เป้าหมายวันนี้' : "Today's Priority"}
                      </span>
                      <div className="flex items-baseline gap-3">
                        <span className="font-editorial text-[64px] leading-none tabular-nums">
                          {dueWords.length}
                        </span>
                        <span className="text-[15px] text-[#D3C6B4]">
                          {lang === 'th' ? 'คำที่ถึงรอบทบทวนวันนี้' : 'words ready for review'}
                        </span>
                      </div>
                      <p className="text-[13px] text-[#A49A8C] leading-relaxed">
                        {dueWords.length > 0
                          ? lang === 'th'
                            ? 'ทบทวนสั้น ๆ ตอนนี้จะช่วยให้สมองย้ายคำศัพท์เข้าสู่ความจำระยะยาวได้แม่นที่สุด'
                            : 'A quick review right on schedule locks these words into long-term memory.'
                          : lang === 'th'
                          ? 'วันนี้ไม่มีคำค้างทบทวน คุณเก็บตารางได้เรียบร้อยดีมาก'
                          : 'You are all caught up for today.'}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={startRevenge}
                      disabled={dueWords.length === 0}
                      className="w-full py-3 px-5 rounded-xl bg-[#FAF6F0] text-[#211D1A] hover:bg-[#F1E5D2] font-semibold text-[14px] transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {lang === 'th' ? 'เริ่มทบทวนแก้มือ (Start Revenge)' : 'Start Revenge'}
                    </button>
                  </div>

                  <div className="md:col-span-5 curio-panel rounded-[22px] p-6 flex flex-col justify-between gap-5">
                    <div className="space-y-4">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-secondary/75">
                        {lang === 'th' ? 'ภาพรวมความแม่นยำ' : 'Mastery Progress'}
                      </span>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-2xl bg-paper border border-line p-3.5">
                          <div className="font-editorial text-[32px] leading-none text-success tabular-nums">
                            {masteredCount}
                          </div>
                          <div className="text-[12px] text-ink-secondary mt-1.5">
                            {lang === 'th' ? 'จำได้แม่นแล้ว' : 'Mastered'}
                          </div>
                        </div>
                        <div className="rounded-2xl bg-paper border border-line p-3.5">
                          <div className="font-editorial text-[32px] leading-none text-ink tabular-nums">
                            {tracked.length}
                          </div>
                          <div className="text-[12px] text-ink-secondary mt-1.5">
                            {lang === 'th' ? 'อยู่ในคิวทั้งหมด' : 'Tracked'}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs text-ink-secondary">
                        <span>{lang === 'th' ? 'ความคืบหน้าการจำ' : 'Retention Progress'}</span>
                        <span className="font-semibold text-ink tabular-nums">
                          {tracked.length ? Math.round((masteredCount / tracked.length) * 100) : 0}%
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-surface-muted overflow-hidden">
                        <div
                          className="h-full bg-success transition-all duration-300"
                          style={{ width: `${tracked.length ? (masteredCount / tracked.length) * 100 : 0}%` }}
                        />
                      </div>
                      <p className="text-[12px] text-ink-secondary/75">
                        {lang === 'th' ? 'รอบทบทวน: 1 → 3 → 7 → 14 → 30 วัน' : 'Schedule: 1 → 3 → 7 → 14 → 30 days'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="text-[16px] font-semibold text-ink">
                    {lang === 'th' ? 'รายการคำที่กำลังฝึกทบทวน' : 'Active Review Queue'}
                  </h3>

                  {fighting.length === 0 ? (
                    <div className="curio-card rounded-[20px] p-8 sm:p-10 text-center space-y-4">
                      <div className="w-11 h-11 rounded-full bg-success-soft text-success flex items-center justify-center mx-auto">
                        <Sparkles className="w-5 h-5" />
                      </div>
                      <div className="space-y-1 max-w-md mx-auto">
                        <p className="text-[16px] font-semibold text-ink">
                          {tracked.length
                            ? lang === 'th'
                              ? 'เยี่ยมมาก! คุณผ่านการทบทวนครบทุกคำแล้ว'
                              : 'Every tracked word has been mastered.'
                            : lang === 'th'
                            ? 'ยังไม่มีคำศัพท์ในคิวแก้มือ'
                            : 'Your review queue is clear'}
                        </p>
                        <p className="text-[14px] text-ink-secondary leading-relaxed">
                          {tracked.length
                            ? lang === 'th'
                              ? 'ลองไปทำควิซหรือสำรวจคำศัพท์ใหม่เพื่อเพิ่มคลังความรู้ได้เลย'
                              : 'Explore more words or run a Trap Quiz to expand your deck.'
                            : lang === 'th'
                            ? 'เมื่อคุณตอบข้อสอบ Cloze หรือทำควิซพลาด ระบบจะจัดตารางทบทวนให้อัตโนมัติที่นี่'
                            : 'Whenever you miss a word in Cloze or Trap Quiz, Curio schedules it here automatically.'}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('quiz');
                            startQuiz();
                          }}
                          className="btn-primary px-5 py-2.5 rounded-xl text-[13px] font-medium cursor-pointer"
                        >
                          {lang === 'th' ? 'ไปทำควิซคำลวง' : 'Take Trap Quiz'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab('map')}
                          className="btn-secondary px-5 py-2.5 rounded-xl text-[13px] font-medium cursor-pointer"
                        >
                          {lang === 'th' ? 'สำรวจคำศัพท์' : 'Explore Words'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {fighting.map((w) => {
                        const card = progress.cards[w.id];
                        const st = STATUS_LABEL[statusOf(card, today)];
                        return (
                          <div
                            key={w.id}
                            className="curio-card rounded-[16px] p-4 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex items-baseline gap-2">
                                <p className="font-editorial text-[22px] leading-tight text-ink truncate">
                                  {w.word}
                                </p>
                                <span className="text-[11px] text-ink-secondary/75">{w.exam}</span>
                              </div>
                              <p className="text-[13px] text-ink-secondary truncate mt-0.5">{w.thai}</p>
                              <p className="text-[12px] text-ink-secondary/75 mt-1">
                                {lang === 'th' ? 'กำหนดทบทวน:' : 'Next review:'} {card.due}
                              </p>
                            </div>
                            <span className={`shrink-0 text-[11px] font-medium px-2.5 py-1 rounded-full ${st.cls}`}>
                              {st[lang]}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        )}

        {/* TAB 4: PERSONAL VAULT */}
        {!loading && activeTab === 'vault' && (
          <section className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-line">
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-accent-ink">
                  {lang === 'th' ? 'คลังคำศัพท์ส่วนตัว' : 'Personal Vocabulary Archive'}
                </p>
                <h2 className="font-editorial text-[34px] sm:text-[40px] leading-tight text-ink">
                  {lang === 'th' ? 'คอลเลกชันและคำที่บันทึกไว้' : 'Vocabulary Vault'}
                </h2>
              </div>

              <div className="inline-flex p-1 rounded-[14px] bg-surface-muted border border-line self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setVaultSubTab('collection')}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] text-[13px] font-medium transition cursor-pointer ${
                    vaultSubTab === 'collection'
                      ? 'bg-surface text-ink shadow-xs'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  <Award className="w-3.5 h-3.5 text-accent" />
                  <span>
                    {lang === 'th'
                      ? `คอลเลกชัน (${collectedCount}/${words.length})`
                      : `Collection (${collectedCount}/${words.length})`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setVaultSubTab('saved')}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] text-[13px] font-medium transition cursor-pointer ${
                    vaultSubTab === 'saved'
                      ? 'bg-surface text-ink shadow-xs'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  <Bookmark className="w-3.5 h-3.5 text-accent" />
                  <span>
                    {lang === 'th' ? `คำที่บันทึก (${vaultWords.length})` : `Saved (${vaultWords.length})`}
                  </span>
                </button>
              </div>
            </div>

            {vaultSubTab === 'collection' ? (
              <div className="curio-fade-slide space-y-5">
                <div className="flex flex-wrap items-center gap-3 text-[12px] text-ink-secondary">
                  <span className="font-medium text-ink">
                    {lang === 'th' ? 'สถานะการเรียนรู้:' : 'Status Legend:'}
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-surface-muted text-ink-secondary">
                    {lang === 'th' ? 'ยังไม่เริ่มฝึก' : 'Unstarted'}
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-accent-soft text-accent-ink">
                    {lang === 'th' ? 'ฝึกแล้ว' : 'Practiced'}
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-success-soft text-success-ink">
                    {lang === 'th' ? 'กำลังแม่นยำ' : 'Improving'}
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-ink text-surface">
                    {lang === 'th' ? 'จำได้แม่นแล้ว' : 'Mastered'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {words.map((item) => {
                    const tier = getStampTier(item.id, progress.cards[item.id], today, solvedIds);
                    const meta = STAMP_META[tier];
                    const learned = tier !== 'none';
                    const isSaved = vaultIds.includes(item.id);

                    return (
                      <div
                        key={item.id}
                        className={`rounded-[18px] border p-5 flex flex-col justify-between gap-4 transition ${meta.cardCls}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-paper border border-line text-ink-secondary">
                              {item.exam}
                            </span>
                            {isSaved && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-accent-soft text-accent-ink">
                                <Bookmark className="w-2.5 h-2.5 fill-accent text-accent" />
                                {lang === 'th' ? 'บันทึกไว้' : 'Saved'}
                              </span>
                            )}
                          </div>

                          <div
                            className={`w-8 h-8 rounded-full border flex items-center justify-center shrink-0 ${meta.sealCls}`}
                            title={meta[lang]}
                          >
                            {learned ? <Award className="w-4 h-4" /> : <Lock className="w-3.5 h-3.5" />}
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <h3
                              className={`font-editorial text-[26px] leading-tight ${
                                learned ? 'text-ink' : 'text-ink-secondary'
                              }`}
                            >
                              {item.word}
                            </h3>
                            {speechSupported && (
                              <button
                                type="button"
                                onClick={() => speakWord(item.word)}
                                className="btn-tertiary p-1.5 rounded-full cursor-pointer"
                                aria-label={`Listen to ${item.word}`}
                              >
                                <Volume2 className="w-3.5 h-3.5 text-accent" />
                              </button>
                            )}
                          </div>
                          <p className="text-[14px] text-ink-secondary line-clamp-2">{item.thai}</p>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-3 border-t border-line">
                          <span className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full ${meta.badgeCls}`}>
                            {meta[lang]}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveExam(item.exam);
                              setSelectedWordId(item.id);
                              revealWord(item.id);
                              setActiveLens(learned ? 'traps' : 'cloze');
                              setActiveTab('map');
                            }}
                            className="text-[12px] font-medium text-ink hover:text-accent transition cursor-pointer"
                          >
                            {learned
                              ? lang === 'th'
                                ? 'เปิดในหน้าสำรวจ →'
                                : 'Explore →'
                              : lang === 'th'
                              ? 'ฝึกคำนี้ →'
                              : 'Practice →'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : vaultWords.length === 0 ? (
              <div className="curio-fade-slide curio-panel rounded-[22px] p-10 sm:p-14 text-center space-y-4 max-w-lg mx-auto">
                <div className="w-12 h-12 rounded-full bg-accent-soft text-accent flex items-center justify-center mx-auto">
                  <Bookmark className="w-5 h-5" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-[18px] font-semibold text-ink">
                    {lang === 'th' ? 'ยังไม่มีคำศัพท์ที่บันทึกไว้' : 'Your saved vault is empty'}
                  </h3>
                  <p className="text-[14px] text-ink-secondary leading-relaxed">
                    {lang === 'th'
                      ? 'กดปุ่ม "บันทึกเข้าคลัง" ขณะสำรวจคำศัพท์ หรือทำควิซคำลวงเพื่อเก็บคำที่อยากกลับมาทบทวนไว้ในที่เดียว'
                      : 'Tap "Save" on any word in Word Explorer, or take a Trap Quiz to keep tricky words here.'}
                  </p>
                </div>
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab('map')}
                    className="btn-primary px-5 py-2.5 rounded-xl text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Compass className="w-4 h-4 text-accent-soft" />
                    <span>{lang === 'th' ? 'กลับไปสำรวจคำศัพท์' : 'Go to Word Explorer'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="curio-fade-slide grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {vaultWords.map((item) => {
                  const tier = getStampTier(item.id, progress.cards[item.id], today, solvedIds);
                  const meta = STAMP_META[tier];

                  return (
                    <div
                      key={item.id}
                      className="curio-card rounded-[18px] p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-accent-soft text-accent-ink">
                              {item.exam}
                            </span>
                            <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${meta.badgeCls}`}>
                              {meta[lang]}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleVault(item.id)}
                            className="text-[12px] text-ink-secondary/75 hover:text-error transition cursor-pointer"
                          >
                            {lang === 'th' ? 'เอาออก' : 'Remove'}
                          </button>
                        </div>

                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-editorial text-[26px] leading-tight text-ink">
                              {item.word}{' '}
                              <span className="font-editorial italic text-[14px] text-ink-secondary">
                                {item.pos}
                              </span>
                            </h3>
                            {speechSupported && (
                              <button
                                type="button"
                                onClick={() => speakWord(item.word)}
                                className={`p-1.5 rounded-full border transition cursor-pointer ${
                                  speakingText === item.word
                                    ? 'bg-ink border-ink text-surface'
                                    : 'bg-paper border-line text-ink-secondary hover:border-accent'
                                }`}
                                aria-label={`Listen to ${item.word}`}
                              >
                                <Volume2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          <p className="text-[14px] text-ink mt-1">{item.thai}</p>
                        </div>

                        {item.trap_pair && (
                          <p className="text-[13px] text-terracotta-ink bg-terracotta-soft border border-terracotta-border rounded-xl px-3.5 py-2.5 leading-relaxed">
                            {item.trap_pair}
                          </p>
                        )}
                      </div>

                      <div className="pt-3 border-t border-line">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveExam(item.exam);
                            setSelectedWordId(item.id);
                            revealWord(item.id);
                            setActiveTab('map');
                          }}
                          className="text-[13px] font-medium text-ink hover:text-accent transition cursor-pointer"
                        >
                          {lang === 'th' ? 'เปิดดูในหน้าสำรวจ →' : 'Open in Word Explorer →'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>

      {/* CURIO PRO MEMBERSHIP MODAL (For locked word preview pills) */}
      {showUnlockModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setShowUnlockModal(false)}
        >
          <div
            className="curio-fade-slide curio-panel max-w-md w-full rounded-[24px] p-6 sm:p-7 space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent-ink">
                  {lang === 'th' ? 'เร็วๆ นี้' : 'Coming Soon'}
                </span>
                <h3 className="font-editorial text-[32px] leading-tight text-ink">
                  {lang === 'th' ? 'สมาชิก Curio Pro' : 'Curio Pro Membership'}
                </h3>
                <p className="text-[13px] text-ink-secondary">
                  {lang === 'th'
                    ? 'เร็วๆ นี้ ราคาจะประกาศภายหลัง'
                    : 'Coming soon. Price to be announced.'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowUnlockModal(false)}
                className="btn-tertiary w-8 h-8 rounded-full flex items-center justify-center cursor-pointer shrink-0"
                aria-label={lang === 'th' ? 'ปิดหน้าต่าง' : 'Close modal'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ul className="space-y-3 border-t border-b border-line py-5">
              {[
                ['Word Revenge ไม่จำกัด', 'Unlimited Word Revenge'],
                ['Spaced Repetition ขั้นสูง และทบทวนแบบเฉพาะตัว', 'Advanced, personalized review'],
                ['วิเคราะห์ประวัติการเรียนและจุดอ่อน', 'Learning analytics and weak spots'],
                ['Word Collection ครบทุกระดับ', 'Every Word Collection rarity'],
                ['ชุดคำพิเศษ TGAT1, A-Level และ TOEIC', 'TGAT1, A-Level and TOEIC packs'],
              ].map(([th, en]) => (
                <li key={en} className="flex items-start gap-3 text-[14px] text-ink">
                  <Check className="w-4 h-4 mt-0.5 shrink-0 text-success" />
                  <span>{lang === 'th' ? th : en}</span>
                </li>
              ))}
            </ul>

            <div className="rounded-2xl bg-success-soft border border-success-border px-4 py-3.5 text-[13px] text-success-ink flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-success" />
              <span>
                {lang === 'th'
                  ? 'ยังไม่เปิดรับชำระเงิน คำที่เรียนแล้วทบทวนได้ฟรีเสมอ'
                  : 'Payments are not open yet. Reviewing learned words stays free.'}
              </span>
            </div>

            <div className="flex gap-2.5">
              <Link
                href="/pro"
                onClick={() => setShowUnlockModal(false)}
                className="btn-primary flex-1 py-3 rounded-xl text-[14px] font-medium text-center"
              >
                {lang === 'th' ? 'เข้าสู่ Curio Pro Lab' : 'Open Pro Lab'}
              </Link>
              <button
                type="button"
                onClick={() => setShowUnlockModal(false)}
                className="btn-secondary px-4 py-3 rounded-xl text-[14px] font-medium cursor-pointer"
              >
                {lang === 'th' ? 'ปิด' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
