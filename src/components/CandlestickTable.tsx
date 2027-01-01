import React, { useMemo } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';
import { RANK_COLORS } from '../lib/uiHelpers';
import {
  formatCandleDelta,
  formatCandleVal,
  type CandleData,
  type CandlestickMetric,
} from '../lib/candlestick';

interface Props {
  candles: CandleData[];
  effectiveMetric: CandlestickMetric;
  isRelative: boolean;
  showTable: boolean;
  standalone?: boolean;
  onToggleShowTable: () => void;
  tableMode: 'ohlc' | 'stats';
  onChangeTableMode: (mode: 'ohlc' | 'stats') => void;
  tablePage: number;
  onChangeTablePage: (page: number) => void;
}

const TABLE_PAGE_SIZE = 50;

const CandlestickTable = React.memo(function CandlestickTable({
  candles,
  effectiveMetric,
  isRelative,
  showTable,
  standalone = false,
  onToggleShowTable,
  tableMode,
  onChangeTableMode,
  tablePage,
  onChangeTablePage,
}: Props) {
  const allTableRows = useMemo(() => [...candles].reverse(), [candles]);
  const totalTablePages = Math.max(1, Math.ceil(allTableRows.length / TABLE_PAGE_SIZE));
  const safeTablePage = Math.min(tablePage, totalTablePages);
  const tableRows = useMemo(
    () =>
      allTableRows.slice((safeTablePage - 1) * TABLE_PAGE_SIZE, safeTablePage * TABLE_PAGE_SIZE),
    [allTableRows, safeTablePage]
  );

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-700/70 bg-white/95 dark:bg-slate-950/70 overflow-hidden">
      <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex flex-wrap items-center justify-between gap-2">
        {standalone ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-700 dark:text-slate-200">
            <span>期間・対戦数別 集計表（全{candles.length}区間）</span>
          </span>
        ) : (
          <button
            type="button"
            onClick={onToggleShowTable}
            className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
          >
            {showTable ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            <span>足ごとの詳細データ（全{candles.length}本）</span>
          </button>
        )}

        {(standalone || showTable) && (
          <div className="inline-flex bg-slate-200/80 dark:bg-slate-800/80 p-0.5 rounded-lg border border-slate-300/60 dark:border-slate-700/60">
            <button
              type="button"
              onClick={() => onChangeTableMode('stats')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all ${
                tableMode === 'stats'
                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              成績集計
            </button>
            <button
              type="button"
              onClick={() => onChangeTableMode('ohlc')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all ${
                tableMode === 'ohlc'
                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              四本値 (OHLC)
            </button>
          </div>
        )}
      </div>

      {(standalone || showTable) && (
        <>
          <div className="overflow-x-auto">
            {tableMode === 'ohlc' ? (
              <table className="w-full text-xs text-right whitespace-nowrap tabular-nums">
                <thead className="bg-slate-100 dark:bg-slate-800/95 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className="px-3 py-2.5 text-left">期間 / 区間</th>
                    <th className="px-3 py-2.5">戦数</th>
                    <th className="px-3 py-2.5">始値 (O)</th>
                    <th className="px-3 py-2.5 text-emerald-600 dark:text-emerald-400">高値 (H)</th>
                    <th className="px-3 py-2.5 text-rose-600 dark:text-rose-400">安値 (L)</th>
                    <th className="px-3 py-2.5">終値 (C)</th>
                    <th className="px-3 py-2.5">変動</th>
                    <th className="px-3 py-2.5 text-center">段位変化</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/60">
                  {tableRows.map((c) => (
                    <tr
                      key={c.key}
                      className="hover:bg-indigo-50/40 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-3 py-2.5 text-left font-bold text-slate-700 dark:text-slate-200">
                        {c.fullLabel}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-slate-700 dark:text-slate-200">
                        {c.count}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">
                        {formatCandleVal(c.open, effectiveMetric, isRelative)}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-emerald-600 dark:text-emerald-400">
                        {formatCandleVal(c.high, effectiveMetric, isRelative)}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-rose-600 dark:text-rose-400">
                        {formatCandleVal(c.low, effectiveMetric, isRelative)}
                      </td>
                      <td className="px-3 py-2.5 font-extrabold text-slate-800 dark:text-slate-100">
                        {formatCandleVal(c.close, effectiveMetric, isRelative)}
                      </td>
                      <td
                        className={`px-3 py-2.5 font-extrabold ${
                          c.isUp
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : c.isFlat
                            ? 'text-slate-500 dark:text-slate-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {formatCandleDelta(c.change, effectiveMetric)}
                      </td>
                      <td className="px-3 py-2.5 text-center text-slate-600 dark:text-slate-300">
                        {c.openRank === c.closeRank ? (
                          <span>{c.closeRank}</span>
                        ) : (
                          <span className="font-bold">
                            {c.openRank} →{' '}
                            <span
                              className={
                                c.promotions > c.demotions
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }
                            >
                              {c.closeRank}
                            </span>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-xs text-right whitespace-nowrap tabular-nums">
                <thead className="bg-slate-100 dark:bg-slate-800/95 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className="px-3 py-2.5 text-left">期間 / 区間</th>
                    <th className="px-3 py-2.5">戦数</th>
                    <th className="px-3 py-2.5">東/南</th>
                    <th className="px-3 py-2.5">平順</th>
                    <th className="px-3 py-2.5 text-center">順位分布</th>
                    <th className="px-3 py-2.5 text-emerald-600 dark:text-emerald-400">トップ率</th>
                    <th className="px-3 py-2.5 text-cyan-600 dark:text-cyan-400">連対率</th>
                    <th className="px-3 py-2.5 text-rose-600 dark:text-rose-400">ラス率</th>
                    <th className="px-3 py-2.5 text-indigo-600 dark:text-indigo-400">安定段位</th>
                    <th className="px-3 py-2.5">平均素点</th>
                    <th className="px-3 py-2.5">獲得Pt</th>
                    <th className="px-3 py-2.5">平均Pt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/60">
                  {tableRows.map((c) => {
                    const topRate = (c.ranks[0] / c.count) * 100;
                    const rentaiRate = ((c.ranks[0] + c.ranks[1]) / c.count) * 100;
                    const lastRate = (c.ranks[3] / c.count) * 100;
                    const avgPt = c.totalDelta / c.count;
                    return (
                      <tr
                        key={c.key}
                        className="hover:bg-indigo-50/40 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="px-3 py-2.5 text-left font-bold text-slate-700 dark:text-slate-200">
                          {c.fullLabel}
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-slate-700 dark:text-slate-200">
                          {c.count}
                        </td>
                        <td className="px-3 py-2.5 text-slate-500 dark:text-slate-400">
                          {c.eastCount}/{c.southCount}
                        </td>
                        <td className="px-3 py-2.5 font-bold text-slate-800 dark:text-slate-100">
                          {c.avgRank.toFixed(2)}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex flex-col items-center gap-1 min-w-[88px]">
                            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              {c.ranks.join('-')}
                            </span>
                            <div className="w-20 h-1.5 rounded-full overflow-hidden flex bg-slate-200 dark:bg-slate-800">
                              {c.ranks.map((cnt, idx) =>
                                cnt > 0 ? (
                                  <div
                                    key={idx}
                                    style={{
                                      width: `${(cnt / c.count) * 100}%`,
                                      backgroundColor: RANK_COLORS[idx],
                                    }}
                                  />
                                ) : null
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-emerald-600 dark:text-emerald-400">
                          {topRate.toFixed(1)}%
                        </td>
                        <td className="px-3 py-2.5 text-cyan-600 dark:text-cyan-400">
                          {rentaiRate.toFixed(1)}%
                        </td>
                        <td className="px-3 py-2.5 text-rose-600 dark:text-rose-400">
                          {lastRate.toFixed(1)}%
                        </td>
                        <td className="px-3 py-2.5 font-bold text-indigo-600 dark:text-indigo-400">
                          {c.stableRank}
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-slate-700 dark:text-slate-200">
                          {c.avgScore.toLocaleString()}
                        </td>
                        <td
                          className={`px-3 py-2.5 font-bold ${
                            c.totalDelta >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {c.totalDelta > 0 ? `+${c.totalDelta}` : c.totalDelta}
                        </td>
                        <td
                          className={`px-3 py-2.5 font-bold ${
                            avgPt >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {avgPt > 0 ? `+${avgPt.toFixed(1)}` : avgPt.toFixed(1)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {totalTablePages > 1 && (
            <div className="px-4 py-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="tabular-nums">
                {safeTablePage} / {totalTablePages} ページ
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onChangeTablePage(1)}
                  disabled={safeTablePage === 1}
                  className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40"
                  aria-label="最初のページ"
                >
                  <ChevronsLeft size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => onChangeTablePage(Math.max(1, safeTablePage - 1))}
                  disabled={safeTablePage === 1}
                  className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40"
                  aria-label="前のページ"
                >
                  <ChevronLeft size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => onChangeTablePage(Math.min(totalTablePages, safeTablePage + 1))}
                  disabled={safeTablePage === totalTablePages}
                  className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40"
                  aria-label="次のページ"
                >
                  <ChevronRight size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => onChangeTablePage(totalTablePages)}
                  disabled={safeTablePage === totalTablePages}
                  className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40"
                  aria-label="最後のページ"
                >
                  <ChevronsRight size={14} />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
});

export default CandlestickTable;