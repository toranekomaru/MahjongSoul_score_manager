import React, { useState, useMemo } from 'react';
import type { GameRecord, RankTier, Room, Rule } from '../types';
import { rankOrder } from '../lib/mahjongLogic';
import {
  type RankTierFilter,
  type PeriodPreset,
  downloadGamesCsv,
  filterRecordsByPeriodAndRank,
  getAvailableRankTiers,
  getPeriodPresetRange,
  isDateRangeInverted,
} from '../lib/recordFilterAndCsv';
import { computeStats } from '../lib/uiHelpers';
import {
  DiffBadge,
  RoomRuleComparisonSection,
  RankTierComparisonSection,
} from './StatsComparisonSections';
import { RankDistributionCard, RecentFormStrip } from './StatsDistributionCard';
import {
  TrendingUp,
  TrendingDown,
  Award,
  Target,
  Coins,
  Calendar,
  Download,
  RotateCcw,
  AlertTriangle,
} from 'lucide-react';

interface Props {
  records: GameRecord[];
}

type RuleTab = '全体' | Rule;
type RoomFilter = '全卓' | Room;

const RULE_TABS: RuleTab[] = ['全体', '東南', '東風'];

const COMPARE_GROUPS: { room: Room; rule: Rule; label: string; accent: string }[] = [
  { room: '王座の間', rule: '東南', label: '王座 東南', accent: 'text-purple-600 dark:text-purple-400' },
  { room: '王座の間', rule: '東風', label: '王座 東風', accent: 'text-rose-600 dark:text-rose-400' },
  { room: '玉の間', rule: '東南', label: '玉の間 東南', accent: 'text-teal-600 dark:text-teal-400' },
  { room: '玉の間', rule: '東風', label: '玉の間 東風', accent: 'text-amber-600 dark:text-amber-400' },
];

const PERIOD_PRESETS: { id: PeriodPreset; label: string }[] = [
  { id: 'thisMonth', label: '今月' },
  { id: 'lastMonth', label: '先月' },
  { id: 'last30Days', label: '直近30日' },
  { id: 'thisYear', label: '今年' },
];

