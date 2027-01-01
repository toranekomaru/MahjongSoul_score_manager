import React from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  Activity,
  BarChart2,
  Award,
  Layers,
  Info,
  ArrowUpDown,
  Minimize2,
  X,
  Table2,
  CandlestickChart as CandlestickIcon,
  LayoutPanelTop,
} from 'lucide-react';
import {
  formatCandleDelta,
  formatCandleVal,
  getRankBgStyle,
  SMA_SHORT_COLOR,
  SMA_LONG_COLOR,
  SMA_SHORT_PERIOD,
  SMA_LONG_PERIOD,
  type CandleData,
  type CandlestickMetric,
  type CandlestickTimeframe,
  type CandleRoomFilter,
  type CandleRuleFilter,
  type GamesOrderBase,
} from '../lib/candlestick';

const GAMES_PER_CANDLE_OPTIONS = [5, 10, 20, 50, 100];

export type CandleViewMode = 'both' | 'chart' | 'table';

export interface ViewStats {
  latest: CandleData;
  periodChange: number;
  high: number;
  highLabel: string;
  low: number;
  lowLabel: string;
  upCount: number;
  downCount: number;
  candleCount: number;
  games: number;
  avgRank: number;
}

export const CandlestickControlBar = React.memo(function CandlestickControlBar({
  metric,
  onMetricChange,
  timeframe,
  onTimeframeChange,
  gamesPerCandle,
  onGamesPerCandleChange,
  gamesOrderBase,
  onGamesOrderBaseChange,
  viewMode,
  onViewModeChange,
  roomFilter,
  onRoomFilterChange,
  ruleFilter,
  onRuleFilterChange,
  showSMA,
  onToggleSMA,
  showVolume,
  onToggleVolume,
  showHighLow,
  onToggleHighLow,
  showDanMarkers,
  onToggleDanMarkers,
  showDanBg,
  onToggleDanBg,
  compactSummary,
  onToggleCompactSummary,
  isFiltered,
  filteredGames,
  effectiveMetric,
  totalCandles,
  minVisibleCandles,
  actualVisibleCount,
  clampedOffset,
  onZoomIn,
  onZoomOut,
  onResetAll,
  onJumpLatest,
}: {
  metric: CandlestickMetric;
  onMetricChange: (m: CandlestickMetric) => void;
  timeframe: CandlestickTimeframe;
  onTimeframeChange: (tf: CandlestickTimeframe) => void;
  gamesPerCandle: number;
  onGamesPerCandleChange: (n: number) => void;
  gamesOrderBase: GamesOrderBase;
  onGamesOrderBaseChange: (base: GamesOrderBase) => void;
  viewMode: CandleViewMode;
  onViewModeChange: (mode: CandleViewMode) => void;
  roomFilter: CandleRoomFilter;
  onRoomFilterChange: (r: CandleRoomFilter) => void;
  ruleFilter: CandleRuleFilter;
  onRuleFilterChange: (r: CandleRuleFilter) => void;
  showSMA: boolean;
  onToggleSMA: () => void;
  showVolume: boolean;
  onToggleVolume: () => void;
  showHighLow: boolean;
  onToggleHighLow: () => void;
  showDanMarkers: boolean;
  onToggleDanMarkers: () => void;
  showDanBg: boolean;
  onToggleDanBg: () => void;
  compactSummary: boolean;
  onToggleCompactSummary: () => void;
  isFiltered: boolean;
  filteredGames: number;
  effectiveMetric: CandlestickMetric;
  totalCandles: number;
  minVisibleCandles: number;
  actualVisibleCount: number;
  clampedOffset: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetAll: () => void;
  onJumpLatest: () => void;
}) {
  return (
    <>
      <div className="flex flex-col gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {/* 指標切り替え */}
            <div className="inline-flex bg-slate-200/80 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-300/60 dark:border-slate-700/60">
              {(
                [
                  { id: 'cumulativePt', label: '累積Pt' },
                  { id: 'point', label: '段位Pt' },
                  { id: 'cumulativeScore', label: '累積素点' },
                ] as { id: CandlestickMetric; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onMetricChange(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    metric === opt.id
                      ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* 足の単位切り替え */}
            <div className="inline-flex bg-slate-200/80 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-300/60 dark:border-slate-700/60">
              {(
                [
                  { id: 'day', label: '日足' },
                  { id: 'week', label: '週足' },
                  { id: 'month', label: '月足' },
                  { id: 'games', label: 'N戦足' },
                ] as { id: CandlestickTimeframe; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onTimeframeChange(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    timeframe === opt.id
                      ? 'bg-white dark:bg-slate-700 text-cyan-600 dark:text-cyan-300 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* N戦足の本数＆集計基準選択 */}
            {timeframe === 'games' && (
              <>
                <div className="inline-flex bg-slate-200/80 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-300/60 dark:border-slate-700/60">
                  {GAMES_PER_CANDLE_OPTIONS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => onGamesPerCandleChange(n)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        gamesPerCandle === n
                          ? 'bg-white dark:bg-slate-700 text-amber-600 dark:text-amber-300 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      {n}戦
                    </button>
                  ))}
                </div>
                <div className="inline-flex bg-slate-200/80 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-300/60 dark:border-slate-700/60">
                  {(
                    [
                      { id: 'recent', label: '直近ベース' },
                      { id: 'oldest', label: '古い順' },
                    ] as { id: GamesOrderBase; label: string }[]
                  ).map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => onGamesOrderBaseChange(b.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        gamesOrderBase === b.id
                          ? 'bg-white dark:bg-slate-700 text-amber-600 dark:text-amber-300 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* 部屋・ルールフィルター */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex bg-slate-200/80 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-300/60 dark:border-slate-700/60">
              {(['全卓', '玉の間', '王座の間'] as CandleRoomFilter[]).map((rm) => (
                <button
                  key={rm}
                  type="button"
                  onClick={() => onRoomFilterChange(rm)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                    roomFilter === rm
                      ? 'bg-white dark:bg-slate-700 text-teal-600 dark:text-teal-300 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {rm === '王座の間' ? '王座' : rm}
                </button>
              ))}
            </div>
            <div className="inline-flex bg-slate-200/80 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-300/60 dark:border-slate-700/60">
              {(['すべて', '東南', '東風'] as CandleRuleFilter[]).map((rl) => (
                <button
                  key={rl}
                  type="button"
                  onClick={() => onRuleFilterChange(rl)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                    ruleFilter === rl
                      ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {rl}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 2段目: 表示モード + チャートオプション + ズーム */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex bg-slate-200/80 dark:bg-slate-800/80 p-0.5 rounded-xl border border-slate-300/60 dark:border-slate-700/60 mr-1">
              {(
                [
                  { id: 'both', label: 'チャート＋表', icon: <LayoutPanelTop size={12} /> },
                  { id: 'chart', label: 'チャート', icon: <CandlestickIcon size={12} /> },
                  { id: 'table', label: '集計表のみ', icon: <Table2 size={12} /> },
                ] as { id: CandleViewMode; label: string; icon: React.ReactNode }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onViewModeChange(m.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                    viewMode === m.id
                      ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {m.icon}
                  <span>{m.label}</span>
                </button>
              ))}
            </div>
            {viewMode !== 'table' && (<>
            <button
              type="button"
              onClick={onToggleSMA}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all ${
                showSMA
                  ? 'border-amber-400/60 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400'
              }`}
            >
              <Activity size={13} />
              <span>移動平均 (5/20)</span>
            </button>
            <button
              type="button"
              onClick={onToggleVolume}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all ${
                showVolume
                  ? 'border-emerald-400/60 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400'
              }`}
            >
              <BarChart2 size={13} />
              <span>対局数バー</span>
            </button>
            <button
              type="button"
              onClick={onToggleHighLow}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all ${
                showHighLow
                  ? 'border-cyan-400/60 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400'
              }`}
            >
              <ArrowUpDown size={13} />
              <span>高値/安値</span>
            </button>
            {!isFiltered && (
              <button
                type="button"
                onClick={onToggleDanMarkers}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all ${
                  showDanMarkers
                    ? 'border-indigo-400/60 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                <Award size={13} />
                <span>昇段/降段</span>
              </button>
            )}
            <button
              type="button"
              onClick={onToggleDanBg}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all ${
                showDanBg
                  ? 'border-sky-400/60 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400'
              }`}
              title="段位ごとの背景色表示を切り替え"
            >
              <Layers size={13} />
              <span>段位背景</span>
            </button>
            <button
              type="button"
              onClick={onToggleCompactSummary}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border transition-all ${
                compactSummary
                  ? 'border-indigo-400/70 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400'
              }`}
              title="サマリー表示の簡易／詳細を切り替え"
            >
              <Minimize2 size={13} />
              <span>{compactSummary ? '簡易' : '詳細'}</span>
            </button>
            </>)}
          </div>

          {viewMode !== 'table' && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onZoomIn}
              disabled={totalCandles <= minVisibleCandles}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 transition-all"
              title="拡大"
              aria-label="拡大"
            >
              <ZoomIn size={14} />
            </button>
            <button
              type="button"
              onClick={onZoomOut}
              disabled={actualVisibleCount >= totalCandles}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 transition-all"
              title="縮小"
              aria-label="縮小"
            >
              <ZoomOut size={14} />
            </button>
            <button
              type="button"
              onClick={onResetAll}
              disabled={totalCandles === 0}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 transition-all text-xs font-semibold"
              title="全期間を表示"
            >
              <Maximize2 size={12} />
              <span>全体</span>
            </button>
            <button
              type="button"
              onClick={onJumpLatest}
              disabled={clampedOffset === 0}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 transition-all text-xs font-semibold"
              title="最新足へ移動"
            >
              <RotateCcw size={12} />
              <span>最新</span>
            </button>
          </div>
          )}
        </div>
      </div>

      {isFiltered && (
        <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-indigo-50/80 dark:bg-indigo-500/10 border border-indigo-200/80 dark:border-indigo-500/20 text-xs text-indigo-700 dark:text-indigo-300">
          <Info size={14} className="shrink-0 mt-0.5" />
          <span>
            絞り込み中（{roomFilter} / {ruleFilter}・{filteredGames}戦）のため、
            {effectiveMetric === 'cumulativeScore'
              ? '対象対局の累積素点収支を表示しています。'
              : 'ポイントは昇段・降段リセットに影響されない累積ポイント(ΔPt)を表示しています。'}
          </span>
        </div>
      )}
    </>
  );
});

export const CandlestickSummaryCards = React.memo(function CandlestickSummaryCards({
  viewStats,
  compactSummary,
  metricLabel,
  effectiveMetric,
  isRelative,
}: {
  viewStats: ViewStats;
  compactSummary: boolean;
  metricLabel: string;
  effectiveMetric: CandlestickMetric;
  isRelative: boolean;
}) {
  if (compactSummary) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-3 py-2 rounded-xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60 text-xs tabular-nums">
        <span className="font-extrabold text-slate-800 dark:text-slate-100">
          {metricLabel}: {formatCandleVal(viewStats.latest.close, effectiveMetric, isRelative)}{' '}
          <span
            className={
              viewStats.latest.isUp
                ? 'text-emerald-600 dark:text-emerald-400'
                : viewStats.latest.isFlat
                ? 'text-slate-500'
                : 'text-rose-600 dark:text-rose-400'
            }
          >
            ({formatCandleDelta(viewStats.latest.change, effectiveMetric)})
          </span>
        </span>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
          <span>
            高{' '}
            <strong className="text-emerald-600 dark:text-emerald-400">
              {formatCandleVal(viewStats.high, effectiveMetric, isRelative)}
            </strong>
          </span>
          <span>
            安{' '}
            <strong className="text-rose-600 dark:text-rose-400">
              {formatCandleVal(viewStats.low, effectiveMetric, isRelative)}
            </strong>
          </span>
          <span>
            {viewStats.candleCount}本・{viewStats.games}戦 (平順 {viewStats.avgRank.toFixed(2)})
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
      <div className="rounded-xl p-3 bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60">
        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          最新終値 ({metricLabel})
        </div>
        <div className="mt-1 flex items-baseline gap-2 tabular-nums">
          <span className="text-lg font-extrabold text-slate-800 dark:text-slate-100">
            {formatCandleVal(viewStats.latest.close, effectiveMetric, isRelative)}
          </span>
          <span
            className={`text-xs font-bold ${
              viewStats.latest.isUp
                ? 'text-emerald-600 dark:text-emerald-400'
                : viewStats.latest.isFlat
                ? 'text-slate-500 dark:text-slate-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatCandleDelta(viewStats.latest.change, effectiveMetric)}
          </span>
        </div>
        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
          表示区間計: {formatCandleDelta(viewStats.periodChange, effectiveMetric)}
        </div>
      </div>

      <div className="rounded-xl p-3 bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60">
        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          表示期間 高値 (High)
        </div>
        <div className="mt-1 text-lg font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
          {formatCandleVal(viewStats.high, effectiveMetric, isRelative)}
        </div>
        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
          {viewStats.highLabel}
        </div>
      </div>

      <div className="rounded-xl p-3 bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60">
        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          表示期間 安値 (Low)
        </div>
        <div className="mt-1 text-lg font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
          {formatCandleVal(viewStats.low, effectiveMetric, isRelative)}
        </div>
        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
          {viewStats.lowLabel}
        </div>
      </div>

      <div className="rounded-xl p-3 bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60">
        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          表示本数 / 対局数
        </div>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="text-lg font-extrabold text-slate-800 dark:text-slate-100 tabular-nums">
            {viewStats.candleCount}本
          </span>
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
            {viewStats.games}戦
          </span>
        </div>
        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
          陽{viewStats.upCount} / 陰{viewStats.downCount} ・ 平順 {viewStats.avgRank.toFixed(2)}
        </div>
      </div>
    </div>
  );
});

export const CandlestickOhlcHeader = React.memo(function CandlestickOhlcHeader({
  activeCandle,
  effectiveMetric,
  isRelative,
  showSMA,
  isDark = false,
  isHovering,
  onClearHover,
}: {
  activeCandle: CandleData;
  effectiveMetric: CandlestickMetric;
  isRelative: boolean;
  showSMA: boolean;
  isDark?: boolean;
  isHovering: boolean;
  onClearHover: () => void;
}) {
  const rankStyle = getRankBgStyle(activeCandle.closeRank, isDark);
  const rankLabel =
    activeCandle.openRank !== activeCandle.closeRank
      ? `${activeCandle.openRank}→${activeCandle.closeRank}`
      : activeCandle.closeRank;

  return (
    <div className="px-3 md:px-4 py-2.5 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-extrabold text-slate-800 dark:text-slate-100">
          {activeCandle.fullLabel}
        </span>
        <span
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-bold border"
          style={{
            backgroundColor: rankStyle.badgeBg,
            borderColor: rankStyle.badgeBorder,
            color: rankStyle.accent,
          }}
        >
          <span
            className="w-2 h-2 rounded-full inline-block"
            style={{ backgroundColor: rankStyle.swatch }}
          />
          {rankLabel}
        </span>
        <span className="inline-flex items-center gap-1 tabular-nums">
          <span className="text-slate-500 dark:text-slate-400">O</span>
          <span className="font-bold text-slate-700 dark:text-slate-200">
            {formatCandleVal(activeCandle.open, effectiveMetric, isRelative)}
          </span>
        </span>
        <span className="inline-flex items-center gap-1 tabular-nums">
          <span className="text-slate-500 dark:text-slate-400">H</span>
          <span className="font-bold text-emerald-600 dark:text-emerald-400">
            {formatCandleVal(activeCandle.high, effectiveMetric, isRelative)}
          </span>
        </span>
        <span className="inline-flex items-center gap-1 tabular-nums">
          <span className="text-slate-500 dark:text-slate-400">L</span>
          <span className="font-bold text-rose-600 dark:text-rose-400">
            {formatCandleVal(activeCandle.low, effectiveMetric, isRelative)}
          </span>
        </span>
        <span className="inline-flex items-center gap-1 tabular-nums">
          <span className="text-slate-500 dark:text-slate-400">C</span>
          <span
            className={`font-extrabold ${
              activeCandle.isUp
                ? 'text-emerald-600 dark:text-emerald-400'
                : activeCandle.isFlat
                ? 'text-slate-500 dark:text-slate-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatCandleVal(activeCandle.close, effectiveMetric, isRelative)}
          </span>
        </span>
        <span
          className={`font-bold tabular-nums px-1.5 py-0.5 rounded ${
            activeCandle.isUp
              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
              : activeCandle.isFlat
              ? 'bg-slate-500/15 text-slate-600 dark:text-slate-300'
              : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
          }`}
        >
          {formatCandleDelta(activeCandle.change, effectiveMetric)}
          {effectiveMetric === 'point' && activeCandle.hasRankReset && (
            <span className="ml-1 text-[10px] opacity-85">(実獲得)</span>
          )}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums text-[11px]">
        <span className="text-slate-600 dark:text-slate-300 font-semibold">
          {activeCandle.count}戦 ({activeCandle.ranks.join('-')})
        </span>
        <span className="text-slate-600 dark:text-slate-300">
          平順{' '}
          <strong className="text-slate-800 dark:text-slate-100">
            {activeCandle.avgRank.toFixed(2)}
          </strong>
        </span>
        {showSMA && activeCandle.smaShort !== null && (
          <span style={{ color: SMA_SHORT_COLOR }} className="font-bold">
            MA{SMA_SHORT_PERIOD}: {activeCandle.smaShort.toFixed(1)}
          </span>
        )}
        {showSMA && activeCandle.smaLong !== null && (
          <span style={{ color: SMA_LONG_COLOR }} className="font-bold">
            MA{SMA_LONG_PERIOD}: {activeCandle.smaLong.toFixed(1)}
          </span>
        )}
        {activeCandle.promotions > 0 && (
          <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold">
            ▲昇段{activeCandle.promotions > 1 ? `×${activeCandle.promotions}` : ''}
          </span>
        )}
        {activeCandle.demotions > 0 && (
          <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-700 dark:text-rose-300 font-bold">
            ▼降段{activeCandle.demotions > 1 ? `×${activeCandle.demotions}` : ''}
          </span>
        )}
        {isHovering && (
          <button
            type="button"
            onClick={onClearHover}
            className="sm:hidden inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-bold"
          >
            <X size={10} /> 最新へ
          </button>
        )}
      </div>
    </div>
  );
});