export type ExamTrack = 'TGAT1' | 'A-Level' | 'TOEIC';
export type RelationKey = 'synonym' | 'antonym' | 'family' | 'trap';

export interface WordNode {
  word: string;
  relation: RelationKey;
  thai: string;
}

export interface RootTree {
  root: string;
  meaning_th: string;
  relatives: { word: string; thai: string }[];
}

export interface ClozeData {
  sentence: string;
  options: string[];
  answer_index: number;
  explanation_th: string;
  explanation_en: string;
}

export interface VocabItem {
  id: string;
  exam: ExamTrack;
  tier: 'free' | 'pro';
  word: string;
  pos: string;
  ipa: string | null;
  thai: string;
  trap_pair: string | null;
  nodes: WordNode[];
  root_tree: RootTree;
  cloze: ClozeData;
}

export const PROGRESS_KEY = 'curio_progress_v1';
export const VAULT_KEY = 'curio_vault_v1';
export const QUIZ_LOGS_KEY = 'curio_quiz_logs_v1';
export const CUSTOM_DECK_KEY = 'curio_custom_trap_deck_v1';
export const REVIEW_INTERVALS = [1, 3, 7, 14, 30] as const;

export interface ReviewCard {
  stage: number;
  due: string;
  right: number;
  wrong: number;
}

export interface Progress {
  cards: Record<string, ReviewCard>;
  days: string[];
}

export interface QuizLog {
  id: string;
  word: string;
  exam: ExamTrack;
  correct: boolean;
  timestamp?: string;
}

export interface PersistedQuizLog {
  id: string;
  word: string;
  exam: ExamTrack;
  correct: boolean;
  timestamp: string;
}

export type CustomTrapSource = 'paste' | 'vault' | 'quiz';

export interface CustomTrapItem {
  id: string;
  word: string;
  note: string;
  createdAt: string;
  source: CustomTrapSource;
  matchedVocabId?: string;
  reviewStage: number;
  due: string;
  right: number;
  wrong: number;
}

export interface ExamBreakdownRow {
  exam: ExamTrack;
  total: number;
  correct: number;
  incorrect: number;
  accuracy: number;
}

export interface MissedWordStat {
  word: string;
  exam: ExamTrack | 'Custom';
  misses: number;
  attempts: number;
  matchedVocabId?: string;
}

export interface ConfusionPattern {
  id: 'spelling_twins' | 'tone_nuance' | 'pos_context' | 'repeat_misses';
  labelTh: string;
  labelEn: string;
  evidenceTh: string;
  evidenceEn: string;
  count: number;
}

export interface DiagnosticSummary {
  totalAnswers: number;
  correctAnswers: number;
  incorrectAnswers: number;
  accuracy: number;
  hasEnoughData: boolean;
  byExam: ExamBreakdownRow[];
  topMissed: MissedWordStat[];
  patterns: ConfusionPattern[];
  rescueDeck: VocabItem[];
}

export function localDayKey(offset = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function safeReadProgress(): Progress {
  if (typeof window === 'undefined') return { cards: {}, days: [] };
  try {
    const raw = JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? 'null');
    if (!raw || typeof raw !== 'object') return { cards: {}, days: [] };
    const cards =
      raw.cards && typeof raw.cards === 'object' ? (raw.cards as Record<string, ReviewCard>) : {};
    const days = Array.isArray(raw.days)
      ? raw.days.filter((x: unknown): x is string => typeof x === 'string')
      : [];
    return { cards, days };
  } catch {
    return { cards: {}, days: [] };
  }
}

export function safeReadVault(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = JSON.parse(localStorage.getItem(VAULT_KEY) ?? 'null');
    if (!Array.isArray(raw)) return [];
    return Array.from(new Set(raw.filter((x): x is string => typeof x === 'string')));
  } catch {
    return [];
  }
}

export function safeReadQuizLogs(): PersistedQuizLog[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = JSON.parse(localStorage.getItem(QUIZ_LOGS_KEY) ?? 'null');
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((item): item is Record<string, unknown> => !!item && typeof item === 'object')
      .map((item) => {
        const exam: ExamTrack =
          item.exam === 'A-Level' || item.exam === 'TOEIC' ? item.exam : 'TGAT1';
        return {
          id: typeof item.id === 'string' ? item.id : '',
          word: typeof item.word === 'string' ? item.word : '',
          exam,
          correct: Boolean(item.correct),
          timestamp:
            typeof item.timestamp === 'string' && item.timestamp
              ? item.timestamp
              : new Date(0).toISOString(),
        };
      })
      .filter((item) => item.word.length > 0);
  } catch {
    return [];
  }
}

