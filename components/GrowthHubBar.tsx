'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import type { createBrowserClient } from '@supabase/ssr';
import {
  Calendar,
  Check,
  CheckCircle2,
  Flame,
  Share2,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  type ExamTrack,
  type Progress,
  type VocabItem,
} from '@/lib/curio-pro';
import {
  downloadStoryTicketPng,
  filterByUrgencyPack,
  getDailyTrapQuestion,
  safeReadDailyTrap,
  saveDailyTrap,
  URGENCY_PACKS,
  type DailyTrapRecord,
  type StoryTicketOptions,
  type UrgencyPackKey,
} from '@/lib/curio-growth';

interface GrowthHubBarProps {
  words: VocabItem[];
  activeExam?: ExamTrack;
  urgencyPack?: UrgencyPackKey;
  onChangePack?: (pack: UrgencyPackKey) => void;
  progress?: Progress;
  solvedIds?: string[];
  today: string;
  lang: 'th' | 'en';
  supabase: ReturnType<typeof createBrowserClient> | null;
  onRecordDailyAnswer: (wordId: string, word: string, exam: ExamTrack, correct: boolean) => void;
  onDailyOpenChange?: (open: boolean) => void;
}

interface UrgencyPackPickerProps {
  words: VocabItem[];
  activeExam: ExamTrack;
  urgencyPack: UrgencyPackKey;
  onChangePack: (pack: UrgencyPackKey) => void;
  progress: Progress;
  solvedIds: string[];
  today: string;
  lang: 'th' | 'en';
}

interface CommunityStats {
  total: number;
  correct: number;
}

