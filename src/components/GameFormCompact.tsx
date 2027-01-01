import React, { useState, useEffect } from 'react';
import type { GameRecord, Rank, RankTier, Room, Rule } from '../types';
import { calcDanPoint, isRoomAllowedForRank } from '../lib/mahjongLogic';
import { Send, CheckCircle2, RotateCcw, AlertTriangle, ClipboardPaste } from 'lucide-react';

interface Props {
  onAdd: (record: GameRecord) => Promise<void> | void;
  currentRank: RankTier;
  onOpenKoromoImport?: () => void;
}

const LAST_RULE_KEY = 'mahjongsoul_form_last_rule';
const LAST_ROOM_KEY = 'mahjongsoul_form_last_room';

const RANK_STYLES: Record<Rank, { active: string; inactive: string }> = {
  1: {
    active: 'bg-emerald-500 border-emerald-500 text-white shadow-sm',
    inactive:
      'border-slate-300/80 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:border-emerald-400 hover:text-emerald-600 dark:hover:text-emerald-400',
  },
  2: {
    active: 'bg-amber-500 border-amber-500 text-white shadow-sm',
    inactive:
      'border-slate-300/80 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:border-amber-400 hover:text-amber-600 dark:hover:text-amber-400',
  },
  3: {
    active: 'bg-purple-500 border-purple-500 text-white shadow-sm',
    inactive:
      'border-slate-300/80 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:border-purple-400 hover:text-purple-600 dark:hover:text-purple-400',
  },
  4: {
    active: 'bg-rose-500 border-rose-500 text-white shadow-sm',
    inactive:
      'border-slate-300/80 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:border-rose-400 hover:text-rose-600 dark:hover:text-rose-400',
  },
};

function getLocalISOString(): string {
  const tzoffset = new Date().getTimezoneOffset() * 60000;
  return new Date(Date.now() - tzoffset).toISOString().slice(0, 16);
}

