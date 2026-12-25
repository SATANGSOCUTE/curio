import {
  localDayKey,
  type ExamTrack,
  type Progress,
  type VocabItem,
} from '@/lib/curio-pro';

export type UrgencyPackKey = 'all' | 'traps' | 'unmastered' | 'urgent';

export interface UrgencyPackMeta {
  key: UrgencyPackKey;
  labelTh: string;
  labelEn: string;
  descTh: string;
  descEn: string;
}

export const URGENCY_PACKS: UrgencyPackMeta[] = [
  {
    key: 'all',
    labelTh: 'ทั้งหมดในสนามนี้',
    labelEn: 'All in Track',
    descTh: 'ครบทุกคำในชุดข้อสอบที่เลือก',
    descEn: 'Every word in the selected exam track',
  },
  {
    key: 'traps',
    labelTh: 'โค้งสุดท้าย: คำแฝดลวงบ่อย',
    labelEn: 'High-Risk Trap Twins',
    descTh: 'คัดเฉพาะคำที่มีคู่แฝดสะกดใกล้เคียง ออกสอบพลาดบ่อย',
    descEn: 'Words with documented look-alike exam distractors',
  },
  {
    key: 'urgent',
    labelTh: 'ด่วนมาก: ต้องเก็บก่อนสอบ',
    labelEn: 'Urgent Before Exam',
    descTh: 'คำที่เคยตอบผิดหรือยังไม่เคยลองฝึกเลย',
    descEn: 'Previously missed or unstarted words first',
  },
  {
    key: 'unmastered',
    labelTh: 'ยังไม่แม่น (กำลังฝึก)',
    labelEn: 'In Progress',
    descTh: 'คำที่อยู่ในคิวทบทวนแต่ยังไม่ถึงขั้นจำได้แม่น',
    descEn: 'Words currently in active spaced repetition',
  },
];

export function filterByUrgencyPack(
  examWords: VocabItem[],
  pack: UrgencyPackKey,
  progress: Progress,
  solvedIds: string[],
  today: string
): VocabItem[] {
  if (pack === 'all') return examWords;

  if (pack === 'traps') {
    return examWords.filter(
      (w) => Boolean(w.trap_pair) || w.nodes.some((n) => n.relation === 'trap')
    );
  }

  if (pack === 'urgent') {
    return examWords
      .filter((w) => {
        const card = progress.cards[w.id];
        const mastered = Boolean(card && card.stage >= 5);
        if (mastered) return false;
        const missed = Boolean(card && card.wrong > 0);
        const untouched = !card && !solvedIds.includes(w.id);
        return missed || untouched;
      })
      .sort((a, b) => {
        const aWrong = progress.cards[a.id]?.wrong ?? 0;
        const bWrong = progress.cards[b.id]?.wrong ?? 0;
        return bWrong - aWrong;
      });
  }

  return examWords.filter((w) => {
    const card = progress.cards[w.id];
    if (!card) return false;
    if (card.stage >= 5) return false;
    return !today || card.due <= today || card.stage < 5;
  });
}

export const DAILY_TRAP_KEY = 'curio_daily_trap_v1';

export interface DailyTrapRecord {
  day: string;
  wordId: string;
  word: string;
  pickedIndex: number;
  correct: boolean;
}

export interface QuickTrapQuestion {
  id: string;
  word: string;
  exam: ExamTrack;
  trapPair: string;
  sentence: string;
  options: string[];
  answerIndex: number;
  explanationTh: string;
  explanationEn: string;
}