const StatsByCondition = React.memo(function StatsByCondition({ records }: Props) {
  const [activeTab, setActiveTab] = useState<RuleTab>('全体');
  const [statsLimit, setStatsLimit] = useState<number | 'all'>('all');
  const [roomFilter, setRoomFilter] = useState<RoomFilter>('全卓');
  const [rankTierFilter, setRankTierFilter] = useState<RankTierFilter>('全段位');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');

  const roomFiltered = useMemo(
    () => (roomFilter === '全卓' ? records : records.filter((r) => r.room === roomFilter)),
    [records, roomFilter]
  );

  const availableTabs = useMemo(() => {
    let hasEast = false;
    let hasSouth = false;
    for (let i = 0; i < roomFiltered.length; i++) {
      if (roomFiltered[i].rule === '東風') hasEast = true;
      else if (roomFiltered[i].rule === '東南') hasSouth = true;
      if (hasEast && hasSouth) break;
    }
    return RULE_TABS.filter((key) => {
      if (key === '全体') return roomFiltered.length > 0;
      if (key === '東風') return hasEast;
      return hasSouth;
    });
  }, [roomFiltered]);

  const effectiveTab: RuleTab = availableTabs.includes(activeTab) ? activeTab : '全体';

  const filteredByRule = useMemo(() => {
    if (effectiveTab === '全体') return roomFiltered;
    return roomFiltered.filter((r) => r.rule === effectiveTab);
  }, [roomFiltered, effectiveTab]);

  const availableRankTiers = useMemo(() => getAvailableRankTiers(filteredByRule), [filteredByRule]);
  const effectiveRankTierFilter: RankTierFilter =
    rankTierFilter === '全段位' || availableRankTiers.includes(rankTierFilter as RankTier)
      ? rankTierFilter
      : '全段位';

  const rangeInverted = isDateRangeInverted(dateFrom, dateTo);

  const filteredByPeriodAndRank = useMemo(
    () =>
      filterRecordsByPeriodAndRank(filteredByRule, {
        dateFrom,
        dateTo,
        rankFilter: effectiveRankTierFilter,
      }),
    [filteredByRule, dateFrom, dateTo, effectiveRankTierFilter]
  );

  const filtered = useMemo(
    () =>
      statsLimit === 'all'
        ? filteredByPeriodAndRank
        : filteredByPeriodAndRank.slice(-statsLimit),
    [filteredByPeriodAndRank, statsLimit]
  );

  const hasSubFilter = Boolean(
    dateFrom || dateTo || effectiveRankTierFilter !== '全段位' || statsLimit !== 'all'
  );
  const hasAnyFilter = hasSubFilter || roomFilter !== '全卓' || effectiveTab !== '全体';

  const baseline = useMemo(() => {
    if (!hasSubFilter || filteredByRule.length === 0 || filtered.length === filteredByRule.length) {
      return null;
    }
    return computeStats(filteredByRule);
  }, [filteredByRule, filtered.length, hasSubFilter]);

  const rankTierComparisons = useMemo(() => {
    const periodOnly = filterRecordsByPeriodAndRank(filteredByRule, {
      dateFrom,
      dateTo,
      rankFilter: '全段位',
    });
    return rankOrder
      .map((rankTier) => {
        const subset = periodOnly.filter((r) => r.startRank === rankTier);
        if (subset.length === 0) return null;
        return { rankTier, stats: computeStats(subset) };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [filteredByRule, dateFrom, dateTo]);

  const applyPreset = (preset: PeriodPreset) => {
    const range = getPeriodPresetRange(preset);
    setDateFrom(range.from);
    setDateTo(range.to);
  };

  const resetPeriodAndRank = () => {
    setDateFrom('');
    setDateTo('');
    setRankTierFilter('全段位');
    setStatsLimit('all');
  };

  const s = useMemo(() => {
    if (filtered.length === 0) return null;
    return computeStats(filtered);
  }, [filtered]);

  const recent20 = useMemo(() => filtered.slice(-20), [filtered]);
  const recent20Stats = useMemo(() => {
    if (recent20.length === 0) return null;
    return computeStats(recent20);
  }, [recent20]);

  const comparisons = useMemo(() => {
    return COMPARE_GROUPS.map((g) => {
      const subset = records.filter((r) => r.room === g.room && r.rule === g.rule);
      if (subset.length === 0) return null;
      return { ...g, stats: computeStats(subset) };
    }).filter((item): item is NonNullable<typeof item> => item !== null);
  }, [records]);

  if (records.length === 0) {
    return (
      <div className="py-14 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/30">
        <p className="text-sm font-bold text-slate-600 dark:text-slate-300">データがありません</p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          対局を記録すると基本集計が表示されます。
        </p>
      </div>
    );
  }

  const avgRankPct = s ? Math.max(0, Math.min(100, ((3.0 - s.avgRank) / 1.0) * 100)) : 50;
  const avgRankDiffFromEven = s ? s.avgRank - 2.5 : 0;

  return (
    <div className="space-y-5">
      {/* ===== コントロールバー ===== */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-slate-200/80 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-300/60 dark:border-slate-700/60">
            {(['全卓', '玉の間', '王座の間'] as RoomFilter[]).map((rm) => (
              <button
                key={rm}
                type="button"
                onClick={() => setRoomFilter(rm)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  roomFilter === rm
                    ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {rm}
              </button>
            ))}
          </div>

          <div className="inline-flex bg-slate-200/80 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-300/60 dark:border-slate-700/60">
            {availableTabs.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  effectiveTab === key
                    ? 'bg-white dark:bg-slate-700 text-cyan-600 dark:text-cyan-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {key}
              </button>
            ))}
          </div>
        </div>

        <div className="inline-flex flex-wrap bg-slate-200/80 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-300/60 dark:border-slate-700/60">
          {(
            [
              { label: '全戦', value: 'all' },
              { label: '直近100戦', value: 100 },
              { label: '直近50戦', value: 50 },
              { label: '直近20戦', value: 20 },
              { label: '直近10戦', value: 10 },
            ] as const
          ).map((opt) => (
            <button
              key={String(opt.value)}
              type="button"
              onClick={() => setStatsLimit(opt.value)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                statsLimit === opt.value
                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* 2段目: 期間・段位・CSV */}
        <div className="w-full flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs">
              <Calendar size={13} className="text-indigo-500 dark:text-indigo-400 shrink-0" />
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                aria-label="開始日"
                className="glass-input h-8 px-2 py-1 text-xs font-semibold tabular-nums rounded-lg"
              />
              <span className="text-slate-400 font-bold">〜</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                aria-label="終了日"
                className="glass-input h-8 px-2 py-1 text-xs font-semibold tabular-nums rounded-lg"
              />
            </div>

            <div className="inline-flex flex-wrap items-center gap-1">
              {PERIOD_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p.id)}
                  className="px-2 py-1 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-300 transition-colors"
                >
                  {p.label}
                </button>
              ))}
            </div>

            <select
              value={effectiveRankTierFilter}
              onChange={(e) => setRankTierFilter(e.target.value as RankTierFilter)}
              aria-label="段位フィルター"
              className="glass-input h-8 px-2.5 py-1 text-xs font-bold rounded-lg"
            >
              <option value="全段位">全段位</option>
              {availableRankTiers.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            {hasSubFilter && (
              <button
                type="button"
                onClick={resetPeriodAndRank}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-rose-500 dark:hover:text-rose-400 transition-colors"
              >
                <RotateCcw size={12} /> 絞り込み解除
              </button>
            )}
            <button
              type="button"
              onClick={() => downloadGamesCsv(filtered, { filtered: hasAnyFilter })}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-300 disabled:opacity-40 transition-colors"
            >
              <Download size={13} /> CSV
            </button>
          </div>
        </div>
      </div>

      {rangeInverted && (
        <div className="p-2.5 rounded-xl bg-rose-50/90 dark:bg-rose-500/10 border border-rose-300/70 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
          <AlertTriangle size={14} className="shrink-0" />
          <span>
            開始日（{dateFrom}）が終了日（{dateTo}）より後になっています。日付範囲を確認してください。
          </span>
        </div>
      )}

      {!s ? (
        <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 space-y-2">
          <p>この条件のデータがありません</p>
          {(dateFrom || dateTo || effectiveRankTierFilter !== '全段位') && (
            <button
              type="button"
              onClick={resetPeriodAndRank}
              className="text-xs text-indigo-600 dark:text-indigo-400 font-bold underline underline-offset-2"
            >
              期間・段位フィルターを解除する
            </button>
          )}
        </div>
      ) : (
        <>
          {/* ===== ① ヒーローKPI（4大主役指標） ===== */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* 安定段位 */}
            <div className="rounded-2xl p-4 bg-gradient-to-br from-indigo-500/10 via-white/95 to-white dark:from-indigo-500/15 dark:via-slate-900/70 dark:to-slate-900/50 border border-indigo-200/80 dark:border-indigo-500/30 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                  <Award size={14} /> 安定段位
                </span>
                {baseline && s.stableRankLevel !== null && baseline.stableRankLevel !== null && (
                  <DiffBadge diff={s.stableRankLevel - baseline.stableRankLevel} unit="段" decimals={2} />
                )}
              </div>
              <div
                className="text-2xl xl:text-3xl font-black text-indigo-600 dark:text-indigo-300 tabular-nums leading-none"
                title={
                  s.stableRankLevel !== null
                    ? `素点補正込み期待Pt=0均衡値 (換算Lv.${s.stableRankLevel.toFixed(2)})`
                    : 'ラス0回のため未算出'
                }
              >
                {s.stableRank}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums flex items-center justify-between">
                <span>対象 {s.count}戦</span>
                <span>ラス {s.ranks[3]}回 ({s.lastRate.toFixed(1)}%)</span>
              </div>
            </div>

            {/* 平均順位 */}
            <div className="rounded-2xl p-4 bg-white/95 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/70 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <Target size={14} className="text-cyan-600 dark:text-cyan-400" /> 平均順位
                </span>
                {baseline ? (
                  <DiffBadge diff={s.avgRank - baseline.avgRank} lowerIsBetter decimals={2} />
                ) : (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums ${
                      avgRankDiffFromEven <= 0
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {avgRankDiffFromEven > 0
                      ? `+${avgRankDiffFromEven.toFixed(2)}`
                      : avgRankDiffFromEven.toFixed(2)}{' '}
                    vs 2.50
                  </span>
                )}
              </div>
              <div
                className={`text-3xl font-black tabular-nums leading-none ${
                  s.avgRank <= 2.45
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : s.avgRank >= 2.55
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-800 dark:text-slate-100'
                }`}
              >
                {s.avgRank.toFixed(2)}
              </div>
              <div className="space-y-1">
                <div className="relative h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-visible">
                  <div
                    className={`h-full rounded-full transition-all ${
                      s.avgRank <= 2.5 ? 'bg-emerald-500' : 'bg-rose-500'
                    }`}
                    style={{ width: `${avgRankPct}%` }}
                  />
                  <div
                    className="absolute -top-0.5 left-1/2 w-0.5 h-3 bg-slate-500 dark:bg-slate-300"
                    title="基準 2.50"
                  />
                </div>
                <div className="flex justify-between text-[9.5px] font-semibold text-slate-400 tabular-nums">
                  <span>3.00</span>
                  <span>2.50</span>
                  <span>2.00</span>
                </div>
              </div>
            </div>

            {/* 段位Pt 収支 */}
            <div className="rounded-2xl p-4 bg-white/95 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/70 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  {s.totalPt >= 0 ? (
                    <TrendingUp size={14} className="text-emerald-500" />
                  ) : (
                    <TrendingDown size={14} className="text-rose-500" />
                  )}
                  段位Pt 収支
                </span>
                {baseline && <DiffBadge diff={s.avgPt - baseline.avgPt} unit="pt/戦" decimals={1} />}
              </div>
              <div
                className={`text-3xl font-black tabular-nums leading-none ${
                  s.totalPt > 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : s.totalPt < 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-800 dark:text-slate-100'
                }`}
              >
                {s.totalPt > 0 ? `+${s.totalPt}` : s.totalPt}
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 ml-1">pt</span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums flex items-center justify-between">
                <span>1戦平均 {s.avgPt > 0 ? `+${s.avgPt.toFixed(1)}` : s.avgPt.toFixed(1)}pt</span>
                <span>トップ {s.topRate.toFixed(1)}%</span>
              </div>
            </div>

            {/* 平均素点 */}
            <div className="rounded-2xl p-4 bg-white/95 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/70 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <Coins size={14} className="text-amber-500" /> 平均素点
                </span>
                {baseline ? (
                  <DiffBadge diff={s.avgScore - baseline.avgScore} decimals={0} />
                ) : (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums ${
                      s.avgScore >= 25000
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {s.avgScore >= 25000 ? '+' : ''}
                    {(s.avgScore - 25000).toLocaleString()}
                  </span>
                )}
              </div>
              <div className="text-3xl font-black text-slate-800 dark:text-slate-100 tabular-nums leading-none">
                {s.avgScore.toLocaleString()}
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 ml-1">点</span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums flex items-center justify-between">
                <span>最高 {s.maxScore.toLocaleString()}</span>
                <span>最低 {s.minScore.toLocaleString()}</span>
              </div>
            </div>
          </div>

          {/* ===== ② 着順分布 ===== */}
          <RankDistributionCard stats={s} baseline={baseline} />

          {/* ===== ③ 直近20戦フォーム帯 ===== */}
          {recent20Stats && <RecentFormStrip recent={recent20} stats={recent20Stats} />}

          {/* ===== ④ 部屋・ルール別比較 ===== */}
          <RoomRuleComparisonSection
            comparisons={comparisons}
            activeRoom={roomFilter}
            activeRule={effectiveTab}
            onSelect={(rm, rl) => {
              if (roomFilter === rm && effectiveTab === rl) {
                setRoomFilter('全卓');
                setActiveTab('全体');
              } else {
                setRoomFilter(rm);
                setActiveTab(rl);
              }
            }}
          />

          {/* ===== ⑤ 段位別比較 ===== */}
          <RankTierComparisonSection
            comparisons={rankTierComparisons}
            activeRankTier={effectiveRankTierFilter}
            onToggleRankTier={(tier) =>
              setRankTierFilter(effectiveRankTierFilter === tier ? '全段位' : tier)
            }
          />
        </>
      )}
    </div>
  );
});

export default StatsByCondition;