export function appendQuizLogs(incoming: QuizLog[]): PersistedQuizLog[] {
  const existing = safeReadQuizLogs();
  if (incoming.length === 0) return existing;
  const now = new Date().toISOString();
  const normalized: PersistedQuizLog[] = incoming.map((entry, idx) => ({
    id: entry.id,
    word: entry.word,
    exam: entry.exam,
    correct: entry.correct,
    timestamp: entry.timestamp ?? new Date(Date.parse(now) + idx).toISOString(),
  }));
  const merged = [...existing, ...normalized].slice(-500);
  try {
    localStorage.setItem(QUIZ_LOGS_KEY, JSON.stringify(merged));
  } catch {
    // Ignore storage quota / privacy errors
  }
  return merged;
}

export function safeReadCustomDeck(): CustomTrapItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = JSON.parse(localStorage.getItem(CUSTOM_DECK_KEY) ?? 'null');
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((item): item is Record<string, unknown> => !!item && typeof item === 'object')
      .map((item, idx) => ({
        id: typeof item.id === 'string' ? item.id : `custom-${idx}`,
        word: typeof item.word === 'string' ? item.word.trim() : '',
        note: typeof item.note === 'string' ? item.note : '',
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date(0).toISOString(),
        source:
          item.source === 'vault' || item.source === 'quiz' ? item.source : ('paste' as CustomTrapSource),
        matchedVocabId: typeof item.matchedVocabId === 'string' ? item.matchedVocabId : undefined,
        reviewStage: typeof item.reviewStage === 'number' ? item.reviewStage : 0,
        due: typeof item.due === 'string' ? item.due : localDayKey(1),
        right: typeof item.right === 'number' ? item.right : 0,
        wrong: typeof item.wrong === 'number' ? item.wrong : 0,
      }))
      .filter((item) => item.word.length > 0);
  } catch {
    return [];
  }
}

export function saveCustomDeck(items: CustomTrapItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CUSTOM_DECK_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage errors
  }
}

export function findMatchingVocab(word: string, catalog: VocabItem[]): VocabItem | undefined {
  const target = word.trim().toLowerCase();
  if (!target) return undefined;
  return catalog.find((item) => item.word.trim().toLowerCase() === target);
}

