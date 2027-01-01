import React, { useState, useMemo } from 'react';
import {
  Trophy,
  TrendingUp,
  TrendingDown,
  Award,
  Sparkles,
  Frown,
  Gamepad2,
  Calendar,
  Flame,
  ShieldCheck,
  Skull,
  Hourglass,
  Star,
  ChevronUp,
  ChevronDown,
  Zap,
} from 'lucide-react';
import type { GameRecord, Room } from '../types';
import {
  computePeriodRankings,
  computeRoomRecordSummary,
  formatDateRange,
  formatMilestoneDateTime,
  type PeriodUnit,
  type RuleFilter,
} from '../lib/recordsRoom';

interface Props {
  records: GameRecord[];
}

const ROOM_META: {
  room: Room;
  title: string;
  accent: string;
  activeBorder: string;
  badgeBg: string;
}[] = [
  {
    room: '王座の間',
    title: '王座の間',
    accent: 'text-purple-600 dark:text-purple-400',
    activeBorder: 'border-purple-500 bg-purple-50/60 dark:bg-purple-500/10 shadow-sm',
    badgeBg: 'bg-purple-500/15 text-purple-700 dark:text-purple-300',
  },
  {
    room: '玉の間',
    title: '玉の間',
    accent: 'text-teal-600 dark:text-teal-400',
    activeBorder: 'border-teal-500 bg-teal-50/60 dark:bg-teal-500/10 shadow-sm',
    badgeBg: 'bg-teal-500/15 text-teal-700 dark:text-teal-300',
  },
];

function getRankBadgeStyle(index: number): string {
  switch (index) {
    case 0:
      return 'bg-amber-400 text-amber-950';
    case 1:
      return 'bg-slate-300 text-slate-900';
    case 2:
      return 'bg-amber-700 text-amber-50';
    default:
      return 'bg-slate-600 text-white';
  }
}

function getRankIcon(index: number): React.ReactNode {
  return index === 0 ? <Trophy size={14} /> : <Award size={14} />;
}