export function GrowthHubBar({
  words,
  today,
  lang,
  supabase,
  onRecordDailyAnswer,
  onDailyOpenChange,
}: GrowthHubBarProps) {
  const dailyQuestion = useMemo(() => getDailyTrapQuestion(words, today), [words, today]);
  const [dailyOpen, setDailyOpen] = useState(false);
  const [dailyRecord, setDailyRecord] = useState<DailyTrapRecord | null>(null);
  const [community, setCommunity] = useState<CommunityStats | null>(null);

  useEffect(() => {
    if (!today) return;
    const timer = window.setTimeout(() => {
      setDailyRecord(safeReadDailyTrap(today));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [today]);

  useEffect(() => {
    if (!supabase || !today) return;
    let cancelled = false;
    async function loadCommunity() {
      const { data, error } = await supabase!
        .from('daily_trap_attempts')
        .select('is_correct')
        .eq('day_key', today);
      if (cancelled || error || !Array.isArray(data)) return;
      const total = data.length;
      const correct = data.filter((r) => Boolean((r as { is_correct?: boolean }).is_correct)).length;
      setCommunity({ total, correct });
    }
    loadCommunity();
    return () => {
      cancelled = true;
    };
  }, [supabase, today]);

  const handleDailyPick = async (idx: number) => {
    if (dailyRecord || !today) return;
    const correct = idx === dailyQuestion.answerIndex;
    const rec: DailyTrapRecord = {
      day: today,
      wordId: dailyQuestion.id,
      word: dailyQuestion.word,
      pickedIndex: idx,
      correct,
    };
    setDailyRecord(rec);
    saveDailyTrap(rec);
    onRecordDailyAnswer(dailyQuestion.id, dailyQuestion.word, dailyQuestion.exam, correct);

    if (supabase) {
      const { error } = await supabase.from('daily_trap_attempts').insert({
        day_key: today,
        word_id: dailyQuestion.id,
        is_correct: correct,
      });
      if (!error) {
        setCommunity((prev) => ({
          total: (prev?.total ?? 0) + 1,
          correct: (prev?.correct ?? 0) + (correct ? 1 : 0),
        }));
      }
    }
  };

  const communityAccuracy =
    community && community.total > 0
      ? Math.round((community.correct / community.total) * 100)
      : null;

  return (
    <div className="mb-6 space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        <div className="lg:col-span-12 curio-panel rounded-[20px] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-[12px] bg-accent-soft text-accent-ink flex items-center justify-center shrink-0">
                <Calendar className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-accent-ink">
                    Daily Trap • {today || 'TODAY'}
                  </span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-surface-muted text-ink-secondary font-medium">
                    {dailyQuestion.exam}
                  </span>
                </div>
                <p className="text-[14px] font-semibold text-ink leading-relaxed">
                  {dailyRecord
                    ? dailyRecord.correct
                      ? lang === 'th'
                        ? `ผ่านคำลวงประจำวันนี้แล้ว (${dailyQuestion.word})`
                        : `Solved today's trap (${dailyQuestion.word})`
                      : lang === 'th'
                      ? `เก็บจุดพลาดประจำวันนี้แล้ว (${dailyQuestion.word})`
                      : `Logged today's trap (${dailyQuestion.word})`
                    : lang === 'th'
                    ? 'คำลวงประจำวัน (วันละ 1 ข้อ — โจทย์เดียวกันทั้งประเทศ)'
                    : "Today's 1-Question Daily Trap"}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                const nextOpen = !dailyOpen;
                setDailyOpen(nextOpen);
                onDailyOpenChange?.(nextOpen);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer shrink-0 ${
                dailyRecord ? 'btn-secondary' : 'btn-primary'
              }`}
            >
              {dailyOpen
                ? lang === 'th'
                  ? 'ซ่อนโจทย์'
                  : 'Hide'
                : dailyRecord
                ? lang === 'th'
                  ? 'ดูเฉลย & สถิติ'
                  : 'View Result'
                : lang === 'th'
                ? 'ลองตอบวันนี้'
                : 'Answer Now'}
            </button>
          </div>

          {dailyOpen && (
            <div className="pt-3 border-t border-line space-y-4">
              <p className="font-editorial text-[22px] sm:text-[24px] leading-snug text-ink">
                {dailyQuestion.sentence}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {dailyQuestion.options.map((opt, idx) => {
                  const done = dailyRecord !== null;
                  const isRight = idx === dailyQuestion.answerIndex;
                  const isPicked = dailyRecord?.pickedIndex === idx;
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={done}
                      onClick={() => handleDailyPick(idx)}
                      className={`px-4 py-3 rounded-xl border text-left text-sm flex items-center justify-between gap-2 transition cursor-pointer disabled:cursor-default ${
                        done && isRight
                          ? 'bg-success-soft border-success-border text-success-ink font-medium'
                          : done && isPicked && !isRight
                          ? 'bg-error-soft border-error-border text-error-ink'
                          : done
                          ? 'bg-surface border-line text-ink-secondary'
                          : 'btn-secondary'
                      }`}
                    >
                      <span>{opt}</span>
                      {done && isRight && <CheckCircle2 className="w-4 h-4 text-success" />}
                      {done && isPicked && !isRight && <XCircle className="w-4 h-4 text-error" />}
                    </button>
                  );
                })}
              </div>

              {dailyRecord && (
                <div className="rounded-2xl bg-paper border border-line p-4 space-y-2 text-xs">
                  <p className="text-ink leading-relaxed">
                    {lang === 'th' ? dailyQuestion.explanationTh : dailyQuestion.explanationEn}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line text-ink-secondary">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Flame className="w-3.5 h-3.5 text-accent" />
                      {communityAccuracy !== null && community && community.total >= 3
                        ? lang === 'th'
                          ? `ผู้เล่นทั้งหมดตอบข้อนี้ถูก ${communityAccuracy}% (จาก ${community.total} คำตอบจริง)`
                          : `${communityAccuracy}% of players answered correctly today (${community.total} responses)`
                        : lang === 'th'
                        ? 'บันทึกคำตอบของคุณแล้ว — กลับมาเช็กสถิติรวมระหว่างวันได้'
                        : 'Response recorded — real community accuracy updates as more players answer.'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <Link
          href="/check"
          className="lg:col-span-12 min-h-11 inline-flex items-center gap-2 text-sm text-ink-secondary hover:text-ink underline underline-offset-4 decoration-line-strong w-fit"
        >
          <Zap className="w-3.5 h-3.5 text-accent" />
          {lang === 'th' ? 'หรือลองด่านวัดใจ 30 วินาที (3 ข้อ)' : 'Or try the 30-second check (3 questions)'}
        </Link>
      </div>
    </div>
  );
}

export function UrgencyPackPicker({
  words,
  activeExam,
  urgencyPack,
  onChangePack,
  progress,
  solvedIds,
  today,
  lang,
}: UrgencyPackPickerProps) {
  const examWords = words.filter((w) => w.exam === activeExam);
  return (
    <select
      value={urgencyPack}
      onChange={(e) => onChangePack(e.target.value as UrgencyPackKey)}
      aria-label={lang === 'th' ? 'ชุดคำ' : 'Word set'}
      className="min-h-11 min-w-0 max-w-[65%] rounded-xl border border-line bg-surface px-2.5 text-base sm:text-xs text-ink cursor-pointer"
    >
      {URGENCY_PACKS.map((pack) => (
        <option key={pack.key} value={pack.key}>
          {lang === 'th' ? pack.labelTh : pack.labelEn} ({filterByUrgencyPack(examWords, pack.key, progress, solvedIds, today).length})
        </option>
      ))}
    </select>
  );
}

export function StoryTicketButton(props: StoryTicketOptions) {
  const [saved, setSaved] = useState(false);

  const handleClick = async () => {
    await downloadStoryTicketPng(props);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2200);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className="w-full py-3 px-4 rounded-xl bg-accent-soft border border-accent-border text-accent-ink hover:opacity-90 text-[14px] font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
    >
      {saved ? <Check className="w-4 h-4 text-success" /> : <Share2 className="w-4 h-4" />}
      <span>
        {saved
          ? props.lang === 'th'
            ? 'บันทึกภาพ Story 9:16 แล้ว'
            : 'Saved 9:16 Story PNG'
          : props.lang === 'th'
          ? 'บันทึกขนาด IG Story / TikTok (9:16)'
          : 'Download IG Story / TikTok (9:16)'}
      </span>
    </button>
  );
}