export const QUICK_CHECK_FALLBACK: QuickTrapQuestion[] = [
  {
    id: 'quick-affect',
    word: 'affect',
    exam: 'TGAT1',
    trapPair: 'affect (v. ส่งผลกระทบ) vs effect (n. ผลกระทบ)',
    sentence: 'Sleep deprivation can seriously _____ your reading speed during the exam.',
    options: ['effect', 'affect', 'affection', 'effective'],
    answerIndex: 1,
    explanationTh: 'หลัง can ต้องตามด้วยกริยาช่อง 1 (V.inf) จึงต้องใช้ affect (ส่งผลกระทบ) ส่วน effect มักใช้เป็นคำนาม',
    explanationEn: 'After the modal "can", a base verb is required: "affect" (to influence), not the noun "effect".',
  },
  {
    id: 'quick-complimentary',
    word: 'complimentary',
    exam: 'TOEIC',
    trapPair: 'complimentary (ตัว i = ฟรี/ชื่นชม) vs complementary (ตัว e = เติมเต็มกัน)',
    sentence: 'Hotel guests receive a _____ breakfast buffet every morning from 6:30 to 10:00.',
    options: ['complementary', 'complimentary', 'compliant', 'complaint'],
    answerIndex: 1,
    explanationTh: 'จำง่าย ๆ: ตัว i ใน complimentary = "I get it free!" แปลว่าฟรี/อภินันทนาการ ส่วนตัว e แปลว่าเติมเต็มกัน',
    explanationEn: 'With an "i", complimentary means free of charge; complementary (with "e") means completing a pair.',
  },
  {
    id: 'quick-reluctant',
    word: 'reluctant',
    exam: 'A-Level',
    trapPair: 'reluctant (ไม่เต็มใจ/ลังเล) vs redundant (ซ้ำซ้อน/เกินจำเป็น)',
    sentence: 'Although the data looked promising, senior researchers remained _____ to publish early.',
    options: ['redundant', 'relieved', 'reluctant', 'reckless'],
    answerIndex: 2,
    explanationTh: 'คำว่า Although บอกความขัดแย้ง: แม้ข้อมูลจะดูดี แต่นักวิจัยยัง "ลังเล/ไม่เต็มใจ" (reluctant) ที่จะรีบตีพิมพ์',
    explanationEn: '"Although" signals contrast: despite promising data, researchers were hesitant ("reluctant") to rush publication.',
  },
];