const RecordsRoom = React.memo(function RecordsRoom({ records }: Props) {
  const [selectedRoom, setSelectedRoom] = useState<Room>('王座の間');
  const [ruleFilter, setRuleFilter] = useState<RuleFilter>('all');
  const [timeUnit, setTimeUnit] = useState<PeriodUnit>('day');

  const hasBothRules = useMemo(() => {
    let hasTonpu = false;
    let hasHanchan = false;
    for (let i = 0; i < records.length; i++) {
      if (records[i].rule === '東風') hasTonpu = true;
      else if (records[i].rule === '東南') hasHanchan = true;
      if (hasTonpu && hasHanchan) return true;
    }
    return false;
  }, [records]);

  const effectiveRuleFilter: RuleFilter = hasBothRules ? ruleFilter : 'all';

  const scopedRecords = useMemo(() => {
    if (effectiveRuleFilter === 'all') return records;
    return records.filter((r) => r.rule === effectiveRuleFilter);
  }, [records, effectiveRuleFilter]);

  // 王座の間・玉の間の2卓に分離して集計
  const throneRecords = useMemo(
    () => scopedRecords.filter((r) => r.room === '王座の間'),
    [scopedRecords]
  );
  const jadeRecords = useMemo(
    () => scopedRecords.filter((r) => r.room === '玉の間'),
    [scopedRecords]
  );

  const throneStats = useMemo(
    () => computeRoomRecordSummary('王座の間', throneRecords),
    [throneRecords]
  );
  const jadeStats = useMemo(
    () => computeRoomRecordSummary('玉の間', jadeRecords),
    [jadeRecords]
  );

  const effectiveRoom: Room =
    selectedRoom === '王座の間' && throneRecords.length === 0 && jadeRecords.length > 0
      ? '玉の間'
      : selectedRoom === '玉の間' && jadeRecords.length === 0 && throneRecords.length > 0
      ? '王座の間'
      : selectedRoom;

  const activeRecords = effectiveRoom === '王座の間' ? throneRecords : jadeRecords;
  const activeStats = effectiveRoom === '王座の間' ? throneStats : jadeStats;
  const { consecutive: consecutiveStats, milestones: milestoneStats } = activeStats;

  const { best, worst } = useMemo(
    () => computePeriodRankings(activeRecords, timeUnit),
    [activeRecords, timeUnit]
  );

  if (records.length === 0) {
    return (
      <div className="py-14 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/30 flex flex-col items-center justify-center gap-2">
        <Trophy size={32} className="text-slate-400" />
        <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
          王座の間・玉の間の対局データがありません
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          対局履歴を登録すると、卓ごとの記録室が表示されます。
        </p>
      </div>
    );
  }

  const unitLabel = timeUnit === 'day' ? '日' : timeUnit === 'week' ? '週' : '月';
  const ruleSuffix = effectiveRuleFilter === 'all' ? '' : `（${effectiveRuleFilter}）`;

  const streakCards = [
    {
      label: '最大連勝',
      value: consecutiveStats.wins.maxCount,
      isOngoing:
        consecutiveStats.wins.maxCount >= 2 &&
        consecutiveStats.wins.currentCount === consecutiveStats.wins.maxCount,
      unit: '連勝',
      range: formatDateRange(consecutiveStats.wins.maxStart, consecutiveStats.wins.maxEnd),
      color: 'text-orange-600 dark:text-orange-400',
      iconBg: 'bg-orange-500/10 text-orange-600 dark:text-orange-400',
      icon: <Flame size={16} />,
    },
    {
      label: '最大連対',
      value: consecutiveStats.rentai.maxCount,
      isOngoing:
        consecutiveStats.rentai.maxCount >= 2 &&
        consecutiveStats.rentai.currentCount === consecutiveStats.rentai.maxCount,
      unit: '連続',
      range: formatDateRange(consecutiveStats.rentai.maxStart, consecutiveStats.rentai.maxEnd),
      color: 'text-emerald-600 dark:text-emerald-400',
      iconBg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
      icon: <Sparkles size={16} />,
    },
    {
      label: '避ラス',
      value: consecutiveStats.avoidLast.maxCount,
      isOngoing:
        consecutiveStats.avoidLast.maxCount >= 2 &&
        consecutiveStats.avoidLast.currentCount === consecutiveStats.avoidLast.maxCount,
      unit: '戦',
      range: formatDateRange(
        consecutiveStats.avoidLast.maxStart,
        consecutiveStats.avoidLast.maxEnd
      ),
      color: 'text-cyan-600 dark:text-cyan-400',
      iconBg: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400',
      icon: <ShieldCheck size={16} />,
    },
    {
      label: '連続ラス',
      value: consecutiveStats.consecutiveLasts.maxCount,
      isOngoing:
        consecutiveStats.consecutiveLasts.maxCount >= 2 &&
        consecutiveStats.consecutiveLasts.currentCount ===
          consecutiveStats.consecutiveLasts.maxCount,
      unit: '連続',
      range: formatDateRange(
        consecutiveStats.consecutiveLasts.maxStart,
        consecutiveStats.consecutiveLasts.maxEnd
      ),
      color: 'text-rose-600 dark:text-rose-400',
      iconBg: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
      icon: <Skull size={16} />,
    },
    {
      label: '逆連対',
      value: consecutiveStats.gyakuRentai.maxCount,
      isOngoing:
        consecutiveStats.gyakuRentai.maxCount >= 2 &&
        consecutiveStats.gyakuRentai.currentCount === consecutiveStats.gyakuRentai.maxCount,
      unit: '連続',
      range: formatDateRange(
        consecutiveStats.gyakuRentai.maxStart,
        consecutiveStats.gyakuRentai.maxEnd
      ),
      color: 'text-purple-600 dark:text-purple-400',
      iconBg: 'bg-purple-500/10 text-purple-600 dark:text-purple-400',
      icon: <TrendingDown size={16} />,
    },
    {
      label: '避トップ',
      value: consecutiveStats.noTop.maxCount,
      isOngoing:
        consecutiveStats.noTop.maxCount >= 2 &&
        consecutiveStats.noTop.currentCount === consecutiveStats.noTop.maxCount,
      unit: '戦',
      range: formatDateRange(consecutiveStats.noTop.maxStart, consecutiveStats.noTop.maxEnd),
      color: 'text-amber-600 dark:text-amber-400',
      iconBg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
      icon: <Hourglass size={16} />,
    },
  ];

  const milestoneCards = [
    {
      label: '最高素点',
      value: milestoneStats.maxScore ? milestoneStats.maxScore.score.toLocaleString() : '-',
      unit: milestoneStats.maxScore ? '点' : '',
      sub: milestoneStats.maxScore
        ? `${formatMilestoneDateTime(milestoneStats.maxScore.date, milestoneStats.maxScore.time)} ・ ${milestoneStats.maxScore.rank}位 (${milestoneStats.maxScore.rule})`
        : '',
      color: 'text-emerald-600 dark:text-emerald-400',
      iconBg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
      icon: <Star size={14} />,
    },
    {
      label: '最低素点',
      value: milestoneStats.minScore ? milestoneStats.minScore.score.toLocaleString() : '-',
      unit: milestoneStats.minScore ? '点' : '',
      sub: milestoneStats.minScore
        ? `${formatMilestoneDateTime(milestoneStats.minScore.date, milestoneStats.minScore.time)} ・ ${milestoneStats.minScore.rank}位 (${milestoneStats.minScore.rule})`
        : '',
      color: 'text-rose-600 dark:text-rose-400',
      iconBg: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
      icon: <ChevronDown size={14} />,
    },
    {
      label: '最大段位PT',
      value: milestoneStats.maxDan ? milestoneStats.maxDan.label : '-',
      unit: '',
      sub: milestoneStats.maxDan
        ? formatMilestoneDateTime(milestoneStats.maxDan.date, milestoneStats.maxDan.time)
        : '',
      color: 'text-indigo-600 dark:text-indigo-400',
      iconBg: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
      icon: <ChevronUp size={14} />,
    },
    {
      label: '最小段位PT',
      value: milestoneStats.minDan ? milestoneStats.minDan.label : '-',
      unit: '',
      sub: milestoneStats.minDan
        ? formatMilestoneDateTime(milestoneStats.minDan.date, milestoneStats.minDan.time)
        : '',
      color: 'text-purple-600 dark:text-purple-400',
      iconBg: 'bg-purple-500/10 text-purple-600 dark:text-purple-400',
      icon: <TrendingDown size={14} />,
    },
  ];

  return (
    <div className="space-y-6">
      {/* ルール切替（東南・東風の両方がある場合のみ表示） */}
      {hasBothRules && (
        <div className="flex items-center justify-end">
          <div className="inline-flex bg-slate-200/80 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-300/60 dark:border-slate-700/60">
            {(
              [
                { id: 'all', label: '全ルール' },
                { id: '東南', label: '東南' },
                { id: '東風', label: '東風' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRuleFilter(opt.id)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  effectiveRuleFilter === opt.id
                    ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ⓪ 王座の間・玉の間 2卓サマリー比較（クリックで詳細を切替） */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {ROOM_META.map((meta) => {
          const list = meta.room === '王座の間' ? throneRecords : jadeRecords;
          const st = meta.room === '王座の間' ? throneStats : jadeStats;
          const isSelected = effectiveRoom === meta.room;
          return (
            <button
              key={meta.room}
              type="button"
              onClick={() => setSelectedRoom(meta.room)}
              disabled={list.length === 0}
              className={`text-left rounded-2xl p-4 border transition-all disabled:opacity-45 disabled:cursor-not-allowed ${
                isSelected
                  ? meta.activeBorder
                  : 'border-slate-200 dark:border-slate-700/70 bg-slate-50/90 dark:bg-slate-800/50 hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`text-sm font-extrabold ${meta.accent}`}>{meta.title}</span>
                  {isSelected && list.length > 0 && (
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${meta.badgeBg}`}>
                      表示中
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0 tabular-nums">
                  {list.length > 0 && st.stableRank !== '-' && (
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-300">
                      安定 {st.stableRank}
                    </span>
                  )}
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {list.length}戦
                  </span>
                </div>
              </div>

              {list.length === 0 ? (
                <div className="text-xs text-slate-400">データなし</div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center tabular-nums">
                  <div className="rounded-lg bg-white/70 dark:bg-slate-900/50 py-1.5 px-1">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">最大連勝</div>
                    <div className="text-sm font-extrabold text-orange-600 dark:text-orange-400">
                      {st.consecutive.wins.maxCount}
                    </div>
                  </div>
                  <div className="rounded-lg bg-white/70 dark:bg-slate-900/50 py-1.5 px-1">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">最大連対</div>
                    <div className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                      {st.consecutive.rentai.maxCount}
                    </div>
                  </div>
                  <div className="rounded-lg bg-white/70 dark:bg-slate-900/50 py-1.5 px-1">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">避ラス</div>
                    <div className="text-sm font-extrabold text-cyan-600 dark:text-cyan-400">
                      {st.consecutive.avoidLast.maxCount}
                    </div>
                  </div>
                  <div className="rounded-lg bg-white/70 dark:bg-slate-900/50 py-1.5 px-1">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">最高素点</div>
                    <div className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
                      {st.milestones.maxScore ? st.milestones.maxScore.score.toLocaleString() : '-'}
                    </div>
                  </div>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* ① 連続記録（選択中の卓のみ） */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5 uppercase tracking-wider">
          <Trophy size={14} className="text-indigo-500 dark:text-indigo-400" />
          {effectiveRoom}
          {ruleSuffix} 連続記録
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {streakCards.map((c) => (
            <div
              key={c.label}
              className="rounded-xl p-3 bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60 flex flex-col justify-between"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
                      {c.label}
                    </p>
                    {c.isOngoing && (
                      <span className="px-1.5 py-[1px] rounded text-[9px] font-bold bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
                        継続中
                      </span>
                    )}
                  </div>
                  <p className={`mt-1 text-xl font-extrabold tabular-nums leading-none ${c.color}`}>
                    {c.value}
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 ml-0.5">
                      {c.unit}
                    </span>
                  </p>
                </div>
                <div className={`p-2 rounded-lg shrink-0 ${c.iconBg}`}>{c.icon}</div>
              </div>
              {c.value > 0 && c.range && (
                <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-2 pt-1.5 border-t border-slate-200/70 dark:border-slate-700/50 leading-tight tabular-nums">
                  {c.range}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* ② マイルストーン記録（選択中の卓のみ） */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5 uppercase tracking-wider">
          <Zap size={14} className="text-amber-500 dark:text-amber-400" />
          {effectiveRoom}
          {ruleSuffix} マイルストーン記録
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {milestoneCards.map((m) => (
            <div
              key={m.label}
              className="rounded-xl p-3 bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60 flex flex-col justify-between gap-1.5"
            >
              <div className="flex items-center justify-between">
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
                  {m.label}
                </p>
                <div className={`p-1.5 rounded-lg ${m.iconBg}`}>{m.icon}</div>
              </div>
              <p className={`text-xl font-extrabold tabular-nums leading-tight ${m.color}`}>
                {m.value}
                {m.unit && (
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 ml-0.5">
                    {m.unit}
                  </span>
                )}
              </p>
              {m.sub && (
                <p className="text-[10px] text-slate-500 dark:text-slate-400 pt-1.5 border-t border-slate-200/70 dark:border-slate-700/50 tabular-nums">
                  {m.sub}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* ③ 期間別ポイントランキング（選択中の卓のみ） */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5 uppercase tracking-wider">
            <Calendar size={14} className="text-indigo-500 dark:text-indigo-400" />
            {effectiveRoom}
            {ruleSuffix} 期間別ポイントランキング
          </h3>
          <div className="inline-flex bg-slate-200/80 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-300/60 dark:border-slate-700/60">
            {(['day', 'week', 'month'] as const).map((unit) => (
              <button
                key={unit}
                type="button"
                onClick={() => setTimeUnit(unit)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  timeUnit === unit
                    ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {unit === 'day' ? '日別' : unit === 'week' ? '週別' : '月別'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* 栄光の記録 */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700/70 bg-white/95 dark:bg-slate-950/70 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <TrendingUp size={16} />
              </div>
              <div>
                <h4 className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400">
                  栄光の記録（最高獲得Pt）
                </h4>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  1{unitLabel}あたりのトップ3
                </p>
              </div>
            </div>
            <div className="divide-y divide-slate-200/70 dark:divide-slate-800/60">
              {best.length === 0 ? (
                <div className="text-center py-10 text-slate-500 dark:text-slate-400 text-xs">
                  プラスポイントの記録がまだありません。
                </div>
              ) : (
                best.map((item, index) => (
                  <div
                    key={item.key}
                    className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${getRankBadgeStyle(index)}`}
                      >
                        {getRankIcon(index)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
                          {item.label}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          <span className="inline-flex items-center gap-0.5">
                            <Gamepad2 size={11} />
                            {item.count}戦
                          </span>
                          <span>平順 {item.avgRank.toFixed(2)}</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <div className="text-base font-extrabold text-emerald-600 dark:text-emerald-400">
                        +{item.totalPt.toLocaleString()}
                        <span className="text-[11px] font-semibold ml-0.5">pt</span>
                      </div>
                      <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                        [{item.ranks.join('-')}]
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* 試練の記録 */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700/70 bg-white/95 dark:bg-slate-950/70 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-400">
                <TrendingDown size={16} />
              </div>
              <div>
                <h4 className="text-xs font-extrabold text-rose-700 dark:text-rose-400">
                  試練の記録（最大喪失Pt）
                </h4>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  1{unitLabel}あたりのワースト3
                </p>
              </div>
            </div>
            <div className="divide-y divide-slate-200/70 dark:divide-slate-800/60">
              {worst.length === 0 ? (
                <div className="text-center py-10 text-slate-500 dark:text-slate-400 text-xs flex items-center justify-center gap-1.5">
                  <Frown size={14} className="text-slate-400" />
                  <span>マイナスポイントの記録がありません。</span>
                </div>
              ) : (
                worst.map((item, index) => (
                  <div
                    key={item.key}
                    className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${getRankBadgeStyle(index)}`}
                      >
                        {getRankIcon(index)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
                          {item.label}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          <span className="inline-flex items-center gap-0.5">
                            <Gamepad2 size={11} />
                            {item.count}戦
                          </span>
                          <span>平順 {item.avgRank.toFixed(2)}</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <div className="text-base font-extrabold text-rose-600 dark:text-rose-400">
                        {item.totalPt.toLocaleString()}
                        <span className="text-[11px] font-semibold ml-0.5">pt</span>
                      </div>
                      <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                        [{item.ranks.join('-')}]
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

export default RecordsRoom;