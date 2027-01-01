import React from 'react';
import type { RankTier, Room, Rule } from '../types';
import { RANK_COLORS, type ComputedStats } from '../lib/uiHelpers';
import { Award, Layers } from 'lucide-react';

export function DiffBadge({
  diff,
  unit = '',
  lowerIsBetter = false,
  decimals = 2,
}: {
  diff: number | null;
  unit?: string;
  lowerIsBetter?: boolean;
  decimals?: number;
}) {
  if (diff === null || !isFinite(diff) || Math.abs(diff) < Math.pow(10, -decimals) / 2) {
    return null;
  }
  const isGood = lowerIsBetter ? diff < 0 : diff > 0;
  const arrow = diff > 0 ? '▲' : '▼';
  const sign = diff > 0 ? '+' : '';
  return (
    <span
      className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums ${
        isGood
          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
          : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
      }`}
      title="全戦平均との差"
    >
      {arrow}
      {sign}
      {diff.toFixed(decimals)}
      {unit}
    </span>
  );
}

export interface RoomRuleComparison {
  room: Room;
  rule: Rule;
  label: string;
  accent: string;
  stats: ComputedStats;
}

export interface RankTierComparison {
  rankTier: RankTier;
  stats: ComputedStats;
}

export const RoomRuleComparisonSection = React.memo(function RoomRuleComparisonSection({
  comparisons,
  activeRoom,
  activeRule,
  onSelect,
}: {
  comparisons: RoomRuleComparison[];
  activeRoom: '全卓' | Room;
  activeRule: '全体' | Rule;
  onSelect: (room: Room, rule: Rule) => void;
}) {
  if (comparisons.length === 0) return null;

  return (
    <div className="space-y-2.5">
      <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5 uppercase tracking-wider">
        <Layers size={14} className="text-indigo-500 dark:text-indigo-400" />
        部屋・ルール別比較（クリックで絞り込み）
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {comparisons.map(({ room, rule, label, accent, stats: cs }) => {
          const isSelected = activeRoom === room && activeRule === rule;
          return (
            <button
              key={label}
              type="button"
              onClick={() => onSelect(room, rule)}
              className={`text-left rounded-2xl p-3.5 border transition-all space-y-2.5 ${
                isSelected
                  ? 'bg-indigo-50/90 dark:bg-indigo-500/15 border-indigo-400 dark:border-indigo-500/60 shadow-sm'
                  : 'bg-white/95 dark:bg-slate-900/60 border-slate-200 dark:border-slate-700/70 hover:border-indigo-300 dark:hover:border-indigo-500/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`text-xs font-extrabold ${accent}`}>{label}</span>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                  {cs.count}戦
                </span>
              </div>
              <div className="flex items-baseline justify-between tabular-nums">
                <div>
                  <span className="text-[10px] font-semibold text-slate-400 mr-1">平順</span>
                  <span className="text-lg font-black text-slate-800 dark:text-slate-100">
                    {cs.avgRank.toFixed(2)}
                  </span>
                </div>
                <span
                  className={`text-xs font-extrabold ${
                    cs.totalPt > 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : cs.totalPt < 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {cs.totalPt > 0 ? `+${cs.totalPt}` : cs.totalPt}pt
                </span>
              </div>
              <div className="flex h-2 rounded-full overflow-hidden bg-slate-200 dark:bg-slate-800">
                {cs.ranks.map((cnt, idx) =>
                  cnt > 0 ? (
                    <div
                      key={idx}
                      style={{ width: `${(cnt / cs.count) * 100}%`, backgroundColor: RANK_COLORS[idx] }}
                    />
                  ) : null
                )}
              </div>
              <div className="flex justify-between text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                <span>安定 <strong className="text-indigo-600 dark:text-indigo-400">{cs.stableRank}</strong></span>
                <span>トップ {cs.topRate.toFixed(1)}% / ラス {cs.lastRate.toFixed(1)}%</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
});

export const RankTierComparisonSection = React.memo(function RankTierComparisonSection({
  comparisons,
  activeRankTier,
  onToggleRankTier,
}: {
  comparisons: RankTierComparison[];
  activeRankTier: '全段位' | RankTier;
  onToggleRankTier: (tier: RankTier) => void;
}) {
  if (comparisons.length <= 1) return null;

  return (
    <div className="space-y-2.5">
      <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5 uppercase tracking-wider">
        <Award size={14} className="text-indigo-500 dark:text-indigo-400" />
        段位別比較（クリックで段位フィルター切替）
      </h3>
      <div className="rounded-2xl border border-slate-200 dark:border-slate-700/70 bg-white/95 dark:bg-slate-950/70 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-right whitespace-nowrap tabular-nums">
            <thead className="bg-slate-100 dark:bg-slate-800/95 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="px-3 py-2.5 text-left">段位</th>
                <th className="px-3 py-2.5">対局</th>
                <th className="px-3 py-2.5">平順</th>
                <th className="px-3 py-2.5 text-center">順位内訳</th>
                <th className="px-3 py-2.5 text-emerald-600 dark:text-emerald-400">トップ率</th>
                <th className="px-3 py-2.5 text-cyan-600 dark:text-cyan-400">連対率</th>
                <th className="px-3 py-2.5 text-rose-600 dark:text-rose-400">ラス率</th>
                <th className="px-3 py-2.5 text-indigo-600 dark:text-indigo-400">安定段位</th>
                <th className="px-3 py-2.5">平均素点</th>
                <th className="px-3 py-2.5">獲得Pt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/60">
              {comparisons.map(({ rankTier, stats: ds }) => {
                const isActive = activeRankTier === rankTier;
                return (
                  <tr
                    key={rankTier}
                    onClick={() => onToggleRankTier(rankTier)}
                    className={`cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-indigo-50/90 dark:bg-indigo-500/15'
                        : 'hover:bg-slate-100/70 dark:hover:bg-slate-800/40'
                    }`}
                    title={isActive ? 'クリックで全段位に戻す' : `クリックで${rankTier}のみに絞り込み`}
                  >
                    <td className="px-3 py-2.5 text-left font-extrabold text-slate-800 dark:text-slate-100">
                      <span className="inline-flex items-center gap-1.5">
                        {rankTier}
                        {isActive && (
                          <span className="px-1.5 py-0.5 rounded bg-indigo-600 text-white text-[9.5px]">
                            選択中
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-slate-700 dark:text-slate-200">{ds.count}</td>
                    <td className="px-3 py-2.5 font-extrabold text-slate-800 dark:text-slate-100">
                      {ds.avgRank.toFixed(2)}
                    </td>
                    <td className="px-3 py-2.5 text-center text-slate-600 dark:text-slate-300">
                      {ds.ranks.join('-')}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-emerald-600 dark:text-emerald-400">
                      {ds.topRate.toFixed(1)}%
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-cyan-600 dark:text-cyan-400">
                      {ds.renTaiRate.toFixed(1)}%
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-rose-600 dark:text-rose-400">
                      {ds.lastRate.toFixed(1)}%
                    </td>
                    <td className="px-3 py-2.5 font-bold text-indigo-600 dark:text-indigo-400">
                      {ds.stableRank}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-slate-700 dark:text-slate-200">
                      {ds.avgScore.toLocaleString()}
                    </td>
                    <td
                      className={`px-3 py-2.5 font-bold ${
                        ds.totalPt > 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : ds.totalPt < 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {ds.totalPt > 0 ? `+${ds.totalPt}` : ds.totalPt}pt
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
});