function hashDayString(day: string): number {
  let h = 2166136261;
  for (let i = 0; i < day.length; i++) {
    h ^= day.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function getDailyTrapQuestion(words: VocabItem[], day: string): QuickTrapQuestion {
  const validDay = day || localDayKey();
  const candidates = words.filter((w) => w.cloze?.sentence && w.cloze.options?.length >= 2);
  if (candidates.length === 0) {
    return QUICK_CHECK_FALLBACK[hashDayString(validDay) % QUICK_CHECK_FALLBACK.length];
  }
  const picked = candidates[hashDayString(validDay) % candidates.length];
  return {
    id: picked.id,
    word: picked.word,
    exam: picked.exam,
    trapPair: picked.trap_pair ?? `${picked.word} — ${picked.thai}`,
    sentence: picked.cloze.sentence,
    options: picked.cloze.options,
    answerIndex: picked.cloze.answer_index,
    explanationTh: picked.cloze.explanation_th,
    explanationEn: picked.cloze.explanation_en,
  };
}

export function safeReadDailyTrap(day: string): DailyTrapRecord | null {
  if (typeof window === 'undefined' || !day) return null;
  try {
    const raw = JSON.parse(localStorage.getItem(DAILY_TRAP_KEY) ?? 'null');
    if (!raw || typeof raw !== 'object' || raw.day !== day) return null;
    return {
      day: String(raw.day),
      wordId: String(raw.wordId ?? ''),
      word: String(raw.word ?? ''),
      pickedIndex: Number(raw.pickedIndex ?? -1),
      correct: Boolean(raw.correct),
    };
  } catch {
    return null;
  }
}

export function saveDailyTrap(record: DailyTrapRecord): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(DAILY_TRAP_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage errors
  }
}

export interface StoryTicketOptions {
  score: number;
  total: number;
  streak: number;
  serial: string;
  dateLabel: string;
  modeLabel: string;
  logs: { word: string; correct: boolean }[];
  lang: 'th' | 'en';
  siteHost?: string;
}

export function storyHeadline(score: number, total: number, lang: 'th' | 'en') {
  const missed = Math.max(0, total - score);
  if (total > 0 && score === total) {
    return lang === 'th'
      ? { title: 'สายตาแยกคำลวงระดับ A-Level', sub: 'ผ่านด่านคำแฝดครบทุกข้อแบบไม่โดนหลอก!' }
      : { title: 'Zero-Trap Vision', sub: 'Cleared every single look-alike trap!' };
  }
  if (missed === 1) {
    return lang === 'th'
      ? { title: 'เกือบคลีน! โดนคำแฝดหลอกไป 1 ข้อ', sub: 'อีกนิดเดียวจะจับทางข้อสอบได้หมดแล้ว' }
      : { title: 'Almost Clean — Caught by 1 Trap', sub: 'Just one look-alike slipped past today.' };
  }
  if (score / Math.max(total, 1) >= 0.5) {
    return lang === 'th'
      ? { title: `โดนคำแฝดหลอกไป ${missed} ข้อ`, sub: 'พลาดวันนี้ดีกว่าไปพลาดในห้องสอบจริง' }
      : { title: `Caught by ${missed} Exam Traps`, sub: 'Better spotted here than on test day.' };
  }
  return lang === 'th'
    ? { title: `คำลวงเล่นงานไป ${missed} ข้อ!`, sub: 'เจอจุดอ่อนแล้ว รีบแก้มือก่อนเข้าห้องสอบ' }
    : { title: `Tricked by ${missed} Look-Alikes`, sub: 'Weak spots exposed—time for a quick rematch.' };
}

function drawRounded(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawTopRounded(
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

export async function downloadStoryTicketPng(opts: StoryTicketOptions): Promise<void> {
  if (typeof document === 'undefined') return;
  try {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
  } catch {
    // Ignore font readiness errors
  }

  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const sans = '"Inter", "IBM Plex Sans Thai", -apple-system, BlinkMacSystemFont, sans-serif';
  const serif = '"Fraunces", "DM Serif Display", Georgia, serif';
  const mono = 'ui-monospace, SFMono-Regular, Menlo, monospace';

  const accuracy = opts.total > 0 ? Math.round((opts.score / opts.total) * 100) : 0;
  const missedCount = opts.logs.filter((l) => !l.correct).length;
  const head = storyHeadline(opts.score, opts.total, opts.lang);
  const host = opts.siteHost || (typeof window !== 'undefined' ? window.location.host : 'curio.app');

  ctx.fillStyle = '#F7F4EC';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#B68B58';
  ctx.font = `700 24px ${mono}`;
  ctx.textAlign = 'center';
  ctx.fillText('CURIO • TRAP WORD DIAGNOSTIC', W / 2, 195);

  const tx = 86;
  const ty = 240;
  const tw = W - 172;
  const th = 1360;

  drawRounded(ctx, tx, ty + 14, tw, th, 44);
  ctx.fillStyle = '#E5DED1';
  ctx.fill();

  drawRounded(ctx, tx, ty, tw, th, 44);
  ctx.fillStyle = '#FFFEFA';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#D3C6B4';
  ctx.stroke();

  const headerH = 124;
  drawTopRounded(ctx, tx, ty, tw, headerH, 44);
  ctx.fillStyle = '#211D1A';
  ctx.fill();

  ctx.fillStyle = '#F1E5D2';
  ctx.font = `700 26px ${sans}`;
  ctx.textAlign = 'left';
  ctx.fillText('CURIO TICKET', tx + 48, ty + 74);

  ctx.fillStyle = '#B68B58';
  ctx.font = `600 24px ${mono}`;
  ctx.textAlign = 'right';
  ctx.fillText(opts.serial, tx + tw - 48, ty + 74);

  ctx.fillStyle = '#A49A8C';
  ctx.font = `600 22px ${mono}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${(opts.dateLabel || 'TODAY').toUpperCase()}  •  ${opts.modeLabel}`, W / 2, ty + 194);

  ctx.fillStyle = '#211D1A';
  ctx.font = `700 44px ${sans}`;
  ctx.fillText(head.title, W / 2, ty + 276, tw - 80);

  ctx.fillStyle = '#6E655B';
  ctx.font = `400 26px ${sans}`;
  ctx.fillText(head.sub, W / 2, ty + 328, tw - 80);

  const scoreStr = `${opts.score}`;
  const totalStr = ` / ${opts.total}`;
  ctx.font = `400 176px ${serif}`;
  const sW = ctx.measureText(scoreStr).width;
  ctx.font = `400 66px ${serif}`;
  const tW = ctx.measureText(totalStr).width;
  const startX = (W - (sW + tW)) / 2;

  ctx.textAlign = 'left';
  ctx.fillStyle = '#211D1A';
  ctx.font = `400 176px ${serif}`;
  ctx.fillText(scoreStr, startX, ty + 528);

  ctx.fillStyle = '#A49A8C';
  ctx.font = `400 66px ${serif}`;
  ctx.fillText(totalStr, startX + sW, ty + 528);

  const statY = ty + 600;
  const gap = 20;
  const boxW = (tw - 96 - gap * 2) / 3;
  const boxH = 132;
  const stats = [
    { val: `${accuracy}%`, label: opts.lang === 'th' ? 'ความแม่นยำ' : 'Accuracy', color: '#211D1A' },
    { val: `${opts.streak}`, label: opts.lang === 'th' ? 'สตรีค' : 'Streak', color: '#B68B58' },
    { val: `${missedCount}`, label: opts.lang === 'th' ? 'คำที่พลาด' : 'Missed', color: '#C47E66' },
  ];

  stats.forEach((st, idx) => {
    const bx = tx + 48 + idx * (boxW + gap);
    drawRounded(ctx, bx, statY, boxW, boxH, 24);
    ctx.fillStyle = '#F7F4EC';
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.fillStyle = st.color;
    ctx.font = `700 42px ${sans}`;
    ctx.fillText(st.val, bx + boxW / 2, statY + 64);

    ctx.fillStyle = '#6E655B';
    ctx.font = `500 21px ${sans}`;
    ctx.fillText(st.label, bx + boxW / 2, statY + 104);
  });

  const tearY = ty + 796;
  ctx.save();
  drawRounded(ctx, tx + 2, ty + 2, tw - 4, th - 4, 42);
  ctx.clip();
  ctx.fillStyle = '#F7F4EC';
  ctx.fillRect(tx, tearY, tw, ty + th - tearY);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.setLineDash([12, 12]);
  ctx.moveTo(tx + 28, tearY);
  ctx.lineTo(tx + tw - 28, tearY);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#D3C6B4';
  ctx.stroke();
  ctx.restore();

  [tx, tx + tw].forEach((nx) => {
    ctx.beginPath();
    ctx.arc(nx, tearY, 24, 0, Math.PI * 2);
    ctx.fillStyle = '#F7F4EC';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#D3C6B4';
    ctx.stroke();
  });
  ctx.fillStyle = '#F7F4EC';
  ctx.fillRect(0, tearY - 28, tx - 1, 56);
  ctx.fillRect(tx + tw + 1, tearY - 28, W - (tx + tw), 56);

  ctx.fillStyle = '#6E655B';
  ctx.font = `600 22px ${mono}`;
  ctx.textAlign = 'left';
  ctx.fillText(opts.lang === 'th' ? 'คำลวงที่เจอในรอบนี้' : 'WORDS TESTED', tx + 48, tearY + 68);
  ctx.textAlign = 'right';
  ctx.fillText(`${opts.logs.length} WORDS`, tx + tw - 48, tearY + 68);

  let cx = tx + 48;
  let cy = tearY + 104;
  const maxRight = tx + tw - 48;
  const pillH = 54;
  ctx.font = `500 24px ${sans}`;
  ctx.textAlign = 'left';

  opts.logs.forEach((item) => {
    const label = `${item.correct ? '✓ ' : '✕ '}${item.word}`;
    const pw = ctx.measureText(label).width + 38;
    if (cx + pw > maxRight) {
      cx = tx + 48;
      cy += pillH + 16;
    }
    if (cy + pillH < ty + th - 110) {
      drawRounded(ctx, cx, cy, pw, pillH, 27);
      ctx.fillStyle = item.correct ? '#EAF3ED' : '#F8EDE8';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = item.correct ? '#C6DDD0' : '#E5C6B8';
      ctx.stroke();

      ctx.fillStyle = item.correct ? '#355A44' : '#83422D';
      ctx.fillText(label, cx + 19, cy + 35);
      cx += pw + 14;
    }
  });

  ctx.fillStyle = '#A49A8C';
  ctx.font = `600 20px ${mono}`;
  ctx.textAlign = 'left';
  ctx.fillText('TGAT1 • A-LEVEL • TOEIC', tx + 48, ty + th - 44);
  ctx.textAlign = 'right';
  ctx.fillText('SHARE TO STORY', tx + tw - 48, ty + th - 44);

  const ctaY = 1664;
  drawRounded(ctx, 180, ctaY, W - 360, 88, 44);
  ctx.fillStyle = '#211D1A';
  ctx.fill();

  ctx.fillStyle = '#F1E5D2';
  ctx.font = `600 26px ${sans}`;
  ctx.textAlign = 'center';
  const ctaText =
    opts.lang === 'th'
      ? `ลองวัดใจ 30 วิที่ ${host}/check`
      : `Try the 30s Trap Check at ${host}/check`;
  ctx.fillText(ctaText, W / 2, ctaY + 54, W - 420);

  const link = document.createElement('a');
  link.download = `curio-story-${opts.serial.toLowerCase()}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
