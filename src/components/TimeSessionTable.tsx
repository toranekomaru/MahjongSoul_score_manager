import React from 'react';
import type { BucketStats } from '../lib/timeSessionStats';
import { RANK_COLORS } from '../lib/uiHelpers';

export interface ComboTooltipPayloadItem {
  dataKey?: string;
  value?: number;
  payload?: {
    label?: string;
    count?: number;
    avgRank?: number | null;
    topRate?: number;
    lastRate?: number;
    totalPt?: number;
  };
}

export function ComboTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ComboTooltipPayloadItem[];
}) {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) return null;
  const p = payload[0].payload;
  if (!p.count) return null;
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 shadow-lg px-3 py-2 text-xs tabular-nums space-y-1">
      <div className="font-extrabold text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-800 pb-1">
        {p.label}
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-slate-500 dark:text-slate-400">対局数</span>
        <span className="font-bold text-slate-800 dark:text-slate-100">{p.count}戦</span>
      </div>
      {p.avgRank !== null && p.avgRank !== undefined && (
        <div className="flex justify-between gap-4">
          <span className="text-slate-500 dark:text-slate-400">平均順位</span>
          <span
            className={`font-extrabold ${
              p.avgRank <= 2.45
                ? 'text-emerald-600 dark:text-emerald-400'
                : p.avgRank >= 2.55
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-slate-800 dark:text-slate-100'
            }`}
          >
            {p.avgRank.toFixed(2)}
          </span>
        </div>
      )}
      {p.topRate !== undefined && (
        <div className="flex justify-between gap-4">
          <span className="text-slate-500 dark:text-slate-400">トップ / ラス</span>
          <span className="font-bold text-slate-700 dark:text-slate-200">
            {p.topRate.toFixed(1)}% / {(p.lastRate ?? 0).toFixed(1)}%
          </span>
        </div>
      )}
      {p.totalPt !== undefined && (
        <div className="flex justify-between gap-4">
          <span className="text-slate-500 dark:text-slate-400">獲得Pt</span>
          <span
            className={`font-bold ${
              p.totalPt >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {p.totalPt > 0 ? `+${p.totalPt}` : p.totalPt}
          </span>
        </div>
      )}
    </div>
  );
}

export const StatsBucketTable = React.memo(function StatsBucketTable({
  firstHeader,
  rows,
}: {
  firstHeader: string;
  rows: BucketStats[];
}) {
  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-700/70 bg-white/95 dark:bg-slate-950/70 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-xs text-center whitespace-nowrap tabular-nums">
          <thead className="bg-slate-100 dark:bg-slate-800/95 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700">
            <tr>
              <th className="px-3 py-2.5 text-left">{firstHeader}</th>
              <th className="px-3 py-2.5 text-right">対局</th>
              <th className="px-3 py-2.5 text-right text-slate-400 dark:text-slate-500">東/南</th>
              <th className="px-3 py-2.5 text-right">平順</th>
              <th className="px-3 py-2.5 text-center">順位分布</th>
              <th className="px-3 py-2.5 text-right text-emerald-600 dark:text-emerald-400">トップ率</th>
              <th className="px-3 py-2.5 text-right text-cyan-600 dark:text-cyan-400">連対率</th>
              <th className="px-3 py-2.5 text-right text-rose-600 dark:text-rose-400">ラス率</th>
              <th className="px-3 py-2.5 text-right text-indigo-600 dark:text-indigo-400">安定段位</th>
              <th className="px-3 py-2.5 text-right">平均素点</th>
              <th className="px-3 py-2.5 text-right">獲得Pt</th>
              <th className="px-3 py-2.5 text-right">平均Pt</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/60">
            {rows.map((d, idx) =>
              d.count === 0 ? (
                <tr key={d.key} className={idx % 2 !== 0 ? 'bg-slate-50/40 dark:bg-slate-900/25' : ''}>
                  <td className="px-3 py-2.5 text-left font-bold text-slate-500 dark:text-slate-400">
                    {d.label}
                  </td>
                  <td colSpan={11} className="px-3 py-2.5 text-center text-slate-400">
                    データなし
                  </td>
                </tr>
              ) : (
                <tr
                  key={d.key}
                  className={`hover:bg-slate-100/70 dark:hover:bg-slate-800/40 ${
                    idx % 2 !== 0 ? 'bg-slate-50/40 dark:bg-slate-900/25' : ''
                  }`}
                >
                  <td className="px-3 py-2.5 text-left font-bold text-slate-800 dark:text-slate-100">
                    {d.label}
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold text-slate-700 dark:text-slate-200">
                    {d.count}
                  </td>
                  <td className="px-3 py-2.5 text-right text-slate-500 dark:text-slate-400">
                    {d.eastCount}/{d.southCount}
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right font-extrabold ${
                      (d.avgRank ?? 2.5) <= 2.4
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : (d.avgRank ?? 2.5) >= 2.6
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    {d.avgRank !== null ? d.avgRank.toFixed(2) : '-'}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex flex-col items-center gap-1 min-w-[84px]">
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        {d.ranks.join('-')}
                      </span>
                      <div className="w-20 h-1.5 rounded-full overflow-hidden flex bg-slate-200 dark:bg-slate-800">
                        {d.ranks.map((cnt, rIdx) =>
                          cnt > 0 ? (
                            <div
                              key={rIdx}
                              style={{
                                width: `${(cnt / d.count) * 100}%`,
                                backgroundColor: RANK_COLORS[rIdx],
                              }}
                            />
                          ) : null
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold text-emerald-600 dark:text-emerald-400">
                    {d.topRate.toFixed(1)}%
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold text-cyan-600 dark:text-cyan-400">
                    {d.rentaiRate.toFixed(1)}%
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold text-rose-600 dark:text-rose-400">
                    {d.lastRate.toFixed(1)}%
                  </td>
                  <td className="px-3 py-2.5 text-right font-bold text-indigo-600 dark:text-indigo-400">
                    {d.stableRank}
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold text-slate-700 dark:text-slate-200">
                    {d.avgScore !== null ? d.avgScore.toLocaleString() : '-'}
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right font-bold ${
                      d.totalPt >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {d.totalPt > 0 ? `+${d.totalPt}` : d.totalPt}
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right font-bold ${
                      d.avgPt >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {d.avgPt > 0 ? `+${d.avgPt.toFixed(1)}` : d.avgPt.toFixed(1)}
                  </td>
                </tr>
              )
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
});