import React from 'react';
import type { GameRecord } from '../types';
import {
  RANK_COLORS,
  RANK_LABELS,
  RANK_CHIP_CLASS,
  type ComputedStats,
} from '../lib/uiHelpers';
import { DiffBadge } from './StatsComparisonSections';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { Flame } from 'lucide-react';

export const RankDistributionCard = React.memo(function RankDistributionCard({
  stats: s,
  baseline,
}: {
  stats: ComputedStats;
  baseline: ComputedStats | null;
}) {
  const pieData = RANK_LABELS.map((name, i) => ({ name, value: s.ranks[i] }));
  const rankBarMax = Math.max(40, Math.ceil(Math.max(...s.rankRates, 25) / 10) * 10);

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-700/70 bg-white/95 dark:bg-slate-950/70 p-4 md:p-5">
      <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-5 items-center">
        <div className="flex items-center justify-center">
          <div className="relative w-44 h-44">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={56}
                  outerRadius={78}
                  paddingAngle={2}
                  stroke="none"
                  startAngle={90}
                  endAngle={-270}
                >
                  {pieData.map((_, idx) => (
                    <Cell key={idx} fill={RANK_COLORS[idx]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v) => {
                    const num = Number(v ?? 0);
                    return [`${num}回 (${((num / s.count) * 100).toFixed(1)}%)`, '回数'];
                  }}
                  contentStyle={{
                    background: 'rgba(15, 23, 42, 0.94)',
                    border: '1px solid rgba(148, 163, 184, 0.25)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#f8fafc',
                  }}
                  itemStyle={{ fontWeight: 'bold', color: '#f8fafc' }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-2xl font-black tabular-nums text-slate-800 dark:text-slate-100 leading-none">
                {s.avgRank.toFixed(2)}
              </span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold mt-1 tabular-nums">
                {s.count}戦
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
              <span>着順率（破線 = 25%基準）</span>
              <span className="tabular-nums">[{s.ranks.join(' - ')}]</span>
            </div>
            {RANK_LABELS.map((label, idx) => {
              const rate = s.rankRates[idx];
              const widthPct = Math.min(100, (rate / rankBarMax) * 100);
              const refPct = (25 / rankBarMax) * 100;
              const diff = baseline ? rate - baseline.rankRates[idx] : null;
              return (
                <div key={label} className="grid grid-cols-[44px_1fr_auto] items-center gap-3">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: RANK_COLORS[idx] }}
                    />
                    {label}
                  </span>
                  <div className="relative h-3.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-visible">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${widthPct}%`, backgroundColor: RANK_COLORS[idx] }}
                    />
                    <div
                      className="absolute -top-0.5 w-px border-l border-dashed border-slate-500/80 dark:border-slate-300/70"
                      style={{ left: `${refPct}%`, height: 'calc(100% + 4px)' }}
                      title="基準 25%"
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2 min-w-[108px] tabular-nums">
                    <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                      {rate.toFixed(1)}%
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {s.ranks[idx]}回
                    </span>
                    {diff !== null && <DiffBadge diff={diff} lowerIsBetter={idx === 3} decimals={1} />}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-200/80 dark:border-slate-800">
            <div className="rounded-xl p-3 bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-600 dark:text-slate-300">連対率（基準50%）</span>
                <div className="flex items-center gap-1.5 tabular-nums">
                  <span className="font-extrabold text-cyan-600 dark:text-cyan-400">
                    {s.renTaiRate.toFixed(1)}%
                  </span>
                  {baseline && <DiffBadge diff={s.renTaiRate - baseline.renTaiRate} decimals={1} />}
                </div>
              </div>
              <div className="relative h-2 rounded-full bg-slate-200 dark:bg-slate-700">
                <div
                  className="h-full rounded-full bg-cyan-500 transition-all"
                  style={{ width: `${Math.min(100, s.renTaiRate)}%` }}
                />
                <div className="absolute -top-0.5 left-1/2 w-0.5 h-3 bg-slate-500 dark:bg-slate-300" />
              </div>
            </div>

            <div className="rounded-xl p-3 bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-600 dark:text-slate-300">ラス回避率（基準75%）</span>
                <div className="flex items-center gap-1.5 tabular-nums">
                  <span className="font-extrabold text-emerald-600 dark:text-emerald-400">
                    {s.avoidLastRate.toFixed(1)}%
                  </span>
                  {baseline && (
                    <DiffBadge diff={s.avoidLastRate - baseline.avoidLastRate} decimals={1} />
                  )}
                </div>
              </div>
              <div className="relative h-2 rounded-full bg-slate-200 dark:bg-slate-700">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: `${Math.min(100, s.avoidLastRate)}%` }}
                />
                <div className="absolute -top-0.5 left-3/4 w-0.5 h-3 bg-slate-500 dark:bg-slate-300" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

export const RecentFormStrip = React.memo(function RecentFormStrip({
  recent,
  stats,
}: {
  recent: GameRecord[];
  stats: ComputedStats;
}) {
  if (recent.length === 0) return null;

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-700/70 bg-white/95 dark:bg-slate-950/70 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
          <Flame size={14} className="text-amber-500" />
          直近{recent.length}戦フォーム
          <span className="text-[10px] font-medium text-slate-400">（左: 古 → 右: 最新）</span>
        </h3>
        <div className="flex flex-wrap items-center gap-3 text-[11px] tabular-nums">
          <span className="text-slate-500 dark:text-slate-400">
            平順{' '}
            <strong className="text-slate-800 dark:text-slate-100">{stats.avgRank.toFixed(2)}</strong>
          </span>
          <span className="text-slate-500 dark:text-slate-400">[{stats.ranks.join('-')}]</span>
          <span
            className={`font-bold ${
              stats.totalPt >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {stats.totalPt > 0 ? `+${stats.totalPt}` : stats.totalPt}pt
          </span>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {recent.map((r, i) => {
          const isLatest = i === recent.length - 1;
          return (
            <div
              key={r.id}
              title={`#${r.gameIndex ?? ''} ${r.date}${r.time ? ' ' + r.time : ''} / ${r.room} ${r.rule} / ${r.rank}位 (${r.finalScore.toLocaleString()}点) / ${r.pointChanged > 0 ? '+' : ''}${r.pointChanged}pt`}
              className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold tabular-nums transition-transform hover:scale-110 ${
                RANK_CHIP_CLASS[r.rank] ?? 'bg-slate-400 text-white'
              } ${isLatest ? 'ring-2 ring-offset-2 ring-indigo-500 dark:ring-offset-slate-950' : ''}`}
            >
              {r.rank}
            </div>
          );
        })}
      </div>
    </div>
  );
});