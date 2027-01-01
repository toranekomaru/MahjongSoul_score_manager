import React, { useMemo, useState, useDeferredValue } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ReferenceArea,
} from 'recharts';
import {
  History,
  TrendingUp,
  TrendingDown,
  Layers,
  Award,
  AlertTriangle,
  Info,
} from 'lucide-react';
import type { GameRecord, RankTier, Room, Rule } from '../types';
import { getRankBgStyle, getRankSortKey } from '../lib/candlestick';
import {
  buildFixedProbHistory,
  buildFixedRankDpTables,
  buildRollingProbHistoryCache,
  materializeRollingProbHistory,
  downsampleHistoryPointsForChart,
  MIN_ROLLING_HISTORY_GAMES,
  type HistoryHorizon,
  type HistoryProbMode,
  type ProbHistoryPoint,
  type RankDeltas,
  type RankHistoryBand,
  type RankRates,
  type ScoreBonusMode,
  type SimBasis,
  type SimScope,
} from '../lib/danSimulator';

interface Props {
  records: GameRecord[];
  initialRank: RankTier;
  initialPt: number;
  currentRank: RankTier;
  effectiveRoom: Room;
  selectedRule: Rule;
  basis: SimBasis;
  scope: SimScope;
  scoreBonusMode: ScoreBonusMode;
  activeRates: RankRates;
  activeScoreBonuses: RankDeltas;
  isDark: boolean;
}

type HistoryRange = 'all' | 'currentRank' | 200 | 100 | 50;

const RANGE_OPTIONS: { id: HistoryRange; label: string }[] = [
  { id: 'all', label: '全期間' },
  { id: 'currentRank', label: '現段位' },
  { id: 200, label: '直近200' },
  { id: 100, label: '直近100' },
  { id: 50, label: '直近50' },
];

const HORIZON_OPTIONS: { id: HistoryHorizon; label: string }[] = [
  { id: 'final', label: '最終決着' },
  { id: 300, label: '300戦以内' },
  { id: 100, label: '100戦以内' },
];

const GAME_RANK_TEXT: Record<number, string> = {
  1: 'text-emerald-600 dark:text-emerald-400',
  2: 'text-amber-600 dark:text-amber-400',
  3: 'text-purple-600 dark:text-purple-400',
  4: 'text-rose-600 dark:text-rose-400',
};

function formatDeltaPct(delta: number | null): string | null {
  if (delta === null || !Number.isFinite(delta)) return null;
  if (Math.abs(delta) < 0.05) return '±0.0%';
  const sign = delta > 0 ? '+' : '';
  return `${sign}${delta.toFixed(1)}%`;
}

function buildViewBands(points: ProbHistoryPoint[]): RankHistoryBand[] {
  if (points.length === 0) return [];
  const bands: RankHistoryBand[] = [];
  let cur: RankHistoryBand = {
    rank: points[0].rank,
    startGameIndex: points[0].gameIndex,
    endGameIndex: points[0].gameIndex,
  };
  for (let i = 1; i < points.length; i++) {
    const p = points[i];
    if (p.rank !== cur.rank) {
      cur.endGameIndex = p.gameIndex;
      bands.push(cur);
      cur = {
        rank: p.rank,
        startGameIndex: p.gameIndex,
        endGameIndex: p.gameIndex,
      };
    } else {
      cur.endGameIndex = p.gameIndex;
    }
  }
  bands.push(cur);
  return bands;
}

interface HistoryTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: ProbHistoryPoint }>;
  isDark: boolean;
  horizonLabel: string;
}

