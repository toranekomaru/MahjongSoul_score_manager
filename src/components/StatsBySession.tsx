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
import { Clock, Flame, AlertTriangle, Activity, Info, CalendarClock, Zap } from 'lucide-react';
import type { GameRecord, Room, Rule } from '../types';
import { buildDailySessionStats } from '../lib/timeSessionStats';
import { RANK_CHIP_CLASS } from '../lib/uiHelpers';
import { ComboTooltip, StatsBucketTable } from './TimeSessionTable';

export const SessionAnalysisView = React.memo(function SessionAnalysisView({
  allRecords,
  roomFilter,
  ruleFilter,
  limit,
  dayRolloverHour,
  sessionGapMinutes,
}: {
  allRecords: GameRecord[];
  roomFilter: '全卓' | Room;
  ruleFilter: 'すべて' | Rule;
  limit: number | 'all';
  dayRolloverHour: number;
  sessionGapMinutes: number;
}) {
  const stats = useMemo(
    () =>
      buildDailySessionStats(allRecords, {
        roomFilter,
        ruleFilter,
        limit,
        dayRolloverHour,
        sessionGapMinutes,
      }),
    [allRecords, roomFilter, ruleFilter, limit, dayRolloverHour, sessionGapMinutes]
  );

  const gameOrderChartData = useMemo(
    () =>
      stats.gameOrderBuckets.map((b) => ({
        name: b.subLabel ?? b.label,
        label: b.label,
        count: b.count,
        avgRank: b.avgRank !== null ? Number(b.avgRank.toFixed(2)) : null,
        topRate: b.topRate,
        lastRate: b.lastRate,
        totalPt: b.totalPt,
      })),
    [stats.gameOrderBuckets]
  );

  if (stats.matchedGameCount === 0) {
    return (
      <div className="py-12 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-sm text-slate-500 dark:text-slate-400">
        条件に一致する対局データがありません。
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* サマリーカード */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
        <div className="rounded-xl p-3 bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            稼働日数 / 1日平均
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-lg font-extrabold text-slate-800 dark:text-slate-100">
              {stats.totalDays}日
            </span>
            <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
              {stats.avgGamesPerDay.toFixed(1)}戦/日
            </span>
          </div>
        </div>

        <div className="rounded-xl p-3 bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">1日最大打数</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-lg font-extrabold text-amber-600 dark:text-amber-400">
              {stats.maxGamesInDay}戦
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              ({dayRolloverHour === 0 ? '0:00区切り' : `${dayRolloverHour}:00区切り`})
            </span>
          </div>
        </div>

        <div className="rounded-xl p-3 bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            セッション数 / 平均長
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-lg font-extrabold text-slate-800 dark:text-slate-100">
              {stats.totalSessions}回
            </span>
            <span className="text-xs font-bold text-cyan-600 dark:text-cyan-400">
              {stats.avgGamesPerSession.toFixed(1)}戦/回
            </span>
          </div>
        </div>

        <div className="rounded-xl p-3 bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            好調な打数帯{stats.gameOrderHighlights.minSampleUsed >= 5 ? '（5戦以上）' : ''}
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-base font-extrabold text-emerald-600 dark:text-emerald-400">
              {stats.gameOrderHighlights.best?.label ?? '-'}
            </span>
            {stats.gameOrderHighlights.best?.avgRank !== null &&
              stats.gameOrderHighlights.best?.avgRank !== undefined && (
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  {stats.gameOrderHighlights.best.avgRank.toFixed(2)}
                </span>
              )}
          </div>
        </div>
      </div>

      {/* ティルト警告インサイト */}
      {stats.tiltDiffAfter2Lasts !== null && stats.tiltDiffAfter2Lasts >= 0.15 ? (
        <div className="p-3 rounded-xl bg-rose-50/80 dark:bg-rose-500/10 border border-rose-300/70 dark:border-rose-500/30 flex items-center gap-2 text-xs text-rose-800 dark:text-rose-200 tabular-nums">
          <Zap size={15} className="shrink-0" />
          <span>
            同じセッション内で<strong>2連続ラス以上の直後</strong>の平均順位が全体平均より{' '}
            <strong>+{stats.tiltDiffAfter2Lasts.toFixed(2)}</strong> 悪化しています（
            {stats.afterRankBuckets[3].count}戦）。連敗時は一度席を離れるのが有効そうです。
          </span>
        </div>
      ) : stats.tiltDiffAfterLast !== null && stats.tiltDiffAfterLast >= 0.12 ? (
        <div className="p-3 rounded-xl bg-amber-50/80 dark:bg-amber-500/10 border border-amber-300/70 dark:border-amber-500/30 flex items-center gap-2 text-xs text-amber-800 dark:text-amber-200 tabular-nums">
          <AlertTriangle size={15} className="shrink-0" />
          <span>
            同じセッション内で<strong>ラス直後の次戦</strong>の平均順位が全体平均より{' '}
            <strong>+{stats.tiltDiffAfterLast.toFixed(2)}</strong> 悪化しています（
            {stats.afterRankBuckets[2].count}戦）。ラス後は小休止を入れると安定しやすい傾向です。
          </span>
        </div>
      ) : null}

      {(roomFilter !== '全卓' || ruleFilter !== 'すべて') && (
        <div className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
          <Info size={13} className="text-indigo-500 dark:text-indigo-400 shrink-0" />
          <span>
            「その日の何戦目か」「直前の着順」は全卓・全ルールの疲労文脈から判定し、集計対象のみ絞り込んで表示しています。
          </span>
        </div>
      )}

      {/* ① 1日の打数順別グラフ＆表 */}
      <div className="space-y-3">
        <div className="rounded-2xl p-4 bg-white/95 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-700/70 space-y-2">
          <h3 className="text-xs font-extrabold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
            <Flame size={14} className="text-amber-500" />
            1日の打数順別（疲労度）対局数と平均順位（上ほど好調）
          </h3>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={gameOrderChartData}
                margin={{ top: 10, right: 8, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
                <XAxis dataKey="name" tick={{ fontSize: 10.5, fill: '#94a3b8' }} />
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
                  dot={{ r: 3.5, fill: '#10b981' }}
                  connectNulls
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
        <StatsBucketTable firstHeader="その日の打数順" rows={stats.gameOrderBuckets} />
      </div>

      {/* ② 1日の総打数帯別 */}
      <div className="space-y-2">
        <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5 uppercase tracking-wider">
          <CalendarClock size={14} className="text-indigo-500 dark:text-indigo-400" />
          1日の総打数帯別（稼働ボリューム別）
        </h3>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-700/70 bg-white/95 dark:bg-slate-950/70 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right whitespace-nowrap tabular-nums">
              <thead className="bg-slate-100 dark:bg-slate-800/95 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="px-3 py-2.5 text-left">1日の打数</th>
                  <th className="px-3 py-2.5">日数</th>
                  <th className="px-3 py-2.5">対局</th>
                  <th className="px-3 py-2.5">平順</th>
                  <th className="px-3 py-2.5 text-emerald-600 dark:text-emerald-400">トップ率</th>
                  <th className="px-3 py-2.5 text-rose-600 dark:text-rose-400">ラス率</th>
                  <th className="px-3 py-2.5 text-cyan-600 dark:text-cyan-400">プラス日率</th>
                  <th className="px-3 py-2.5">合計Pt</th>
                  <th className="px-3 py-2.5">1日平均Pt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/60">
                {stats.dailyVolumeBuckets.map((row, idx) =>
                  row.days === 0 ? (
                    <tr
                      key={row.key}
                      className={idx % 2 !== 0 ? 'bg-slate-50/40 dark:bg-slate-900/25' : ''}
                    >
                      <td className="px-3 py-2.5 text-left font-bold text-slate-500 dark:text-slate-400">
                        {row.label}
                      </td>
                      <td colSpan={8} className="px-3 py-2.5 text-center text-slate-400">
                        データなし
                      </td>
                    </tr>
                  ) : (
                    <tr
                      key={row.key}
                      className={`hover:bg-slate-100/70 dark:hover:bg-slate-800/40 ${
                        idx % 2 !== 0 ? 'bg-slate-50/40 dark:bg-slate-900/25' : ''
                      }`}
                    >
                      <td className="px-3 py-2.5 text-left font-bold text-slate-800 dark:text-slate-100">
                        {row.label}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700 dark:text-slate-200 font-semibold">
                        {row.days}日
                      </td>
                      <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">{row.count}</td>
                      <td
                        className={`px-3 py-2.5 font-extrabold ${
                          (row.avgRank ?? 2.5) <= 2.4
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : (row.avgRank ?? 2.5) >= 2.6
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        {row.avgRank !== null ? row.avgRank.toFixed(2) : '-'}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-emerald-600 dark:text-emerald-400">
                        {row.topRate.toFixed(1)}%
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-rose-600 dark:text-rose-400">
                        {row.lastRate.toFixed(1)}%
                      </td>
                      <td className="px-3 py-2.5 font-bold text-cyan-600 dark:text-cyan-400">
                        {row.plusDayRate.toFixed(0)}%
                      </td>
                      <td
                        className={`px-3 py-2.5 font-bold ${
                          row.totalPt >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {row.totalPt > 0 ? `+${row.totalPt}` : row.totalPt}
                      </td>
                      <td
                        className={`px-3 py-2.5 font-bold ${
                          row.avgPtPerDay >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {row.avgPtPerDay > 0
                          ? `+${row.avgPtPerDay.toFixed(1)}`
                          : row.avgPtPerDay.toFixed(1)}
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ③ 連敗後・直前着順（ティルト分析） */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5 uppercase tracking-wider">
            <Zap size={14} className="text-amber-500" />
            同セッション内 直前着順の次戦成績（続行・ティルト傾向）
          </h3>
          <span className="text-[10.5px] text-slate-500 dark:text-slate-400">
            間隔 {sessionGapMinutes}分超で別セッション扱い
          </span>
        </div>
        <StatsBucketTable firstHeader="直前状況" rows={stats.afterRankBuckets} />
      </div>

      {/* ④ セッション長別 */}
      <div className="space-y-2">
        <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5 uppercase tracking-wider">
          <Activity size={14} className="text-indigo-500 dark:text-indigo-400" />
          連続セッション長別成績
        </h3>
        <StatsBucketTable firstHeader="セッション長" rows={stats.sessionLengthBuckets} />
      </div>

      {/* ⑤ 直近セッション一覧 */}
      {stats.recentSessions.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5 uppercase tracking-wider">
            <Clock size={14} className="text-indigo-500 dark:text-indigo-400" />
            直近のセッション一覧（最新{stats.recentSessions.length}件）
          </h3>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700/70 bg-white/95 dark:bg-slate-950/70 overflow-hidden divide-y divide-slate-200/70 dark:divide-slate-800/60">
            {stats.recentSessions.map((sess) => (
              <div
                key={sess.id}
                className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums hover:bg-slate-50/80 dark:hover:bg-slate-800/30"
              >
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-800 dark:text-slate-100">
                      {sess.startLabel}
                      {sess.count > 1 && ` 〜 ${sess.endLabel}`}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {sess.count}戦{sess.durationMinutes > 0 ? ` / ${sess.durationMinutes}分` : ''}
                    </span>
                    {sess.endedWithLast && (
                      <span className="px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                        ラス止め
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {sess.ranks.slice(0, 20).map((rk, i) => (
                      <span
                        key={i}
                        className={`w-5 h-5 rounded-md flex items-center justify-center text-[10.5px] font-extrabold ${
                          RANK_CHIP_CLASS[rk] ?? 'bg-slate-400 text-white'
                        }`}
                      >
                        {rk}
                      </span>
                    ))}
                    {sess.ranks.length > 20 && (
                      <span className="text-[10px] text-slate-500 self-center">
                        +{sess.ranks.length - 20}戦
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-right">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">平順</div>
                    <div className="font-extrabold text-slate-800 dark:text-slate-100">
                      {sess.avgRank.toFixed(2)}
                    </div>
                  </div>
                  <div className="text-right min-w-[54px]">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">獲得Pt</div>
                    <div
                      className={`font-extrabold ${
                        sess.totalPt >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {sess.totalPt > 0 ? `+${sess.totalPt}` : sess.totalPt}
                    </div>
                  </div>
                  <div className="text-right min-w-[58px]">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">平均素点</div>
                    <div className="font-bold text-slate-700 dark:text-slate-200">
                      {sess.avgScore.toLocaleString()}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
});