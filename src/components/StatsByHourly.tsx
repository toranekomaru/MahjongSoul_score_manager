import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { Clock, AlertTriangle, Activity, Layers, Info } from 'lucide-react';
import type { GameRecord } from '../types';
import { DAY_LABELS, DAY_ORDER, TIME_BLOCKS, buildHourlyStats } from '../lib/timeSessionStats';
import { ComboTooltip, StatsBucketTable } from './TimeSessionTable';

function getHeatmapCellStyle(avgRank: number | null, count: number): string {
  if (count === 0 || avgRank === null) {
    return 'bg-slate-100/50 dark:bg-slate-900/40 text-slate-400 dark:text-slate-600';
  }
  const lowSample = count < 3;
  if (avgRank <= 2.25) {
    return lowSample
      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
      : 'bg-emerald-500/30 text-emerald-900 dark:text-emerald-100 border border-emerald-500/40';
  }
  if (avgRank <= 2.42) {
    return 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200';
  }
  if (avgRank >= 2.75) {
    return lowSample
      ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
      : 'bg-rose-500/30 text-rose-900 dark:text-rose-100 border border-rose-500/40';
  }
  if (avgRank >= 2.58) {
    return 'bg-rose-500/15 text-rose-800 dark:text-rose-200';
  }
  return 'bg-slate-200/70 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200';
}