export function importCustomWords(
  rawText: string,
  catalog: VocabItem[],
  source: CustomTrapSource = 'paste'
): { deck: CustomTrapItem[]; addedCount: number; matchedExistingCount: number } {
  const current = safeReadCustomDeck();
  const seen = new Set(current.map((item) => item.word.toLowerCase()));
  const now = new Date().toISOString();
  const due = localDayKey(REVIEW_INTERVALS[0]);

  const lines = rawText
    .split(/[\n,;]+/)
    .map((line) => line.trim())
    .filter(Boolean);

  let addedCount = 0;
  let matchedExistingCount = 0;
  const next = [...current];

  for (const line of lines) {
    const [rawWord, ...noteParts] = line.split(/\s+[-–—:]\s+/);
    const word = rawWord.trim();
    const key = word.toLowerCase();
    if (!word || seen.has(key)) continue;

    seen.add(key);
    const match = findMatchingVocab(word, catalog);
    if (match) matchedExistingCount += 1;

    next.unshift({
      id: `ct-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      word,
      note: noteParts.join(' - ').trim(),
      createdAt: now,
      source,
      matchedVocabId: match?.id,
      reviewStage: 0,
      due,
      right: 0,
      wrong: 0,
    });
    addedCount += 1;
  }

  saveCustomDeck(next);
  return { deck: next, addedCount, matchedExistingCount };
}

export function applyCustomDeckAnswer(
  deck: CustomTrapItem[],
  id: string,
  correct: boolean,
  today: string
): CustomTrapItem[] {
  return deck.map((item) => {
    if (item.id !== id) return item;
    if (!correct) {
      return {
        ...item,
        reviewStage: 0,
        due: localDayKey(REVIEW_INTERVALS[0]),
        wrong: item.wrong + 1,
      };
    }
    const isDue = !item.due || item.due <= today;
    const nextStage = isDue ? Math.min(item.reviewStage + 1, REVIEW_INTERVALS.length) : item.reviewStage;
    const nextDue =
      nextStage >= REVIEW_INTERVALS.length ? '' : localDayKey(REVIEW_INTERVALS[nextStage]);
    return {
      ...item,
      reviewStage: nextStage,
      due: nextDue,
      right: item.right + 1,
    };
  });
}

export function computeDiagnosticSummary(
  words: VocabItem[],
  progress: Progress,
  quizLogs: PersistedQuizLog[],
  selectedExam?: ExamTrack
): DiagnosticSummary {
  const byId = new Map(words.map((w) => [w.id, w]));
  const byWord = new Map(words.map((w) => [w.word.toLowerCase(), w]));

  const examTotals: Record<ExamTrack, { total: number; correct: number; incorrect: number }> = {
    TGAT1: { total: 0, correct: 0, incorrect: 0 },
    'A-Level': { total: 0, correct: 0, incorrect: 0 },
    TOEIC: { total: 0, correct: 0, incorrect: 0 },
  };

  const missMap = new Map<
    string,
    { word: string; exam: ExamTrack | 'Custom'; misses: number; attempts: number; matchedVocabId?: string }
  >();

  let logCorrect = 0;
  let logIncorrect = 0;

  for (const log of quizLogs) {
    const matched = byId.get(log.id) ?? byWord.get(log.word.toLowerCase());
    const exam: ExamTrack = matched?.exam ?? log.exam;
    examTotals[exam].total += 1;
    if (log.correct) {
      examTotals[exam].correct += 1;
      logCorrect += 1;
    } else {
      examTotals[exam].incorrect += 1;
      logIncorrect += 1;
      const key = log.word.toLowerCase();
      const prev = missMap.get(key) ?? {
        word: matched?.word ?? log.word,
        exam,
        misses: 0,
        attempts: 0,
        matchedVocabId: matched?.id,
      };
      prev.misses += 1;
      prev.attempts += 1;
      missMap.set(key, prev);
    }
  }

  let cardRight = 0;
  let cardWrong = 0;
  const recentMissOrder: string[] = [];

  for (const [id, card] of Object.entries(progress.cards)) {
    const matched = byId.get(id);
    cardRight += card.right ?? 0;
    cardWrong += card.wrong ?? 0;
    if ((card.wrong ?? 0) > 0) {
      const key = (matched?.word ?? id).toLowerCase();
      recentMissOrder.push(key);
      const existing = missMap.get(key);
      if (!existing) {
        missMap.set(key, {
          word: matched?.word ?? id,
          exam: matched?.exam ?? 'Custom',
          misses: card.wrong,
          attempts: (card.right ?? 0) + (card.wrong ?? 0),
          matchedVocabId: matched?.id,
        });
      } else if (existing.misses < card.wrong) {
        existing.misses = card.wrong;
      }
    }
  }

  const totalAnswers = quizLogs.length > 0 ? quizLogs.length : cardRight + cardWrong;
  const correctAnswers = quizLogs.length > 0 ? logCorrect : cardRight;
  const incorrectAnswers = quizLogs.length > 0 ? logIncorrect : cardWrong;
  const accuracy = totalAnswers > 0 ? Math.round((correctAnswers / totalAnswers) * 100) : 0;
  const hasEnoughData = totalAnswers >= 5;

  const byExam: ExamBreakdownRow[] = (['TGAT1', 'A-Level', 'TOEIC'] as ExamTrack[]).map((exam) => {
    const row = examTotals[exam];
    return {
      exam,
      total: row.total,
      correct: row.correct,
      incorrect: row.incorrect,
      accuracy: row.total > 0 ? Math.round((row.correct / row.total) * 100) : 0,
    };
  });

  const topMissed = Array.from(missMap.values())
    .sort((a, b) => b.misses - a.misses || b.attempts - a.attempts)
    .slice(0, 6);

  const patterns: ConfusionPattern[] = [];
  if (hasEnoughData) {
    const trapHits = Array.from(missMap.values()).filter((m) => {
      const vocab = m.matchedVocabId ? byId.get(m.matchedVocabId) : byWord.get(m.word.toLowerCase());
      return Boolean(vocab?.trap_pair) || vocab?.nodes.some((n) => n.relation === 'trap');
    });
    if (trapHits.length >= 2) {
      patterns.push({
        id: 'spelling_twins',
        labelTh: 'คำแฝดและคู่สะกดใกล้เคียง',
        labelEn: 'Look-alike & spelling twins',
        evidenceTh: `พบการพลาดในคำที่มีจุดลวง ${trapHits.length} คำ`,
        evidenceEn: `${trapHits.length} missed items have documented trap pairs`,
        count: trapHits.length,
      });
    }

    const aLevelMisses = examTotals['A-Level'].incorrect;
    if (aLevelMisses >= 2) {
      patterns.push({
        id: 'tone_nuance',
        labelTh: 'น้ำเสียงและบริบทเชิงลึก (A-Level)',
        labelEn: 'Tone & deep reading nuance',
        evidenceTh: `ตอบผิดในหมวด A-Level ${aLevelMisses} ครั้ง`,
        evidenceEn: `${aLevelMisses} incorrect answers in A-Level`,
        count: aLevelMisses,
      });
    }

    const toeicMisses = examTotals.TOEIC.incorrect;
    if (toeicMisses >= 2) {
      patterns.push({
        id: 'pos_context',
        labelTh: 'บริบทหน้าที่คำในที่ทำงาน (TOEIC)',
        labelEn: 'Workplace & part-of-speech context',
        evidenceTh: `ตอบผิดในหมวด TOEIC ${toeicMisses} ครั้ง`,
        evidenceEn: `${toeicMisses} incorrect answers in TOEIC`,
        count: toeicMisses,
      });
    }

    const repeatMisses = Array.from(missMap.values()).filter((m) => m.misses >= 2);
    if (repeatMisses.length >= 1) {
      patterns.push({
        id: 'repeat_misses',
        labelTh: 'คำเดิมที่พลาดซ้ำหลายรอบ',
        labelEn: 'Recurring repeat misses',
        evidenceTh: `มี ${repeatMisses.length} คำที่พลาดอย่างน้อย 2 ครั้ง`,
        evidenceEn: `${repeatMisses.length} words missed 2+ times`,
        count: repeatMisses.length,
      });
    }
  }

  const latestLogIndex = new Map<string, number>();
  quizLogs.forEach((log, idx) => {
    if (!log.correct) latestLogIndex.set(log.word.toLowerCase(), idx);
  });

  const rescueDeck = words
    .filter((w) => {
      const m = missMap.get(w.word.toLowerCase());
      return Boolean(m && m.misses > 0) || Boolean(progress.cards[w.id] && progress.cards[w.id].wrong > 0);
    })
    .sort((a, b) => {
      const aKey = a.word.toLowerCase();
      const bKey = b.word.toLowerCase();
      const aMiss = missMap.get(aKey)?.misses ?? progress.cards[a.id]?.wrong ?? 0;
      const bMiss = missMap.get(bKey)?.misses ?? progress.cards[b.id]?.wrong ?? 0;
      if (bMiss !== aMiss) return bMiss - aMiss;

      const aRecent = latestLogIndex.get(aKey) ?? (recentMissOrder.includes(aKey) ? 0 : -1);
      const bRecent = latestLogIndex.get(bKey) ?? (recentMissOrder.includes(bKey) ? 0 : -1);
      if (bRecent !== aRecent) return bRecent - aRecent;

      if (selectedExam) {
        const aTrack = a.exam === selectedExam ? 0 : 1;
        const bTrack = b.exam === selectedExam ? 0 : 1;
        if (aTrack !== bTrack) return aTrack - bTrack;
      }
      return a.word.localeCompare(b.word);
    });

  return {
    totalAnswers,
    correctAnswers,
    incorrectAnswers,
    accuracy,
    hasEnoughData,
    byExam,
    topMissed,
    patterns,
    rescueDeck,
  };
}

export function pickBestVoice(
  synth: SpeechSynthesis,
  chosenAccent: 'us' | 'uk'
): SpeechSynthesisVoice | undefined {
  const targetLang = chosenAccent === 'uk' ? 'en-gb' : 'en-us';
  const voices = synth.getVoices();
  const byLang = voices.filter((v) => v.lang.toLowerCase().replace('_', '-') === targetLang);
  const pool = byLang.length > 0 ? byLang : voices.filter((v) => v.lang.toLowerCase().startsWith('en'));

  const score = (v: SpeechSynthesisVoice) => {
    const n = v.name.toLowerCase();
    if (n.includes('natural')) return 100;
    if (n.includes('google')) return 90;
    if (n.includes('premium')) return 85;
    if (n.includes('enhanced')) return 80;
    if (n.includes('siri')) return 75;
    if (n.includes('ava') || n.includes('allison') || n.includes('serena') || n.includes('daniel')) return 60;
    if (n.includes('samantha')) return 40;
    return 10;
  };

  return [...pool].sort((a, b) => score(b) - score(a))[0];
}