function HistoryTooltip({ active, payload, isDark, horizonLabel }: HistoryTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;

  const rankStyle = getRankBgStyle(pt.rank, isDark);
  const promoDeltaText = formatDeltaPct(pt.promoteDelta);
  const demoDeltaText = formatDeltaPct(pt.demoteDelta);
  const isMaxRank = pt.rank === '雀聖3';
  const isMinRank = pt.rank === '雀豪1';

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-xl px-3.5 py-2.5 text-xs tabular-nums space-y-1.5 min-w-[200px]">
      <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800 pb-1.5">
        <span className="font-extrabold text-slate-800 dark:text-slate-100">
          {pt.gameIndex === 0 ? '初期設定' : `#${pt.gameIndex}`}
          {pt.gameIndex > 0 && (
            <span className="ml-1.5 font-medium text-[11px] text-slate-500 dark:text-slate-400">
              {pt.date}
            </span>
          )}
        </span>
        {pt.rankChangeType && (
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
              pt.rankChangeType === 'up'
                ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                : 'bg-rose-500/20 text-rose-700 dark:text-rose-300'
            }`}
          >
            {pt.rankChangeType === 'up' ? '▲昇段' : '▼降段'}
          </span>
        )}
      </div>

      {/* 段位・ポイント・当該局結果 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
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
          {pt.rank} {pt.pt.toLocaleString()}pt
        </span>
        {pt.gameRank !== null && pt.pointChanged !== null && (
          <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
            <span className={GAME_RANK_TEXT[pt.gameRank]}>{pt.gameRank}位</span>
            <span className="ml-1 text-slate-500 dark:text-slate-400">
              ({pt.pointChanged > 0 ? `+${pt.pointChanged}` : pt.pointChanged}pt)
            </span>
          </span>
        )}
      </div>

      {/* 確率内訳 */}
      <div className="space-y-1 pt-0.5">
        <div className="text-[10px] font-semibold text-slate-400 dark:text-slate-500">
          判定: {horizonLabel}
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-emerald-600 dark:text-emerald-400 font-bold">
            {isMaxRank ? '魂天到達' : '昇段確率'}
          </span>
          <span className="font-extrabold text-slate-800 dark:text-slate-100">
            {pt.promoteProb.toFixed(1)}%
            {promoDeltaText && (
              <span
                className={`ml-1.5 text-[10.5px] font-bold ${
                  (pt.promoteDelta ?? 0) > 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : (pt.promoteDelta ?? 0) < 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-400'
                }`}
              >
                ({promoDeltaText})
              </span>
            )}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="text-rose-600 dark:text-rose-400 font-bold">降段確率</span>
          <span className="font-extrabold text-slate-800 dark:text-slate-100">
            {isMinRank ? (
              <span className="text-slate-400 font-semibold">0.0% (降段なし)</span>
            ) : (
              <>
                {pt.demoteProb.toFixed(1)}%
                {demoDeltaText && (
                  <span
                    className={`ml-1.5 text-[10.5px] font-bold ${
                      (pt.demoteDelta ?? 0) > 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : (pt.demoteDelta ?? 0) < 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-400'
                    }`}
                  >
                    ({demoDeltaText})
                  </span>
                )}
              </>
            )}
          </span>
        </div>

        {pt.stayProb >= 0.1 && (
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-500 dark:text-slate-400 font-semibold">同段継続</span>
            <span className="font-bold text-slate-600 dark:text-slate-300">
              {pt.stayProb.toFixed(1)}%
            </span>
          </div>
        )}
      </div>

      {pt.sampleCount !== undefined && (
        <div className="pt-1 border-t border-slate-200/70 dark:border-slate-800 text-[10.5px] text-slate-500 dark:text-slate-400">
          当時分布: 対象 {pt.sampleCount}戦
          {pt.sampleAvgRank != null ? ` ・ 平順 ${pt.sampleAvgRank.toFixed(2)}` : ''}
        </div>
      )}
    </div>
  );
}

function RankChangeBadgeLabel({
  viewBox,
  rank,
  isUp,
  isDark,
}: {
  viewBox?: { x: number; y: number; width: number; height: number };
  rank: RankTier;
  isUp: boolean;
  isDark: boolean;
}) {
  if (!viewBox) return null;
  const text = `${isUp ? '▲' : '▼'}${rank}`;
  const boxW = text.length * 9.5 + 10;
  const boxH = 16;
  const x = viewBox.x;
  const y = viewBox.y + 2;
  const bg = isUp
    ? isDark
      ? 'rgba(120, 53, 15, 0.92)'
      : 'rgba(254, 243, 199, 0.96)'
    : isDark
    ? 'rgba(76, 5, 25, 0.92)'
    : 'rgba(255, 228, 230, 0.96)';
  const stroke = isUp ? '#f59e0b' : '#f43f5e';
  const textFill = isUp
    ? isDark
      ? '#fcd34d'
      : '#b45309'
    : isDark
    ? '#fda4af'
    : '#be123c';

  return (
    <g style={{ pointerEvents: 'none' }}>
      <rect
        x={x - boxW / 2}
        y={y}
        width={boxW}
        height={boxH}
        rx={4}
        fill={bg}
        stroke={stroke}
        strokeWidth={0.9}
      />
      <text
        x={x}
        y={y + 11.5}
        textAnchor="middle"
        fontSize={9.5}
        fontWeight="bold"
        fill={textFill}
      >
        {text}
      </text>
    </g>
  );
}

const DanProbHistoryChart = React.memo(function DanProbHistoryChart({
  records,
  initialRank,
  initialPt,
  currentRank,
  effectiveRoom,
  selectedRule,
  basis,
  scope,
  scoreBonusMode,
  activeRates,
  activeScoreBonuses,
  isDark,
}: Props) {
  const [mode, setMode] = useState<HistoryProbMode>('fixed');
  const [horizon, setHorizon] = useState<HistoryHorizon>('final');
  const [rangeLimit, setRangeLimit] = useState<HistoryRange>('all');
  const [showDanBg, setShowDanBg] = useState<boolean>(true);

  const effectiveMode: HistoryProbMode = basis === 'custom' ? 'fixed' : mode;

  const deferredRates = useDeferredValue(activeRates);
  const deferredBonuses = useDeferredValue(activeScoreBonuses);

  const ranksInHistory = useMemo(() => {
    const set = new Set<RankTier>([initialRank]);
    for (const r of records) {
      set.add(r.endRank);
    }
    return Array.from(set);
  }, [records, initialRank]);

  // 固定モード: 後ろ向きDPテーブルを段位ごとに1回だけ計算しキャッシュ（horizon/range切替が0ms）
  const fixedDpCache = useMemo(() => {
    if (records.length === 0 || effectiveMode !== 'fixed') return null;
    return buildFixedRankDpTables({
      ranksInHistory,
      room: effectiveRoom,
      rule: selectedRule,
      scoreBonusMode,
      rates: deferredRates,
      scoreBonuses: deferredBonuses,
    });
  }, [
    records.length,
    effectiveMode,
    ranksInHistory,
    effectiveRoom,
    selectedRule,
    scoreBonusMode,
    deferredRates,
    deferredBonuses,
  ]);

  // 当時実績モード: 3ホライゾン分をまとめてキャッシュ（horizon/range切替が0ms）
  const rollingCache = useMemo(() => {
    if (records.length === 0 || effectiveMode !== 'rolling') return null;
    const rollingBasis: Exclude<SimBasis, 'custom'> = basis === 'custom' ? 'all' : basis;
    return buildRollingProbHistoryCache({
      records,
      initialRank,
      room: effectiveRoom,
      rule: selectedRule,
      basis: rollingBasis,
      scope,
      scoreBonusMode,
      maxSamples: 75,
    });
  }, [
    records,
    effectiveMode,
    basis,
    initialRank,
    effectiveRoom,
    selectedRule,
    scope,
    scoreBonusMode,
  ]);

  const fullHistory = useMemo(() => {
    if (records.length === 0) {
      return {
        points: [] as ProbHistoryPoint[],
        bands: [] as RankHistoryBand[],
        rankChanges: [] as ProbHistoryPoint[],
        hasDemotableRank: currentRank !== '雀豪1',
        usedJadeFallbackForGou: false,
        totalRecords: 0,
        sampled: false,
        minRollingGames: MIN_ROLLING_HISTORY_GAMES,
      };
    }

    if (effectiveMode === 'fixed' && fixedDpCache) {
      return buildFixedProbHistory({
        records,
        initialRank,
        initialPt,
        tables: fixedDpCache.tables,
        horizon,
        usedJadeFallbackForGou: fixedDpCache.usedJadeFallbackForGou,
      });
    }

    if (rollingCache) {
      return materializeRollingProbHistory(rollingCache, horizon);
    }

    return {
      points: [] as ProbHistoryPoint[],
      bands: [] as RankHistoryBand[],
      rankChanges: [] as ProbHistoryPoint[],
      hasDemotableRank: currentRank !== '雀豪1',
      usedJadeFallbackForGou: false,
      totalRecords: records.length,
      sampled: false,
      minRollingGames: MIN_ROLLING_HISTORY_GAMES,
    };
  }, [
    records,
    currentRank,
    effectiveMode,
    fixedDpCache,
    rollingCache,
    initialRank,
    initialPt,
    horizon,
  ]);

  // 表示期間フィルタ適用
  const viewPoints = useMemo(() => {
    const pts = fullHistory.points;
    if (pts.length === 0) return pts;
    if (rangeLimit === 'all') return pts;

    if (rangeLimit === 'currentRank') {
      let lastChangeIdx = 0;
      for (let i = pts.length - 1; i >= 0; i--) {
        if (pts[i].rankChangeType !== null) {
          lastChangeIdx = i;
          break;
        }
      }
      return pts.slice(lastChangeIdx);
    }

    const minGameIdx = Math.max(0, records.length - rangeLimit);
    const filtered = pts.filter((p) => p.gameIndex >= minGameIdx);
    return filtered.length > 0 ? filtered : pts.slice(-1);
  }, [fullHistory.points, rangeLimit, records.length]);

  const viewBands = useMemo(() => buildViewBands(viewPoints), [viewPoints]);

  const visibleRanks = useMemo(() => {
    const seen = new Set<RankTier>();
    for (const b of viewBands) seen.add(b.rank);
    return Array.from(seen).sort((a, b) => getRankSortKey(a) - getRankSortKey(b));
  }, [viewBands]);

  // 昇降段イベント（縦線は全件、上部バッジは近接重複のみ間引き）
  const { viewRankChanges, labeledChangeIndices } = useMemo(() => {
    const changes = viewPoints.filter((p) => p.rankChangeType !== null);
    const labeled = new Set<number>();
    if (changes.length > 0 && viewPoints.length > 1) {
      const span = Math.max(
        1,
        viewPoints[viewPoints.length - 1].gameIndex - viewPoints[0].gameIndex
      );
      const minGap = Math.max(2, span * 0.09);
      let lastX = -Infinity;
      for (const ch of changes) {
        if (ch.gameIndex - lastX >= minGap) {
          labeled.add(ch.gameIndex);
          lastX = ch.gameIndex;
        }
      }
    }
    return { viewRankChanges: changes, labeledChangeIndices: labeled };
  }, [viewPoints]);

  // サマリー集計（間引き前の厳密データから算出）
  const summary = useMemo(() => {
    if (viewPoints.length === 0) return null;
    const latest = viewPoints[viewPoints.length - 1];
    let maxPromo = viewPoints[0];
    let minPromo = viewPoints[0];
    let maxDemo = viewPoints[0];
    let hasDemotableInView = false;

    for (const p of viewPoints) {
      if (p.rank !== '雀豪1') hasDemotableInView = true;
      if (p.promoteProb >= maxPromo.promoteProb) maxPromo = p;
      if (p.promoteProb <= minPromo.promoteProb) minPromo = p;
      if (p.demoteProb >= maxDemo.demoteProb) maxDemo = p;
    }

    return {
      latest,
      maxPromo,
      minPromo,
      maxDemo,
      hasDemotableInView,
      isOnlyGou1: !hasDemotableInView,
      isLatestMaxRank: latest.rank === '雀聖3',
      isLatestMinRank: latest.rank === '雀豪1',
    };
  }, [viewPoints]);

  const { points: chartPoints, downsampled } = useMemo(
    () => downsampleHistoryPointsForChart(viewPoints, 320),
    [viewPoints]
  );

  const horizonLabel =
    horizon === 'final' ? '最終決着' : horizon === 300 ? '300戦以内' : '100戦以内';

  const basisLabel =
    basis === 'all'
      ? '全戦'
      : basis === 'recent100'
      ? '直近100戦'
      : basis === 'recent300'
      ? '直近300戦'
      : basis === 'recent500'
      ? '直近500戦'
      : 'カスタム';

  const showDots = chartPoints.length <= 45;

  return (
    <div className="rounded-2xl p-4 md:p-5 bg-white/95 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-700/70 space-y-4">
      {/* ヘッダー */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <History size={16} className="text-indigo-500 dark:text-indigo-400" />
              昇段・降段確率の履歴推移
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {effectiveMode === 'fixed'
                ? `現在設定の分布（${basisLabel} / ${effectiveRoom}・${selectedRule}・${
                    scoreBonusMode === 'actual' ? '素点補正込み' : '順位点のみ'
                  }）で各対局終了時の確率を遡及評価`
                : `各対局時点までの実績分布（${scope === 'matched' ? '同卓のみ' : '全卓合算'}・${basisLabel}）と当時の段位Ptで算出`}
            </p>
          </div>
          {summary && (
            <span className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
              表示 {viewPoints.length}点
              {(fullHistory.sampled || downsampled) && '（描画最適化）'}
            </span>
          )}
        </div>

        {/* コントロールバー */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            {/* 算出モード切替 */}
            <div className="inline-flex bg-slate-200/80 dark:bg-slate-800/80 p-0.5 rounded-xl border border-slate-300/60 dark:border-slate-700/60">
              <button
                type="button"
                onClick={() => setMode('fixed')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                  effectiveMode === 'fixed'
                    ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
                title="現在選択中の着順分布を使って、過去の各ポイント時点の昇段・降段確率を評価します"
              >
                現在分布で評価
              </button>
              <button
                type="button"
                disabled={basis === 'custom'}
                onClick={() => setMode('rolling')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                  effectiveMode === 'rolling'
                    ? 'bg-white dark:bg-slate-700 text-cyan-600 dark:text-cyan-300 shadow-sm'
                    : basis === 'custom'
                    ? 'text-slate-400/70 dark:text-slate-600 cursor-not-allowed'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
                title={
                  basis === 'custom'
                    ? 'カスタム分布時は現在分布固定で評価します'
                    : '各対局時点までの実績着順分布を用いて、当時の見込み確率を再現します'
                }
              >
                各時点の実績
              </button>
            </div>

            {/* 判定ホライゾン切替 */}
            <div className="inline-flex bg-slate-200/80 dark:bg-slate-800/80 p-0.5 rounded-xl border border-slate-300/60 dark:border-slate-700/60">
              {HORIZON_OPTIONS.map((opt) => (
                <button
                  key={String(opt.id)}
                  type="button"
                  onClick={() => setHorizon(opt.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                    horizon === opt.id
                      ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-300 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* 表示区間切替 */}
            <div className="inline-flex bg-slate-200/80 dark:bg-slate-800/80 p-0.5 rounded-xl border border-slate-300/60 dark:border-slate-700/60">
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={String(opt.id)}
                  type="button"
                  onClick={() => setRangeLimit(opt.id)}
                  className={`px-2 py-1 rounded-lg text-xs font-bold transition-all ${
                    rangeLimit === opt.id
                      ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* 段位背景トグル */}
            <button
              type="button"
              onClick={() => setShowDanBg((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all ${
                showDanBg
                  ? 'border-sky-400/60 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400'
              }`}
              title="段位ごとの背景色表示を切り替え"
            >
              <Layers size={13} />
              <span>段位背景</span>
            </button>
          </div>
        </div>
      </div>

      {/* 空状態 */}
      {records.length === 0 ? (
        <div className="py-12 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/30">
          <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
            対局データがありません
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            対局を記録すると、履歴に沿った昇段・降段確率の推移グラフが表示されます。
          </p>
        </div>
      ) : !summary || chartPoints.length === 0 ? (
        <div className="py-10 px-4 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/30 space-y-2">
          <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
            選択条件での対象対局が不足しています
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            「各時点の実績」モードでは対象条件の対局が{MIN_ROLLING_HISTORY_GAMES}戦以上（または最新局に1戦以上）必要です。
          </p>
          <button
            type="button"
            onClick={() => setMode('fixed')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors"
          >
            現在分布で評価に切り替える
          </button>
        </div>
      ) : (
        <>
          {/* サマリーハイライトカード（4枚） */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 tabular-nums">
            <div className="rounded-xl p-3 bg-emerald-50/60 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25">
              <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                <TrendingUp size={12} />
                最新 {summary.isLatestMaxRank ? '魂天到達' : '昇段確率'}
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-lg font-black text-emerald-600 dark:text-emerald-400">
                  {summary.latest.promoteProb.toFixed(1)}%
                </span>
                {formatDeltaPct(summary.latest.promoteDelta) && (
                  <span
                    className={`text-[11px] font-bold ${
                      (summary.latest.promoteDelta ?? 0) > 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : (summary.latest.promoteDelta ?? 0) < 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-400'
                    }`}
                  >
                    {formatDeltaPct(summary.latest.promoteDelta)}
                  </span>
                )}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {summary.latest.rank} {summary.latest.pt.toLocaleString()}pt ({horizonLabel})
              </div>
            </div>

            <div className="rounded-xl p-3 bg-rose-50/60 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/25">
              <div className="text-[11px] font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1">
                <TrendingDown size={12} />
                最新 降段確率
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-lg font-black text-rose-600 dark:text-rose-400">
                  {summary.isLatestMinRank ? '0.0%' : `${summary.latest.demoteProb.toFixed(1)}%`}
                </span>
                {!summary.isLatestMinRank && formatDeltaPct(summary.latest.demoteDelta) && (
                  <span
                    className={`text-[11px] font-bold ${
                      (summary.latest.demoteDelta ?? 0) > 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : (summary.latest.demoteDelta ?? 0) < 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-400'
                    }`}
                  >
                    {formatDeltaPct(summary.latest.demoteDelta)}
                  </span>
                )}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {summary.isLatestMinRank
                  ? '雀豪1は降段なし'
                  : `残留 ${summary.latest.stayProb.toFixed(1)}%`}
              </div>
            </div>

            <div className="rounded-xl p-3 bg-slate-50/90 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/70">
              <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                <Award size={12} className="text-emerald-500" />
                区間 最高昇段確率
              </div>
              <div className="mt-1 text-lg font-black text-emerald-600 dark:text-emerald-400">
                {summary.maxPromo.promoteProb.toFixed(1)}%
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {summary.maxPromo.gameIndex === 0
                  ? '初期設定'
                  : `#${summary.maxPromo.gameIndex} (${summary.maxPromo.shortDate})`}{' '}
                ・ {summary.maxPromo.rank} {summary.maxPromo.pt.toLocaleString()}pt
              </div>
            </div>

            <div className="rounded-xl p-3 bg-slate-50/90 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/70">
              <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                <AlertTriangle size={12} className="text-rose-500" />
                {summary.isOnlyGou1 ? '区間 最低昇段確率' : '区間 最高降段危機'}
              </div>
              <div className="mt-1 text-lg font-black text-rose-600 dark:text-rose-400">
                {summary.isOnlyGou1
                  ? `${summary.minPromo.promoteProb.toFixed(1)}%`
                  : `${summary.maxDemo.demoteProb.toFixed(1)}%`}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {summary.isOnlyGou1
                  ? `${
                      summary.minPromo.gameIndex === 0
                        ? '初期設定'
                        : `#${summary.minPromo.gameIndex} (${summary.minPromo.shortDate})`
                    } ・ ${summary.minPromo.pt.toLocaleString()}pt`
                  : `${
                      summary.maxDemo.gameIndex === 0
                        ? '初期設定'
                        : `#${summary.maxDemo.gameIndex} (${summary.maxDemo.shortDate})`
                    } ・ ${summary.maxDemo.rank} ${summary.maxDemo.pt.toLocaleString()}pt`}
              </div>
            </div>
          </div>

          {/* 雀豪1 + 最終決着時のガイド */}
          {summary.isOnlyGou1 && horizon === 'final' && (
            <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-sky-50/80 dark:bg-sky-500/10 border border-sky-200/80 dark:border-sky-500/25 text-[11px] text-sky-700 dark:text-sky-300">
              <Info size={14} className="shrink-0 mt-0.5" />
              <span>
                雀豪1は降段がないため「最終決着」では昇段確率が高く推移します。ポイント上下による確率の変化を見る場合は
                <strong>「100戦以内」</strong>または<strong>「300戦以内」</strong>への切り替えがおすすめです。
              </span>
            </div>
          )}

          {/* Recharts エリアチャート */}
          <div className="w-full h-[300px] sm:h-[360px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={chartPoints}
                margin={{ top: 24, right: 16, left: -10, bottom: 4 }}
              >
                <defs>
                  <linearGradient id="histPromoGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={isDark ? 0.34 : 0.28} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="histDemoGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f43f5e" stopOpacity={isDark ? 0.32 : 0.25} />
                    <stop offset="95%" stopColor="#f43f5e" stopOpacity={0.02} />
                  </linearGradient>
                </defs>

                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={isDark ? '#1e293b' : '#e2e8f0'}
                />

                <XAxis
                  dataKey="gameIndex"
                  type="number"
                  domain={['dataMin', 'dataMax']}
                  allowDecimals={false}
                  stroke={isDark ? '#64748b' : '#94a3b8'}
                  tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#64748b' }}
                  tickFormatter={(v) => (v === 0 ? '初期' : `#${v}`)}
                />

                <YAxis
                  domain={[0, 100]}
                  ticks={[0, 25, 50, 75, 100]}
                  stroke={isDark ? '#64748b' : '#94a3b8'}
                  tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#64748b' }}
                  tickFormatter={(v) => `${v}%`}
                />

                {/* 段位ごとの背景エリア */}
                {showDanBg &&
                  viewBands.map((band, idx) => {
                    const style = getRankBgStyle(band.rank, isDark);
                    return (
                      <ReferenceArea
                        key={`hist-band-${idx}-${band.rank}-${band.startGameIndex}`}
                        x1={band.startGameIndex}
                        x2={band.endGameIndex}
                        y1={0}
                        y2={100}
                        fill={style.fill}
                        fillOpacity={style.fillOpacity}
                        ifOverflow="hidden"
                      />
                    );
                  })}

                {/* 50% 基準線 */}
                <ReferenceLine
                  y={50}
                  stroke={isDark ? '#64748b' : '#94a3b8'}
                  strokeDasharray="4 4"
                  strokeOpacity={0.65}
                />

                {/* 昇段・降段タイミングの縦ライン */}
                {viewRankChanges.map((rc) => {
                  const isUp = rc.rankChangeType === 'up';
                  const showLabel = labeledChangeIndices.has(rc.gameIndex);
                  return (
                    <ReferenceLine
                      key={`hist-rc-${rc.gameIndex}`}
                      x={rc.gameIndex}
                      stroke={isUp ? '#f59e0b' : '#f43f5e'}
                      strokeWidth={1.5}
                      strokeDasharray="3 3"
                      strokeOpacity={0.85}
                      label={
                        showLabel
                          ? (labelProps: {
                              viewBox?: { x: number; y: number; width: number; height: number };
                            }) => (
                              <RankChangeBadgeLabel
                                viewBox={labelProps.viewBox}
                                rank={rc.rank}
                                isUp={isUp}
                                isDark={isDark}
                              />
                            )
                          : undefined
                      }
                    />
                  );
                })}

                <Tooltip
                  content={<HistoryTooltip isDark={isDark} horizonLabel={horizonLabel} />}
                />

                {/* 昇段確率 */}
                <Area
                  type="monotone"
                  dataKey="promoteProb"
                  name="昇段確率"
                  stroke="#10b981"
                  strokeWidth={2.2}
                  fill="url(#histPromoGrad)"
                  dot={
                    showDots
                      ? {
                          r: 2.5,
                          fill: isDark ? '#0f172a' : '#ffffff',
                          stroke: '#10b981',
                          strokeWidth: 1.5,
                        }
                      : false
                  }
                  activeDot={{ r: 4.5, fill: '#10b981', stroke: '#ffffff', strokeWidth: 2 }}
                  isAnimationActive={false}
                />

                {/* 降段確率 */}
                {!summary.isOnlyGou1 && (
                  <Area
                    type="monotone"
                    dataKey="demoteProb"
                    name="降段確率"
                    stroke="#f43f5e"
                    strokeWidth={2.2}
                    fill="url(#histDemoGrad)"
                    dot={
                      showDots
                        ? {
                            r: 2.5,
                            fill: isDark ? '#0f172a' : '#ffffff',
                            stroke: '#f43f5e',
                            strokeWidth: 1.5,
                          }
                        : false
                    }
                    activeDot={{ r: 4.5, fill: '#f43f5e', stroke: '#ffffff', strokeWidth: 2 }}
                    isAnimationActive={false}
                  />
                )}
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* フッター凡例 & 注記 */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-200/80 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-emerald-500 inline-block" />
                昇段確率
              </span>
              {!summary.isOnlyGou1 && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-rose-500 inline-block" />
                  降段確率
                </span>
              )}
              {viewRankChanges.length > 0 && (
                <span className="inline-flex items-center gap-1">
                  <span className="text-amber-500 font-bold">▲</span>昇段 /{' '}
                  <span className="text-rose-500 font-bold">▼</span>降段
                </span>
              )}
              {showDanBg && visibleRanks.length > 0 && (
                <span className="inline-flex flex-wrap items-center gap-1.5 pl-2 border-l border-slate-300/80 dark:border-slate-700">
                  <span className="text-slate-400 dark:text-slate-500">背景:</span>
                  {visibleRanks.map((rank) => {
                    const style = getRankBgStyle(rank, isDark);
                    return (
                      <span key={rank} className="inline-flex items-center gap-1">
                        <span
                          className="w-2.5 h-2.5 rounded-sm inline-block border"
                          style={{
                            backgroundColor: style.swatch,
                            borderColor: style.badgeBorder,
                          }}
                        />
                        <span>{rank}</span>
                      </span>
                    );
                  })}
                </span>
              )}
            </div>
            <div className="text-[10.5px] text-slate-400 dark:text-slate-500">
              {fullHistory.usedJadeFallbackForGou && (
                <span>※雀豪区間は玉の間配点で算出</span>
              )}
              {effectiveMode === 'rolling' && (
                <span className={fullHistory.usedJadeFallbackForGou ? ' ml-2' : ''}>
                  ※対象{MIN_ROLLING_HISTORY_GAMES}戦到達以降をプロット
                </span>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
});

export default DanProbHistoryChart;