export const HourlyAnalysisView = React.memo(function HourlyAnalysisView({
  records,
}: {
  records: GameRecord[];
}) {
  const hourly = useMemo(() => buildHourlyStats(records), [records]);

  const chartData = useMemo(
    () =>
      hourly.hours.map((h) => ({
        name: h.subLabel ?? h.label,
        label: h.label,
        count: h.count,
        avgRank: h.avgRank !== null ? Number(h.avgRank.toFixed(2)) : null,
        topRate: h.topRate,
        lastRate: h.lastRate,
        totalPt: h.totalPt,
      })),
    [hourly.hours]
  );

  if (hourly.totalWithTime === 0) {
    return (
      <div className="py-12 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-sm text-slate-500 dark:text-slate-400">
        時刻データを含む対局がありません。
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* ハイライト3枚 */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
        <div className="rounded-xl p-3 bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            最も得意な時間帯{hourly.highlights.minSampleUsed >= 5 ? '（5戦以上）' : ''}
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-base font-extrabold text-emerald-600 dark:text-emerald-400">
              {hourly.highlights.best?.subLabel ?? '-'}
            </span>
            {hourly.highlights.best?.avgRank !== null &&
              hourly.highlights.best?.avgRank !== undefined && (
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  平順 {hourly.highlights.best.avgRank.toFixed(2)} ({hourly.highlights.best.count}戦)
                </span>
              )}
          </div>
        </div>

        <div className="rounded-xl p-3 bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            最も苦手な時間帯{hourly.highlights.minSampleUsed >= 5 ? '（5戦以上）' : ''}
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-base font-extrabold text-rose-600 dark:text-rose-400">
              {hourly.highlights.worst?.subLabel ?? '-'}
            </span>
            {hourly.highlights.worst?.avgRank !== null &&
              hourly.highlights.worst?.avgRank !== undefined && (
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  平順 {hourly.highlights.worst.avgRank.toFixed(2)} ({hourly.highlights.worst.count}戦)
                </span>
              )}
          </div>
        </div>

        <div className="rounded-xl p-3 bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            最も対局が多い時間帯
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-base font-extrabold text-indigo-600 dark:text-indigo-400">
              {hourly.highlights.busiest?.subLabel ?? '-'}
            </span>
            {hourly.highlights.busiest && (
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                {hourly.highlights.busiest.count}戦（
                {((hourly.highlights.busiest.count / hourly.totalWithTime) * 100).toFixed(0)}%）
              </span>
            )}
          </div>
        </div>
      </div>

      {hourly.lateNightDiff !== null && hourly.lateNightDiff >= 0.12 && (
        <div className="p-3 rounded-xl bg-amber-50/80 dark:bg-amber-500/10 border border-amber-300/70 dark:border-amber-500/30 flex items-center gap-2 text-xs text-amber-800 dark:text-amber-200 tabular-nums">
          <AlertTriangle size={15} className="shrink-0" />
          <span>
            <strong>深夜 (0〜3時台)</strong> の平均順位が全体平均より{' '}
            <strong>+{hourly.lateNightDiff.toFixed(2)}</strong> 悪化しています（
            {hourly.blocks[0].count}戦）。深夜帯の集中力低下に注意すると安定しやすい傾向です。
          </span>
        </div>
      )}

      {hourly.skippedNoTime > 0 && (
        <div className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
          <Info size={13} className="text-indigo-500 dark:text-indigo-400 shrink-0" />
          <span>
            時刻が未記録の対局 <strong>{hourly.skippedNoTime}件</strong>{' '}
            は時間帯分析の対象外としています。
          </span>
        </div>
      )}

      {/* 24時間別チャート */}
      <div className="rounded-2xl p-4 bg-white/95 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-700/70 space-y-2">
        <h3 className="text-xs font-extrabold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
          <Clock size={14} className="text-indigo-500 dark:text-indigo-400" />
          時間帯別（0〜23時）対局数と平均順位（上ほど好調）
        </h3>
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 10, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#94a3b8' }} interval={1} />
              <YAxis
                yAxisId="count"
                orientation="right"
                tick={{ fontSize: 10, fill: '#94a3b8' }}
                allowDecimals={false}
              />
              <YAxis
                yAxisId="rank"
                reversed
                domain={[1.5, 3.5]}
                tick={{ fontSize: 10, fill: '#94a3b8' }}
                tickFormatter={(v: number) => v.toFixed(1)}
              />
              <ReferenceLine
                yAxisId="rank"
                y={2.5}
                stroke="#64748b"
                strokeDasharray="4 4"
                strokeOpacity={0.55}
              />
              <Tooltip content={<ComboTooltip />} />
              <Bar
                yAxisId="count"
                dataKey="count"
                fill="#6366f1"
                fillOpacity={0.45}
                radius={[4, 4, 0, 0]}
                isAnimationActive={false}
              />
              <Line
                yAxisId="rank"
                type="monotone"
                dataKey="avgRank"
                stroke="#10b981"
                strokeWidth={2.2}
                dot={{ r: 3, fill: '#10b981' }}
                connectNulls
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 6時間帯ブロック表 */}
      <div className="space-y-2">
        <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5 uppercase tracking-wider">
          <Layers size={14} className="text-indigo-500 dark:text-indigo-400" />
          時間帯ブロック別成績
        </h3>
        <StatsBucketTable firstHeader="時間帯" rows={hourly.blocks} />
      </div>

      {/* 曜日 × 時間帯 ヒートマップ */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5 uppercase tracking-wider">
            <Activity size={14} className="text-indigo-500 dark:text-indigo-400" />
            曜日 × 時間帯 ヒートマップ（平均順位 / 対局数）
          </h3>
          <span className="text-[10.5px] text-slate-500 dark:text-slate-400">
            ※ 実際の時計時刻・曜日で分類 / 緑: 好調・赤: 不調
          </span>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-700/70 bg-white/95 dark:bg-slate-950/70 p-3 overflow-x-auto">
          <table className="w-full text-[11px] border-separate border-spacing-1 min-w-[520px] tabular-nums">
            <thead>
              <tr className="text-slate-500 dark:text-slate-400 font-bold">
                <th className="text-left px-2 py-1 w-12">曜日</th>
                {TIME_BLOCKS.map((blk) => (
                  <th key={blk.key} className="px-1 py-1 text-center">
                    {blk.shortLabel}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {DAY_ORDER.map((dow, rowIdx) => (
                <tr key={dow}>
                  <td className="px-2 py-1 font-bold text-slate-700 dark:text-slate-200">
                    {DAY_LABELS[dow]}曜
                  </td>
                  {hourly.heatmap[rowIdx].map((cell) => (
                    <td
                      key={cell.key}
                      title={`${cell.label}: ${cell.count}戦 / 平順 ${
                        cell.avgRank !== null ? cell.avgRank.toFixed(2) : '-'
                      }`}
                      className={`rounded-lg px-2 py-2 text-center ${getHeatmapCellStyle(
                        cell.avgRank,
                        cell.count
                      )}`}
                    >
                      {cell.count > 0 && cell.avgRank !== null ? (
                        <>
                          <div className="font-extrabold leading-tight">
                            {cell.avgRank.toFixed(2)}
                          </div>
                          <div className="text-[9.5px] opacity-80">{cell.count}戦</div>
                        </>
                      ) : (
                        <span className="text-[10px]">-</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
});