export default function GameFormCompact({ onAdd, currentRank, onOpenKoromoImport }: Props) {
  const [dateTime, setDateTime] = useState(getLocalISOString());
  const [isDateModified, setIsDateModified] = useState(false);
  const [rank, setRank] = useState<Rank | null>(null);
  const [rule, setRule] = useState<Rule>(() => {
    try {
      const saved = localStorage.getItem(LAST_RULE_KEY);
      return saved === '東風' || saved === '東南' ? saved : '東南';
    } catch {
      return '東南';
    }
  });
  const [room, setRoom] = useState<Room>(() => {
    try {
      const saved = localStorage.getItem(LAST_ROOM_KEY);
      return saved === '玉の間' || saved === '王座の間' ? saved : '玉の間';
    } catch {
      return '玉の間';
    }
  });
  const [scoreHundreds, setScoreHundreds] = useState<string>('250');
  const [success, setSuccess] = useState(false);

  // 手動変更していなければ現在時刻に自動追従
  useEffect(() => {
    if (!isDateModified) {
      const timer = setInterval(() => {
        setDateTime(getLocalISOString());
      }, 10000);
      return () => clearInterval(timer);
    }
  }, [isDateModified]);

  const handleRuleChange = (next: Rule) => {
    setRule(next);
    try {
      localStorage.setItem(LAST_RULE_KEY, next);
    } catch { /* ignore storage errors */ }
  };

  const handleRoomChange = (next: Room) => {
    setRoom(next);
    try {
      localStorage.setItem(LAST_ROOM_KEY, next);
    } catch { /* ignore storage errors */ }
  };

  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setDateTime(e.target.value);
    setIsDateModified(true);
  };

  const handleResetNow = () => {
    setDateTime(getLocalISOString());
    setIsDateModified(false);
  };

  const parsedHundreds =
    scoreHundreds.trim() === '' || scoreHundreds === '-' ? NaN : Number(scoreHundreds);
  const isScoreValid = Number.isInteger(parsedHundreds) && parsedHundreds >= -2000 && parsedHundreds <= 3000;
  const finalScore = isScoreValid ? parsedHundreds * 100 : 0;

  const isThroneBelowMaster = !isRoomAllowedForRank(room, rule, currentRank);
  const isFormValid = rank !== null && isScoreValid && dateTime.trim() !== '';

  const previewPtDelta =
    rank !== null && isScoreValid
      ? calcDanPoint(room, rule, currentRank, rank, finalScore)
      : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid || rank === null) return;

    const [datePart, timePart] = dateTime.includes('T')
      ? dateTime.split('T')
      : [dateTime.slice(0, 10), '00:00'];

    const newRecord: GameRecord = {
      id: Date.now().toString() + Math.random().toString(36).substring(2, 9),
      date: datePart,
      time: timePart ? timePart.slice(0, 5) : undefined,
      rank,
      finalScore,
      rule,
      room,
      startRank: currentRank,
      pointChanged: 0,
      endRank: currentRank,
      endRankPt: 0,
    };

    await onAdd(newRecord);
    setSuccess(true);
    setTimeout(() => setSuccess(false), 1800);
    setDateTime(getLocalISOString());
    setIsDateModified(false);
    setRank(null);
    setScoreHundreds('250');
  };

  return (
    <div className="space-y-1.5">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col lg:flex-row lg:items-center gap-2 w-full rounded-2xl p-2 bg-white/80 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/70 shadow-sm"
      >
        {/* ① 部屋 & ルール（1クリック・前回値を記憶） */}
        <div className="grid grid-cols-2 lg:flex items-center gap-2 shrink-0">
          <div className="inline-flex bg-slate-200/80 dark:bg-slate-800/80 p-0.5 rounded-xl border border-slate-300/60 dark:border-slate-700/60">
            {(
              [
                { val: '玉の間', label: '玉の間' },
                { val: '王座の間', label: '王座' },
              ] as { val: Room; label: string }[]
            ).map((opt) => (
              <button
                key={opt.val}
                type="button"
                onClick={() => handleRoomChange(opt.val)}
                className={`flex-1 lg:flex-none px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                  room === opt.val
                    ? opt.val === '王座の間'
                      ? 'bg-white dark:bg-slate-700 text-amber-600 dark:text-amber-300 shadow-sm'
                      : 'bg-white dark:bg-slate-700 text-teal-600 dark:text-teal-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="inline-flex bg-slate-200/80 dark:bg-slate-800/80 p-0.5 rounded-xl border border-slate-300/60 dark:border-slate-700/60">
            {(
              [
                { val: '東南', label: '東南' },
                { val: '東風', label: '東風' },
              ] as { val: Rule; label: string }[]
            ).map((opt) => (
              <button
                key={opt.val}
                type="button"
                onClick={() => handleRuleChange(opt.val)}
                className={`flex-1 lg:flex-none px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                  rule === opt.val
                    ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* 区切り線 (PC) */}
        <div className="hidden lg:block w-px h-7 bg-slate-200 dark:bg-slate-700 shrink-0" />

        {/* ② 順位ボタン（1〜4位） */}
        <div className="grid grid-cols-4 gap-1.5 lg:flex lg:gap-1 shrink-0">
          {([1, 2, 3, 4] as Rank[]).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRank(r)}
              className={`h-10 lg:w-9 lg:h-9 rounded-xl text-sm font-extrabold border transition-all duration-150 ${
                rank === r ? RANK_STYLES[r].active : RANK_STYLES[r].inactive
              }`}
              aria-label={`${r}位`}
            >
              {r}
            </button>
          ))}
        </div>

        {/* 区切り線 (PC) */}
        <div className="hidden lg:block w-px h-7 bg-slate-200 dark:bg-slate-700 shrink-0" />

        {/* ③ 最終点数（予想Ptプレビュー付き） & 日時 */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 flex-1 min-w-0">
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="relative flex items-center w-28 lg:w-32">
              <input
                type="text"
                inputMode="numeric"
                value={scoreHundreds}
                onChange={(e) => {
                  const raw = e.target.value.replace(/[^0-9-]/g, '');
                  const cleaned = raw.replace(/(?!^)-/g, '').replace(/^(-?)0+(\d)/, '$1$2');
                  setScoreHundreds(cleaned);
                }}
                onFocus={(e) => e.target.select()}
                placeholder="250"
                aria-label="最終点数（百点単位）"
                className="glass-input w-full h-9 pl-3 pr-10 text-right text-xs md:text-sm font-extrabold tabular-nums rounded-xl"
              />
              <span className="absolute right-2.5 text-xs font-bold text-slate-400 pointer-events-none">
                00点
              </span>
            </div>
            {previewPtDelta !== null && (
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10.5px] font-extrabold tabular-nums whitespace-nowrap ${
                  previewPtDelta > 0
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : previewPtDelta < 0
                    ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                    : 'bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                }`}
                title="予想獲得・変動Pt"
              >
                {previewPtDelta > 0 ? `+${previewPtDelta}` : previewPtDelta}pt
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 flex-1 min-w-[165px]">
            <input
              type="datetime-local"
              value={dateTime}
              onChange={handleDateChange}
              aria-label="対局日時"
              className="glass-input flex-1 min-w-0 h-9 px-2.5 text-xs font-semibold tabular-nums rounded-xl"
            />
            {isDateModified && (
              <button
                type="button"
                onClick={handleResetNow}
                title="現在時刻に戻す"
                aria-label="現在時刻に戻す"
                className="h-9 px-2 rounded-xl border border-slate-300/80 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:border-indigo-400 transition-colors shrink-0 inline-flex items-center gap-1 text-[11px] font-bold"
              >
                <RotateCcw size={12} />
                <span className="hidden sm:inline">今</span>
              </button>
            )}
          </div>
        </div>

        {/* ④ 記録ボタン & 牌譜屋一括取込ボタン */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="submit"
            disabled={!isFormValid}
            className={`flex-1 lg:flex-none h-10 lg:h-9 px-4 rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 transition-all active:scale-95 ${
              success
                ? 'bg-emerald-600 text-white shadow-sm'
                : isFormValid
                ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-[0_0_15px_rgba(99,102,241,0.25)] hover:shadow-[0_0_20px_rgba(99,102,241,0.4)]'
                : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
            }`}
          >
            {success ? (
              <>
                <CheckCircle2 size={14} /> 記録完了
              </>
            ) : (
              <>
                <Send size={13} /> 記録
              </>
            )}
          </button>
          {onOpenKoromoImport && (
            <button
              type="button"
              onClick={onOpenKoromoImport}
              title="雀魂牌譜屋のページをコピー＆貼り付けしてまとめて取り込み"
              className="h-10 lg:h-9 px-3 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 border border-indigo-300/80 dark:border-indigo-500/40 bg-indigo-50/80 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 transition-all active:scale-95"
            >
              <ClipboardPaste size={13} />
              <span>牌譜屋取込</span>
            </button>
          )}
        </div>
      </form>

      {isThroneBelowMaster && (
        <div className="px-3 py-1.5 rounded-xl bg-amber-50/90 dark:bg-amber-500/10 border border-amber-300/70 dark:border-amber-500/30 text-[11px] font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
          <AlertTriangle size={13} className="shrink-0" />
          <span>
            現在の段位（{currentRank}）は王座の間の対象外です。このまま記録すると雀聖1の順位点テーブルで試算されます。
          </span>
        </div>
      )}
    </div>
  );
}