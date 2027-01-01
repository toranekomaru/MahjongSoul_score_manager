import type { GameRecord, RankTier, Room, Rule } from '../types';
import {
  accumulateStableRank,
  computeStableRankLevel,
  getRankPoint,
  isRoomAllowedForRank,
  rankConfig,
  rankOrder,
} from './mahjongLogic';

export type SimBasis = 'all' | 'recent100' | 'recent300' | 'recent500' | 'custom';
export type SimScope = 'matched' | 'allTables';
export type ScoreBonusMode = 'actual' | 'none';
export type RankRates = [number, number, number, number];
export type RankCounts = [number, number, number, number];
export type RankDeltas = [number, number, number, number];

export const DEFAULT_SCORE_BONUSES: RankDeltas = [15, 5, -5, -15];

export interface SimStatsSummary {
  count: number;
  ranks: RankCounts;
  rates: RankRates;
  avgRank: number | null;
  avgScoreBonuses: RankDeltas;
  exactAvgScoreBonuses: RankDeltas;
  stableRankLevelWithBonus: number | null;
  stableRankLevelNoBonus: number | null;
  hasBonusData: [boolean, boolean, boolean, boolean];
  hasRecords: boolean;
}

export interface StableRankDetail {
  tableLabel: string;
  sourceLabel: string;
  bonusLabel: string;
  levelLabel: string;
  note?: string;
}

export interface BoundaryInfo {
  rankTier: RankTier;
  point: number;
  initialPt: number;
  promotionPt: number;
  nextRank: RankTier | null;
  prevRank: RankTier | null;
  isMaxRank: boolean;
  isMinRank: boolean;
  progressPct: number;
  pointsToPromote: number;
  pointsToDemote: number | null;
  rankDeltas: RankDeltas;
  topToPromote: number | null;
  secondToPromote: number | null;
  lastToDemote: number | null;
  survivableLasts: number | null;
  isPromoteNextTop: boolean;
  isPromoteNextSecond: boolean;
  isDemoteNextLast: boolean;
  previewTopPt: number;
  previewLastPt: number;
}

export interface BreakevenInfo {
  evPt: number;
  evPer100: number;
  maxLastRate: number | null;
  minTopRate: number | null;
}

export interface DpSeriesPoint {
  game: number;
  promoteProb: number; // 0..100
  demoteProb: number; // 0..100
  stayProb: number; // 0..100
}

export interface DpCheckpoint {
  games: number;
  promoteProb: number; // 0..100
  demoteProb: number; // 0..100
  stayProb: number; // 0..100
}

export interface DpSimulationResult {
  promoteProb: number; // 0..1
  demoteProb: number; // 0..1
  stayProb: number; // 0..1
  settledPromoteRatio: number | null; // 0..1
  expectedGamesAny: number | null;
  expectedGamesIfPromote: number | null;
  expectedGamesIfDemote: number | null;
  maxSimulatedGames: number;
  step: number;
  series: DpSeriesPoint[];
  checkpoints: DpCheckpoint[];
  converged: boolean;
}

export function getNextRankSafe(rank: RankTier): RankTier | null {
  const idx = rankOrder.indexOf(rank);
  return idx >= 0 && idx < rankOrder.length - 1 ? rankOrder[idx + 1] : null;
}

export function getPrevRankSafe(rank: RankTier): RankTier | null {
  const idx = rankOrder.indexOf(rank);
  return idx > 0 ? rankOrder[idx - 1] : null;
}

export function isValidRoomForRank(room: Room, rank: RankTier): boolean {
  return isRoomAllowedForRank(room, '東南', rank);
}

export function getDefaultRoomAndRule(
  records: GameRecord[],
  currentRank: RankTier
): { room: Room; rule: Rule } {
  const canThrone = isValidRoomForRank('王座の間', currentRank);
  for (let i = records.length - 1; i >= 0; i--) {
    const r = records[i];
    if (r.room === '王座の間' && !canThrone) continue;
    return { room: r.room, rule: r.rule };
  }
  return { room: canThrone ? '王座の間' : '玉の間', rule: '東南' };
}

export function normalizeRates(rates: RankRates): RankRates {
  const cleaned = rates.map((v) => (Number.isFinite(v) && v > 0 ? v : 0)) as RankRates;
  const sum = cleaned[0] + cleaned[1] + cleaned[2] + cleaned[3];
  if (sum <= 0) return [0.25, 0.25, 0.25, 0.25];
  return [cleaned[0] / sum, cleaned[1] / sum, cleaned[2] / sum, cleaned[3] / sum];
}

export function getBaseRankDeltas(room: Room, rule: Rule, rankTier: RankTier): RankDeltas {
  return [
    getRankPoint(room, rule, rankTier, 1),
    getRankPoint(room, rule, rankTier, 2),
    getRankPoint(room, rule, rankTier, 3),
    getRankPoint(room, rule, rankTier, 4),
  ];
}

export function getEffectiveDeltas(
  room: Room,
  rule: Rule,
  rankTier: RankTier,
  scoreBonusMode: ScoreBonusMode,
  scoreBonuses: RankDeltas
): RankDeltas {
  const base = getBaseRankDeltas(room, rule, rankTier);
  if (scoreBonusMode === 'none') return base;
  return [
    Math.round(base[0] + scoreBonuses[0]),
    Math.round(base[1] + scoreBonuses[1]),
    Math.round(base[2] + scoreBonuses[2]),
    Math.round(base[3] + scoreBonuses[3]),
  ];
}

export function summarizeRecordsForSim(
  records: GameRecord[],
  room: Room,
  rule: Rule,
  basis: Exclude<SimBasis, 'custom'>,
  scope: SimScope
): SimStatsSummary {
  const scoped =
    scope === 'matched'
      ? records.filter((r) => r.room === room && r.rule === rule)
      : records;

  const limit =
    basis === 'recent100'
      ? 100
      : basis === 'recent300'
      ? 300
      : basis === 'recent500'
      ? 500
      : null;
  const target = limit !== null ? scoped.slice(-limit) : scoped;
  const count = target.length;

  if (count === 0) {
    return {
      count: 0,
      ranks: [0, 0, 0, 0],
      rates: [0.25, 0.25, 0.25, 0.25],
      avgRank: null,
      avgScoreBonuses: [...DEFAULT_SCORE_BONUSES] as RankDeltas,
      exactAvgScoreBonuses: [...DEFAULT_SCORE_BONUSES] as RankDeltas,
      stableRankLevelWithBonus: null,
      stableRankLevelNoBonus: null,
      hasBonusData: [false, false, false, false],
      hasRecords: false,
    };
  }

  const ranks: RankCounts = [0, 0, 0, 0];
  const bonusSums = [0, 0, 0, 0];
  const sdAccWithBonus = { sdNum: 0, sdDen: 0 };
  const sdAccNoBonus = { sdNum: 0, sdDen: 0 };
  let rankSum = 0;

  for (const r of target) {
    rankSum += r.rank;
    const idx = r.rank - 1;
    if (idx >= 0 && idx < 4) {
      ranks[idx] += 1;
      bonusSums[idx] += Math.ceil((r.finalScore - 25000) / 1000);
    }
    accumulateStableRank(sdAccWithBonus, r.room, r.rule, r.rank, r.finalScore, true);
    accumulateStableRank(sdAccNoBonus, r.room, r.rule, r.rank, r.finalScore, false);
  }

  const rates: RankRates = [
    ranks[0] / count,
    ranks[1] / count,
    ranks[2] / count,
    ranks[3] / count,
  ];
  const hasBonusData: [boolean, boolean, boolean, boolean] = [
    ranks[0] > 0,
    ranks[1] > 0,
    ranks[2] > 0,
    ranks[3] > 0,
  ];
  const exactAvgScoreBonuses: RankDeltas = [
    ranks[0] > 0 ? bonusSums[0] / ranks[0] : DEFAULT_SCORE_BONUSES[0],
    ranks[1] > 0 ? bonusSums[1] / ranks[1] : DEFAULT_SCORE_BONUSES[1],
    ranks[2] > 0 ? bonusSums[2] / ranks[2] : DEFAULT_SCORE_BONUSES[2],
    ranks[3] > 0 ? bonusSums[3] / ranks[3] : DEFAULT_SCORE_BONUSES[3],
  ];
  const avgScoreBonuses: RankDeltas = [
    Math.round(exactAvgScoreBonuses[0]),
    Math.round(exactAvgScoreBonuses[1]),
    Math.round(exactAvgScoreBonuses[2]),
    Math.round(exactAvgScoreBonuses[3]),
  ];

  return {
    count,
    ranks,
    rates,
    avgRank: rankSum / count,
    avgScoreBonuses,
    exactAvgScoreBonuses,
    stableRankLevelWithBonus: computeStableRankLevel(sdAccWithBonus.sdNum, sdAccWithBonus.sdDen),
    stableRankLevelNoBonus: computeStableRankLevel(sdAccNoBonus.sdNum, sdAccNoBonus.sdDen),
    hasBonusData,
    hasRecords: true,
  };
}

export function calcBoundaryInfo(
  rankTier: RankTier,
  point: number,
  deltas: RankDeltas
): BoundaryInfo {
  const cfg = rankConfig[rankTier];
  const promotionPt = cfg.promotion;
  const initialPt = cfg.initial;
  const nextRank = getNextRankSafe(rankTier);
  const prevRank = getPrevRankSafe(rankTier);
  const isMaxRank = nextRank === null;
  const isMinRank = prevRank === null;
  const progressPct = Math.max(0, Math.min(100, (point / promotionPt) * 100));
  const pointsToPromote = Math.max(0, promotionPt - point);
  const pointsToDemote = isMinRank ? null : Math.max(0, point) + 1;

  const [d1, d2, , d4] = deltas;
  const previewTopPt = Math.min(promotionPt, Math.max(0, point + d1));
  const previewLastPt = Math.max(0, point + d4);

  const topToPromote =
    d1 > 0 ? (point >= promotionPt ? 0 : Math.ceil((promotionPt - point) / d1)) : null;
  const secondToPromote =
    d2 > 0 ? (point >= promotionPt ? 0 : Math.ceil((promotionPt - point) / d2)) : null;
  const isPromoteNextTop = d1 > 0 && point + d1 >= promotionPt && !(isMaxRank && point >= promotionPt);
  const isPromoteNextSecond =
    d2 > 0 && point + d2 >= promotionPt && !(isMaxRank && point >= promotionPt);

  let lastToDemote: number | null = null;
  let survivableLasts: number | null = null;
  let isDemoteNextLast = false;

  if (!isMinRank && d4 < 0) {
    const loss = Math.abs(d4);
    lastToDemote = Math.floor(Math.max(0, point) / loss) + 1;
    survivableLasts = Math.max(0, lastToDemote - 1);
    isDemoteNextLast = point + d4 < 0;
  }

  return {
    rankTier,
    point,
    initialPt,
    promotionPt,
    nextRank,
    prevRank,
    isMaxRank,
    isMinRank,
    progressPct,
    pointsToPromote,
    pointsToDemote,
    rankDeltas: deltas,
    topToPromote,
    secondToPromote,
    lastToDemote,
    survivableLasts,
    isPromoteNextTop,
    isPromoteNextSecond,
    isDemoteNextLast,
    previewTopPt,
    previewLastPt,
  };
}

export function calcBreakeven(deltas: RankDeltas, rates: RankRates): BreakevenInfo {
  const r = normalizeRates(rates);
  const evPt = r[0] * deltas[0] + r[1] * deltas[1] + r[2] * deltas[2] + r[3] * deltas[3];

  let maxLastRate: number | null = null;
  const nonLastSum = r[0] + r[1] + r[2];
  if (nonLastSum > 1e-9 && deltas[3] < 0) {
    const nonLastEv =
      (r[0] / nonLastSum) * deltas[0] +
      (r[1] / nonLastSum) * deltas[1] +
      (r[2] / nonLastSum) * deltas[2];
    if (nonLastEv <= 0) {
      maxLastRate = 0;
    } else {
      maxLastRate = Math.max(0, Math.min(1, nonLastEv / (nonLastEv - deltas[3])));
    }
  }

  let minTopRate: number | null = null;
  const nonTopSum = r[1] + r[2] + r[3];
  if (nonTopSum > 1e-9 && deltas[0] > 0) {
    const nonTopEv =
      (r[1] / nonTopSum) * deltas[1] +
      (r[2] / nonTopSum) * deltas[2] +
      (r[3] / nonTopSum) * deltas[3];
    if (nonTopEv >= 0) {
      minTopRate = 0;
    } else {
      const needed = -nonTopEv / (deltas[0] - nonTopEv);
      minTopRate = needed <= 1 ? Math.max(0, needed) : null;
    }
  }

  return {
    evPt,
    evPer100: evPt * 100,
    maxLastRate,
    minTopRate,
  };
}

/**
 * 1段位内のポイント推移をマルコフ連鎖の時間発展（Float64Array）で厳密計算
 * - 非5倍数Ptを含む場合は自動で step=1 にフォールバック
 * - 雀豪1は降段なし（0pt下限ストップ）
 * - 雀聖3は 9000pt 到達（魂天到達）を昇段吸収状態として扱う
 */
export function runRankDpSimulation(params: {
  rankTier: RankTier;
  point: number;
  deltas: RankDeltas;
  rates: RankRates;
  maxGames?: number;
  chartMaxGames?: number;
}): DpSimulationResult {
  const { rankTier, point, deltas, maxGames = 1500, chartMaxGames = 500 } = params;
  const r = normalizeRates(params.rates);
  const promotionPt = rankConfig[rankTier].promotion;
  const isMinRank = rankTier === '雀豪1';

  const checkpointTargets = [50, 100, 300, 500, 1000].filter((g) => g <= maxGames);

  if (point >= promotionPt) {
    const checkpoints = checkpointTargets.map((games) => ({
      games,
      promoteProb: 100,
      demoteProb: 0,
      stayProb: 0,
    }));
    const series: DpSeriesPoint[] = [{ game: 0, promoteProb: 100, demoteProb: 0, stayProb: 0 }];
    for (let g = 10; g <= chartMaxGames; g += 10) {
      series.push({ game: g, promoteProb: 100, demoteProb: 0, stayProb: 0 });
    }
    return {
      promoteProb: 1,
      demoteProb: 0,
      stayProb: 0,
      settledPromoteRatio: 1,
      expectedGamesAny: 0,
      expectedGamesIfPromote: 0,
      expectedGamesIfDemote: null,
      maxSimulatedGames: 0,
      step: 5,
      series,
      checkpoints,
      converged: true,
    };
  }

  const roundedPt = Math.round(point);
  const allMultipleOf5 =
    roundedPt % 5 === 0 &&
    promotionPt % 5 === 0 &&
    deltas.every((d) => Math.round(d) % 5 === 0);
  const step = allMultipleOf5 ? 5 : 1;
  const numStates = Math.floor(promotionPt / step);
  const startPt = Math.max(0, Math.min(promotionPt - 1, roundedPt));
  const startIdx = Math.floor(startPt / step);
  const stepDeltas = deltas.map((d) => Math.round(d / step)) as RankDeltas;

  const transitions: Array<{ shift: number; prob: number }> = [];
  for (let i = 0; i < 4; i++) {
    if (r[i] > 0) transitions.push({ shift: stepDeltas[i], prob: r[i] });
  }

  let cur = new Float64Array(numStates);
  let nxt = new Float64Array(numStates);
  cur[startIdx] = 1.0;

  let activeMin = startIdx;
  let activeMax = startIdx;

  let promoProb = 0;
  let demoProb = 0;
  let expectedPromoteSum = 0;
  let expectedDemoteSum = 0;
  let expectedAnySum = 0;

  const checkpointMap = new Map<number, DpCheckpoint>();
  const series: DpSeriesPoint[] = [{ game: 0, promoteProb: 0, demoteProb: 0, stayProb: 100 }];

  // step=1 でも 1000戦後チェックポイントまで厳密に計算
  const effectiveMaxGames = step === 5 ? maxGames : Math.min(maxGames, 1000);
  let lastSimulatedGame = 0;
  let converged = false;

  for (let g = 1; g <= effectiveMaxGames; g++) {
    let nextActiveMin = numStates;
    let nextActiveMax = -1;
    let newPromo = 0;
    let newDemo = 0;

    nxt.fill(0);

    for (let idx = activeMin; idx <= activeMax; idx++) {
      const p = cur[idx];
      if (p < 1e-13) continue;

      for (let t = 0; t < transitions.length; t++) {
        const dest = idx + transitions[t].shift;
        const mass = p * transitions[t].prob;
        if (dest >= numStates) {
          newPromo += mass;
        } else if (dest < 0) {
          if (isMinRank) {
            nxt[0] += mass;
            if (0 < nextActiveMin) nextActiveMin = 0;
            if (0 > nextActiveMax) nextActiveMax = 0;
          } else {
            newDemo += mass;
          }
        } else {
          nxt[dest] += mass;
          if (dest < nextActiveMin) nextActiveMin = dest;
          if (dest > nextActiveMax) nextActiveMax = dest;
        }
      }
    }

    promoProb += newPromo;
    demoProb += newDemo;
    expectedPromoteSum += g * newPromo;
    expectedDemoteSum += g * newDemo;
    expectedAnySum += g * (newPromo + newDemo);

    const stayProb = Math.max(0, 1 - promoProb - demoProb);
    lastSimulatedGame = g;

    if (checkpointTargets.includes(g)) {
      checkpointMap.set(g, {
        games: g,
        promoteProb: Math.round(promoProb * 1000) / 10,
        demoteProb: Math.round(demoProb * 1000) / 10,
        stayProb: Math.round(stayProb * 1000) / 10,
      });
    }

    if (g <= chartMaxGames && (g % 10 === 0 || g === chartMaxGames)) {
      series.push({
        game: g,
        promoteProb: Math.round(promoProb * 1000) / 10,
        demoteProb: Math.round(demoProb * 1000) / 10,
        stayProb: Math.round(stayProb * 1000) / 10,
      });
    }

    const tmp = cur;
    cur = nxt;
    nxt = tmp;

    if (nextActiveMax < nextActiveMin || stayProb < 0.0005) {
      converged = true;
      for (const cg of checkpointTargets) {
        if (!checkpointMap.has(cg)) {
          checkpointMap.set(cg, {
            games: cg,
            promoteProb: Math.round(promoProb * 1000) / 10,
            demoteProb: Math.round(demoProb * 1000) / 10,
            stayProb: Math.round(stayProb * 1000) / 10,
          });
        }
      }
      const nextStepTen = g % 10 === 0 ? g + 10 : g + (10 - (g % 10));
      for (let sg = nextStepTen; sg <= chartMaxGames; sg += 10) {
        series.push({
          game: sg,
          promoteProb: Math.round(promoProb * 1000) / 10,
          demoteProb: Math.round(demoProb * 1000) / 10,
          stayProb: Math.round(stayProb * 1000) / 10,
        });
      }
      break;
    }

    activeMin = nextActiveMin;
    activeMax = nextActiveMax;
  }

  const finalStay = Math.max(0, 1 - promoProb - demoProb);
  const settledSum = promoProb + demoProb;
  const settledPromoteRatio = settledSum >= 0.01 ? promoProb / settledSum : null;

  const checkpoints = checkpointTargets
    .map((g) => checkpointMap.get(g))
    .filter((c): c is DpCheckpoint => Boolean(c));

  return {
    promoteProb: promoProb,
    demoteProb: demoProb,
    stayProb: finalStay,
    settledPromoteRatio,
    expectedGamesAny: settledSum >= 0.05 ? expectedAnySum / settledSum : null,
    expectedGamesIfPromote: promoProb >= 0.01 ? expectedPromoteSum / promoProb : null,
    expectedGamesIfDemote: demoProb >= 0.01 ? expectedDemoteSum / demoProb : null,
    maxSimulatedGames: lastSimulatedGame,
    step,
    series,
    checkpoints,
    converged,
  };
}
// ============================================================================
// 過去の対局履歴に沿った昇段・降段確率の履歴推移計算
// ============================================================================

export type HistoryProbMode = 'fixed' | 'rolling';
export type HistoryHorizon = 'final' | 300 | 100;

export interface ProbTriple {
  promoteProb: number; // 0..100 (小数第1位)
  demoteProb: number; // 0..100 (小数第1位)
  stayProb: number; // 0..100 (小数第1位)
}

export interface RankBackwardDpTable {
  rankTier: RankTier;
  promotionPt: number;
  step: number;
  numStates: number;
  final: { p: Float64Array; d: Float64Array };
  g300: { p: Float64Array; d: Float64Array };
  g100: { p: Float64Array; d: Float64Array };
}

export interface ProbHistoryPoint {
  /** X軸: 0=初期設定, 1..N=対局通番 */
  gameIndex: number;
  date: string;
  shortDate: string;
  rank: RankTier;
  pt: number;
  promotionPt: number;
  gameRank: 1 | 2 | 3 | 4 | null;
  pointChanged: number | null;
  room: Room | null;
  rule: Rule | null;
  rankChangeType: 'up' | 'down' | null;
  promoteProb: number; // 0..100
  demoteProb: number; // 0..100
  stayProb: number; // 0..100
  promoteDelta: number | null;
  demoteDelta: number | null;
  sampleCount?: number;
  sampleAvgRank?: number | null;
}

export interface RankHistoryBand {
  rank: RankTier;
  startGameIndex: number;
  endGameIndex: number;
}

export interface ProbHistoryResult {
  points: ProbHistoryPoint[];
  bands: RankHistoryBand[];
  rankChanges: ProbHistoryPoint[];
  hasDemotableRank: boolean;
  usedJadeFallbackForGou: boolean;
  totalRecords: number;
  sampled: boolean;
  minRollingGames: number;
}

export const MIN_ROLLING_HISTORY_GAMES = 10;

function roundProb1(prob01: number): number {
  return Math.max(0, Math.min(100, Math.round(prob01 * 1000) / 10));
}

function toProbTriple(promo01: number, demo01: number): ProbTriple {
  const promoteProb = roundProb1(promo01);
  const demoteProb = roundProb1(demo01);
  const stayProb = Math.max(0, Math.round((100 - promoteProb - demoteProb) * 10) / 10);
  return { promoteProb, demoteProb, stayProb };
}

function formatShortDate(date: string): string {
  const parts = date.split('-');
  if (parts.length === 3) {
    return `${Number(parts[1])}/${Number(parts[2])}`;
  }
  return date;
}

/**
 * 1段位内の全ポイント (0 .. promotionPt - 1) に対する昇段・降段確率を
 * 後ろ向きマルコフ連鎖DP（Float64Array）で一括計算する。
 * - runRankDpSimulation と数学的に同一のモデル・ステップ幅・最大戦数で一致
 * - 1回の反復で 100戦以内 / 300戦以内 / 最終決着 の3スナップショットを取得
 */
export function solveRankBackwardDpTable(params: {
  rankTier: RankTier;
  deltas: RankDeltas;
  rates: RankRates;
  maxGames?: number;
}): RankBackwardDpTable {
  const { rankTier, deltas, maxGames = 1500 } = params;
  const r = normalizeRates(params.rates);
  const promotionPt = rankConfig[rankTier].promotion;
  const isMinRank = rankTier === '雀豪1';

  const allMultipleOf5 =
    promotionPt % 5 === 0 && deltas.every((d) => Math.round(d) % 5 === 0);
  const step = allMultipleOf5 ? 5 : 1;
  const numStates = Math.floor(promotionPt / step);
  const effectiveMaxGames = step === 5 ? maxGames : Math.min(maxGames, 1000);

  const s0 = Math.round(deltas[0] / step);
  const s1 = Math.round(deltas[1] / step);
  const s2 = Math.round(deltas[2] / step);
  const s3 = Math.round(deltas[3] / step);
  const r0 = r[0];
  const r1 = r[1];
  const r2 = r[2];
  const r3 = r[3];

  const minShift = Math.min(s0, s1, s2, s3);
  const maxShift = Math.max(s0, s1, s2, s3);
  const innerStart = Math.max(0, -minShift);
  const innerEnd = Math.min(numStates, numStates - maxShift);

  let pCur = new Float64Array(numStates);
  let pNxt = new Float64Array(numStates);
  let dCur = new Float64Array(numStates);
  let dNxt = new Float64Array(numStates);

  let snap100: { p: Float64Array; d: Float64Array } | null = null;
  let snap300: { p: Float64Array; d: Float64Array } | null = null;

  const evalBoundary = (idx: number) => {
    let pv = 0;
    let dv = 0;

    const d0 = idx + s0;
    if (d0 >= numStates) pv += r0;
    else if (d0 < 0) {
      if (isMinRank) pv += r0 * pCur[0];
      else dv += r0;
    } else {
      pv += r0 * pCur[d0];
      if (!isMinRank) dv += r0 * dCur[d0];
    }

    const d1 = idx + s1;
    if (d1 >= numStates) pv += r1;
    else if (d1 < 0) {
      if (isMinRank) pv += r1 * pCur[0];
      else dv += r1;
    } else {
      pv += r1 * pCur[d1];
      if (!isMinRank) dv += r1 * dCur[d1];
    }

    const d2 = idx + s2;
    if (d2 >= numStates) pv += r2;
    else if (d2 < 0) {
      if (isMinRank) pv += r2 * pCur[0];
      else dv += r2;
    } else {
      pv += r2 * pCur[d2];
      if (!isMinRank) dv += r2 * dCur[d2];
    }

    const d3 = idx + s3;
    if (d3 >= numStates) pv += r3;
    else if (d3 < 0) {
      if (isMinRank) pv += r3 * pCur[0];
      else dv += r3;
    } else {
      pv += r3 * pCur[d3];
      if (!isMinRank) dv += r3 * dCur[d3];
    }

    pNxt[idx] = pv;
    dNxt[idx] = dv;
  };

  for (let g = 1; g <= effectiveMaxGames; g++) {
    const lowLimit = Math.min(innerStart, numStates);
    for (let idx = 0; idx < lowLimit; idx++) evalBoundary(idx);

    if (isMinRank) {
      for (let idx = innerStart; idx < innerEnd; idx++) {
        pNxt[idx] =
          r0 * pCur[idx + s0] +
          r1 * pCur[idx + s1] +
          r2 * pCur[idx + s2] +
          r3 * pCur[idx + s3];
      }
    } else {
      for (let idx = innerStart; idx < innerEnd; idx++) {
        pNxt[idx] =
          r0 * pCur[idx + s0] +
          r1 * pCur[idx + s1] +
          r2 * pCur[idx + s2] +
          r3 * pCur[idx + s3];
        dNxt[idx] =
          r0 * dCur[idx + s0] +
          r1 * dCur[idx + s1] +
          r2 * dCur[idx + s2] +
          r3 * dCur[idx + s3];
      }
    }

    const highStart = Math.max(innerEnd, lowLimit);
    for (let idx = highStart; idx < numStates; idx++) evalBoundary(idx);

    const tp = pCur;
    pCur = pNxt;
    pNxt = tp;
    const td = dCur;
    dCur = dNxt;
    dNxt = td;

    if (g === 100) snap100 = { p: new Float64Array(pCur), d: new Float64Array(dCur) };
    if (g === 300) snap300 = { p: new Float64Array(pCur), d: new Float64Array(dCur) };

    if (g >= 300 && g % 20 === 0) {
      let maxDiff = 0;
      const sampleStep = Math.max(1, Math.floor(numStates / 64));
      for (let idx = 0; idx < numStates; idx += sampleStep) {
        const diff = Math.abs(pCur[idx] - pNxt[idx]) + Math.abs(dCur[idx] - dNxt[idx]);
        if (diff > maxDiff) maxDiff = diff;
      }
      if (maxDiff < 1e-6) break;
    }
  }

  const finalSnap = { p: pCur, d: dCur };
  return {
    rankTier,
    promotionPt,
    step,
    numStates,
    final: finalSnap,
    g300: snap300 ?? finalSnap,
    g100: snap100 ?? finalSnap,
  };
}

export function lookupBackwardDpProb(
  table: RankBackwardDpTable,
  horizon: HistoryHorizon,
  point: number
): ProbTriple {
  if (point >= table.promotionPt) {
    return { promoteProb: 100, demoteProb: 0, stayProb: 0 };
  }
  const snap =
    horizon === 100 ? table.g100 : horizon === 300 ? table.g300 : table.final;
  const clamped = Math.max(0, Math.min(table.promotionPt - 1, Math.round(point)));
  if (table.step === 1) {
    return toProbTriple(snap.p[clamped], snap.d[clamped]);
  }
  // step=5 のとき、非5倍数Ptは線形補間、5倍数Ptはそのまま参照
  const pos = clamped / table.step;
  const i0 = Math.floor(pos);
  const frac = pos - i0;
  if (frac === 0) {
    return toProbTriple(snap.p[i0], snap.d[i0]);
  }
  const p0 = i0 >= table.numStates ? 1 : snap.p[i0];
  const d0 = i0 >= table.numStates ? 0 : snap.d[i0];
  const i1 = i0 + 1;
  const p1 = i1 >= table.numStates ? 1 : snap.p[i1];
  const d1 = i1 >= table.numStates ? 0 : snap.d[i1];
  return toProbTriple(p0 * (1 - frac) + p1 * frac, d0 * (1 - frac) + d1 * frac);
}

/**
 * 期待値厳密保存の線形補間遷移（step=10）による高速前向きDP。
 * 当時実績モードで複数時点の異なる着順分布を高速評価する用途に使用。
 * 1回の計算で 100戦以内 / 300戦以内 / 最終決着 の3スナップショットを返す。
 */
function runFastForwardEvDp(params: {
  rankTier: RankTier;
  point: number;
  deltas: RankDeltas;
  rates: RankRates;
  maxGames?: number;
}): { final: ProbTriple; g300: ProbTriple; g100: ProbTriple } {
  const { rankTier, point, deltas, maxGames = 800 } = params;
  const r = normalizeRates(params.rates);
  const promotionPt = rankConfig[rankTier].promotion;
  const isMinRank = rankTier === '雀豪1';

  if (point >= promotionPt) {
    const done: ProbTriple = { promoteProb: 100, demoteProb: 0, stayProb: 0 };
    return { final: done, g300: done, g100: done };
  }

  const step = 10;
  const numStates = Math.floor(promotionPt / step);

  // 期待値を厳密保存する 2点線形補間遷移を構築
  const transMap = new Map<number, number>();
  for (let i = 0; i < 4; i++) {
    if (r[i] <= 0) continue;
    const d = Math.round(deltas[i]);
    const q = Math.floor(d / step);
    const frac = (d - q * step) / step;
    if (frac === 0) {
      transMap.set(q, (transMap.get(q) ?? 0) + r[i]);
    } else {
      transMap.set(q, (transMap.get(q) ?? 0) + r[i] * (1 - frac));
      transMap.set(q + 1, (transMap.get(q + 1) ?? 0) + r[i] * frac);
    }
  }
  const tLen = transMap.size;
  const shifts = new Int32Array(tLen);
  const probs = new Float64Array(tLen);
  let tIdx = 0;
  let minShift = 0;
  let maxShift = 0;
  transMap.forEach((prob, shift) => {
    shifts[tIdx] = shift;
    probs[tIdx] = prob;
    if (shift < minShift) minShift = shift;
    if (shift > maxShift) maxShift = shift;
    tIdx++;
  });

  let cur = new Float64Array(numStates);
  let nxt = new Float64Array(numStates);

  const clampedPt = Math.max(0, Math.min(promotionPt - 1, Math.round(point)));
  const pos = clampedPt / step;
  const i0 = Math.floor(pos);
  const frac0 = pos - i0;
  let activeMin = i0;
  let activeMax = i0;

  let promoProb = 0;
  let demoProb = 0;

  if (frac0 === 0 || i0 + 1 >= numStates) {
    cur[Math.min(numStates - 1, i0)] = 1 - (i0 + 1 >= numStates ? frac0 : 0);
    if (i0 + 1 >= numStates) promoProb += frac0;
  } else {
    cur[i0] = 1 - frac0;
    cur[i0 + 1] = frac0;
    activeMax = i0 + 1;
  }

  let snap100: ProbTriple | null = null;
  let snap300: ProbTriple | null = null;

  for (let g = 1; g <= maxGames; g++) {
    let nextActiveMin = numStates;
    let nextActiveMax = -1;
    let newPromo = 0;
    let newDemo = 0;

    // 実際に書き込みうる範囲だけゼロクリア
    const clearStart = Math.max(0, activeMin + minShift);
    const clearEnd = Math.min(numStates, activeMax + maxShift + 1);
    nxt.fill(0, clearStart, clearEnd);

    for (let idx = activeMin; idx <= activeMax; idx++) {
      const p = cur[idx];
      if (p < 1e-9) continue;

      for (let t = 0; t < tLen; t++) {
        const dest = idx + shifts[t];
        const mass = p * probs[t];
        if (dest >= numStates) {
          newPromo += mass;
        } else if (dest < 0) {
          if (isMinRank) {
            nxt[0] += mass;
            if (0 < nextActiveMin) nextActiveMin = 0;
            if (0 > nextActiveMax) nextActiveMax = 0;
          } else {
            newDemo += mass;
          }
        } else {
          nxt[dest] += mass;
          if (dest < nextActiveMin) nextActiveMin = dest;
          if (dest > nextActiveMax) nextActiveMax = dest;
        }
      }
    }

    promoProb += newPromo;
    demoProb += newDemo;

    if (g === 100) snap100 = toProbTriple(promoProb, demoProb);
    if (g === 300) snap300 = toProbTriple(promoProb, demoProb);

    const tmp = cur;
    cur = nxt;
    nxt = tmp;

    const stay = Math.max(0, 1 - promoProb - demoProb);
    if (nextActiveMax < nextActiveMin || stay < 0.002) {
      break;
    }
    activeMin = nextActiveMin;
    activeMax = nextActiveMax;
  }

  const finalTriple = toProbTriple(promoProb, demoProb);
  return {
    final: finalTriple,
    g300: snap300 ?? finalTriple,
    g100: snap100 ?? finalTriple,
  };
}

function getRoomForHistoricalRank(selectedRoom: Room, rankTier: RankTier): {
  room: Room;
  usedFallback: boolean;
} {
  if (selectedRoom === '王座の間' && !isValidRoomForRank('王座の間', rankTier)) {
    return { room: '玉の間', usedFallback: true };
  }
  return { room: selectedRoom, usedFallback: false };
}

function buildRankBandsFromPoints(points: ProbHistoryPoint[]): RankHistoryBand[] {
  if (points.length === 0) return [];
  const bands: RankHistoryBand[] = [];
  let cur: RankHistoryBand = {
    rank: points[0].rank,
    startGameIndex: points[0].gameIndex,
    endGameIndex: points[0].gameIndex,
  };
  for (let i = 1; i < points.length; i++) {
    const pt = points[i];
    if (pt.rank !== cur.rank) {
      // 隣接する帯同士を隙間なく接続するため境界点まで広げる
      cur.endGameIndex = pt.gameIndex;
      bands.push(cur);
      cur = {
        rank: pt.rank,
        startGameIndex: pt.gameIndex,
        endGameIndex: pt.gameIndex,
      };
    } else {
      cur.endGameIndex = pt.gameIndex;
    }
  }
  bands.push(cur);
  return bands;
}

/**
 * 現在設定の着順分布・素点補正に対する段位別後ろ向きDPテーブルを一括構築する。
 * ホライゾン切替や表示期間切替時はこのキャッシュを再利用して O(N) で即座に描画できる。
 */
export function buildFixedRankDpTables(params: {
  ranksInHistory: RankTier[];
  room: Room;
  rule: Rule;
  scoreBonusMode: ScoreBonusMode;
  rates: RankRates;
  scoreBonuses: RankDeltas;
}): {
  tables: Map<RankTier, RankBackwardDpTable>;
  usedJadeFallbackForGou: boolean;
} {
  const { ranksInHistory, room, rule, scoreBonusMode, rates, scoreBonuses } = params;
  const tables = new Map<RankTier, RankBackwardDpTable>();
  let usedJadeFallbackForGou = false;

  for (const rankTier of ranksInHistory) {
    if (tables.has(rankTier)) continue;
    const { room: roomForRank, usedFallback } = getRoomForHistoricalRank(room, rankTier);
    if (usedFallback) usedJadeFallbackForGou = true;
    const deltas = getEffectiveDeltas(roomForRank, rule, rankTier, scoreBonusMode, scoreBonuses);
    tables.set(
      rankTier,
      solveRankBackwardDpTable({
        rankTier,
        deltas,
        rates,
        maxGames: 1500,
      })
    );
  }

  return { tables, usedJadeFallbackForGou };
}

/**
 * 固定分布モード（現在設定ベース）の確率履歴推移を構築
 */
export function buildFixedProbHistory(params: {
  records: GameRecord[];
  initialRank: RankTier;
  initialPt: number;
  tables: Map<RankTier, RankBackwardDpTable>;
  horizon: HistoryHorizon;
  usedJadeFallbackForGou: boolean;
}): ProbHistoryResult {
  const { records, initialRank, initialPt, tables, horizon, usedJadeFallbackForGou } = params;

  if (records.length === 0) {
    return {
      points: [],
      bands: [],
      rankChanges: [],
      hasDemotableRank: initialRank !== '雀豪1',
      usedJadeFallbackForGou,
      totalRecords: 0,
      sampled: false,
      minRollingGames: MIN_ROLLING_HISTORY_GAMES,
    };
  }

  const points: ProbHistoryPoint[] = [];
  const initTable = tables.get(initialRank);
  const initProb: ProbTriple = initTable
    ? lookupBackwardDpProb(initTable, horizon, initialPt)
    : { promoteProb: 0, demoteProb: 0, stayProb: 100 };

  points.push({
    gameIndex: 0,
    date: '初期設定',
    shortDate: '初期',
    rank: initialRank,
    pt: initialPt,
    promotionPt: rankConfig[initialRank].promotion,
    gameRank: null,
    pointChanged: null,
    room: null,
    rule: null,
    rankChangeType: null,
    promoteProb: initProb.promoteProb,
    demoteProb: initProb.demoteProb,
    stayProb: initProb.stayProb,
    promoteDelta: null,
    demoteDelta: null,
  });

  let prevRank: RankTier = initialRank;
  let prevPromo = initProb.promoteProb;
  let prevDemo = initProb.demoteProb;
  let hasDemotableRank = initialRank !== '雀豪1';

  for (let i = 0; i < records.length; i++) {
    const r = records[i];
    const rank = r.endRank;
    if (rank !== '雀豪1') hasDemotableRank = true;
    let rankChangeType: 'up' | 'down' | null = null;
    if (rank !== prevRank) {
      rankChangeType =
        rankOrder.indexOf(rank) > rankOrder.indexOf(prevRank) ? 'up' : 'down';
    }
    const tbl = tables.get(rank);
    const prob: ProbTriple = tbl
      ? lookupBackwardDpProb(tbl, horizon, r.endRankPt)
      : { promoteProb: 0, demoteProb: 0, stayProb: 100 };

    const promoteDelta = Math.round((prob.promoteProb - prevPromo) * 10) / 10;
    const demoteDelta = Math.round((prob.demoteProb - prevDemo) * 10) / 10;

    points.push({
      gameIndex: i + 1,
      date: r.time ? `${r.date} ${r.time}` : r.date,
      shortDate: formatShortDate(r.date),
      rank,
      pt: r.endRankPt,
      promotionPt: rankConfig[rank].promotion,
      gameRank: r.rank,
      pointChanged: r.pointChanged,
      room: r.room,
      rule: r.rule,
      rankChangeType,
      promoteProb: prob.promoteProb,
      demoteProb: prob.demoteProb,
      stayProb: prob.stayProb,
      promoteDelta,
      demoteDelta,
    });

    prevRank = rank;
    prevPromo = prob.promoteProb;
    prevDemo = prob.demoteProb;
  }

  return {
    points,
    bands: buildRankBandsFromPoints(points),
    rankChanges: points.filter((p) => p.rankChangeType !== null),
    hasDemotableRank,
    usedJadeFallbackForGou,
    totalRecords: records.length,
    sampled: false,
    minRollingGames: MIN_ROLLING_HISTORY_GAMES,
  };
}

export interface RollingProbHistoryCacheEntry {
  gameIndex: number;
  date: string;
  shortDate: string;
  rank: RankTier;
  pt: number;
  promotionPt: number;
  gameRank: 1 | 2 | 3 | 4;
  pointChanged: number;
  room: Room;
  rule: Rule;
  rankChangeType: 'up' | 'down' | null;
  probs: { final: ProbTriple; g300: ProbTriple; g100: ProbTriple };
  sampleCount: number;
  sampleAvgRank: number;
}

export interface RollingProbHistoryCache {
  entries: RollingProbHistoryCacheEntry[];
  hasDemotableRank: boolean;
  usedJadeFallbackForGou: boolean;
  totalRecords: number;
  sampled: boolean;
}

/**
 * 各時点までの実績分布（ローリング／累積）で 3ホライゾン分のキャッシュを構築。
 * horizon 切替時は materializeRollingProbHistory で O(K) 即時切替可能。
 */
export function buildRollingProbHistoryCache(params: {
  records: GameRecord[];
  initialRank: RankTier;
  room: Room;
  rule: Rule;
  basis: Exclude<SimBasis, 'custom'>;
  scope: SimScope;
  scoreBonusMode: ScoreBonusMode;
  maxSamples?: number;
}): RollingProbHistoryCache {
  const {
    records,
    initialRank,
    room,
    rule,
    basis,
    scope,
    scoreBonusMode,
    maxSamples = 75,
  } = params;

  if (records.length === 0) {
    return {
      entries: [],
      hasDemotableRank: initialRank !== '雀豪1',
      usedJadeFallbackForGou: false,
      totalRecords: 0,
      sampled: false,
    };
  }

  const windowLimit =
    basis === 'recent100'
      ? 100
      : basis === 'recent300'
      ? 300
      : basis === 'recent500'
      ? 500
      : null;

  const matchedPositions: number[] = [];
  const matchedPrefixCounts: number[] = new Array(records.length);
  const rankChangeAt: Array<'up' | 'down' | null> = new Array(records.length).fill(null);

  let prevRank: RankTier = initialRank;
  for (let i = 0; i < records.length; i++) {
    const r = records[i];
    if (r.endRank !== prevRank) {
      rankChangeAt[i] =
        rankOrder.indexOf(r.endRank) > rankOrder.indexOf(prevRank) ? 'up' : 'down';
    }
    prevRank = r.endRank;

    if (scope === 'allTables' || (r.room === room && r.rule === rule)) {
      matchedPositions.push(i);
    }
    matchedPrefixCounts[i] = matchedPositions.length;
  }

  const eligible: number[] = [];
  for (let i = 0; i < records.length; i++) {
    const cnt = matchedPrefixCounts[i];
    if (cnt >= MIN_ROLLING_HISTORY_GAMES || (i === records.length - 1 && cnt > 0)) {
      eligible.push(i);
    }
  }

  if (eligible.length === 0) {
    return {
      entries: [],
      hasDemotableRank: records.some((r) => r.endRank !== '雀豪1'),
      usedJadeFallbackForGou: false,
      totalRecords: records.length,
      sampled: false,
    };
  }

  let selectedIndices: number[];
  let sampled = false;
  if (eligible.length <= maxSamples) {
    selectedIndices = eligible;
  } else {
    sampled = true;
    const mustKeep = new Set<number>();
    mustKeep.add(eligible[0]);
    mustKeep.add(eligible[eligible.length - 1]);
    for (let k = Math.max(0, eligible.length - 10); k < eligible.length; k++) {
      mustKeep.add(eligible[k]);
    }
    for (let k = 0; k < eligible.length; k++) {
      const idx = eligible[k];
      if (rankChangeAt[idx] !== null) {
        mustKeep.add(idx);
        if (k > 0) mustKeep.add(eligible[k - 1]);
      }
    }
    const stride = Math.max(1, Math.ceil(eligible.length / maxSamples));
    for (let k = 0; k < eligible.length; k += stride) {
      mustKeep.add(eligible[k]);
    }
    selectedIndices = Array.from(mustKeep).sort((a, b) => a - b);
  }

  const mLen = matchedPositions.length;
  const prefRank0 = new Int32Array(mLen + 1);
  const prefRank1 = new Int32Array(mLen + 1);
  const prefRank2 = new Int32Array(mLen + 1);
  const prefRank3 = new Int32Array(mLen + 1);
  const prefBonus0 = new Int32Array(mLen + 1);
  const prefBonus1 = new Int32Array(mLen + 1);
  const prefBonus2 = new Int32Array(mLen + 1);
  const prefBonus3 = new Int32Array(mLen + 1);

  for (let m = 0; m < mLen; m++) {
    const rec = records[matchedPositions[m]];
    const b = Math.ceil((rec.finalScore - 25000) / 1000);
    prefRank0[m + 1] = prefRank0[m] + (rec.rank === 1 ? 1 : 0);
    prefRank1[m + 1] = prefRank1[m] + (rec.rank === 2 ? 1 : 0);
    prefRank2[m + 1] = prefRank2[m] + (rec.rank === 3 ? 1 : 0);
    prefRank3[m + 1] = prefRank3[m] + (rec.rank === 4 ? 1 : 0);
    prefBonus0[m + 1] = prefBonus0[m] + (rec.rank === 1 ? b : 0);
    prefBonus1[m + 1] = prefBonus1[m] + (rec.rank === 2 ? b : 0);
    prefBonus2[m + 1] = prefBonus2[m] + (rec.rank === 3 ? b : 0);
    prefBonus3[m + 1] = prefBonus3[m] + (rec.rank === 4 ? b : 0);
  }

  const entries: RollingProbHistoryCacheEntry[] = [];
  let usedJadeFallbackForGou = false;
  let hasDemotableRank = false;

  for (const recIdx of selectedIndices) {
    const r = records[recIdx];
    const endM = matchedPrefixCounts[recIdx];
    const startM = windowLimit !== null ? Math.max(0, endM - windowLimit) : 0;
    const cnt = endM - startM;
    if (cnt <= 0) continue;

    const c0 = prefRank0[endM] - prefRank0[startM];
    const c1 = prefRank1[endM] - prefRank1[startM];
    const c2 = prefRank2[endM] - prefRank2[startM];
    const c3 = prefRank3[endM] - prefRank3[startM];

    const rates: RankRates = [c0 / cnt, c1 / cnt, c2 / cnt, c3 / cnt];
    const bonuses: RankDeltas = [
      c0 > 0 ? Math.round((prefBonus0[endM] - prefBonus0[startM]) / c0) : DEFAULT_SCORE_BONUSES[0],
      c1 > 0 ? Math.round((prefBonus1[endM] - prefBonus1[startM]) / c1) : DEFAULT_SCORE_BONUSES[1],
      c2 > 0 ? Math.round((prefBonus2[endM] - prefBonus2[startM]) / c2) : DEFAULT_SCORE_BONUSES[2],
      c3 > 0 ? Math.round((prefBonus3[endM] - prefBonus3[startM]) / c3) : DEFAULT_SCORE_BONUSES[3],
    ];

    const rank = r.endRank;
    if (rank !== '雀豪1') hasDemotableRank = true;
    const { room: roomForRank, usedFallback } = getRoomForHistoricalRank(room, rank);
    if (usedFallback) usedJadeFallbackForGou = true;

    const deltas = getEffectiveDeltas(roomForRank, rule, rank, scoreBonusMode, bonuses);
    const probs = runFastForwardEvDp({
      rankTier: rank,
      point: r.endRankPt,
      deltas,
      rates,
      maxGames: 800,
    });

    entries.push({
      gameIndex: recIdx + 1,
      date: r.time ? `${r.date} ${r.time}` : r.date,
      shortDate: formatShortDate(r.date),
      rank,
      pt: r.endRankPt,
      promotionPt: rankConfig[rank].promotion,
      gameRank: r.rank,
      pointChanged: r.pointChanged,
      room: r.room,
      rule: r.rule,
      rankChangeType: rankChangeAt[recIdx],
      probs,
      sampleCount: cnt,
      sampleAvgRank: (c0 * 1 + c1 * 2 + c2 * 3 + c3 * 4) / cnt,
    });
  }

  return {
    entries,
    hasDemotableRank,
    usedJadeFallbackForGou,
    totalRecords: records.length,
    sampled,
  };
}

export function materializeRollingProbHistory(
  cache: RollingProbHistoryCache,
  horizon: HistoryHorizon
): ProbHistoryResult {
  const points: ProbHistoryPoint[] = [];
  let prevPromo: number | null = null;
  let prevDemo: number | null = null;

  for (const e of cache.entries) {
    const prob = horizon === 100 ? e.probs.g100 : horizon === 300 ? e.probs.g300 : e.probs.final;
    const promoteDelta =
      prevPromo !== null ? Math.round((prob.promoteProb - prevPromo) * 10) / 10 : null;
    const demoteDelta =
      prevDemo !== null ? Math.round((prob.demoteProb - prevDemo) * 10) / 10 : null;

    points.push({
      gameIndex: e.gameIndex,
      date: e.date,
      shortDate: e.shortDate,
      rank: e.rank,
      pt: e.pt,
      promotionPt: e.promotionPt,
      gameRank: e.gameRank,
      pointChanged: e.pointChanged,
      room: e.room,
      rule: e.rule,
      rankChangeType: e.rankChangeType,
      promoteProb: prob.promoteProb,
      demoteProb: prob.demoteProb,
      stayProb: prob.stayProb,
      promoteDelta,
      demoteDelta,
      sampleCount: e.sampleCount,
      sampleAvgRank: e.sampleAvgRank,
    });

    prevPromo = prob.promoteProb;
    prevDemo = prob.demoteProb;
  }

  return {
    points,
    bands: buildRankBandsFromPoints(points),
    rankChanges: points.filter((p) => p.rankChangeType !== null),
    hasDemotableRank: cache.hasDemotableRank,
    usedJadeFallbackForGou: cache.usedJadeFallbackForGou,
    totalRecords: cache.totalRecords,
    sampled: cache.sampled,
    minRollingGames: MIN_ROLLING_HISTORY_GAMES,
  };
}

export function buildRollingProbHistory(params: {
  records: GameRecord[];
  initialRank: RankTier;
  room: Room;
  rule: Rule;
  basis: Exclude<SimBasis, 'custom'>;
  scope: SimScope;
  scoreBonusMode: ScoreBonusMode;
  horizon: HistoryHorizon;
  maxSamples?: number;
}): ProbHistoryResult {
  const { horizon, ...rest } = params;
  const cache = buildRollingProbHistoryCache(rest);
  return materializeRollingProbHistory(cache, horizon);
}

/**
 * 表示区間フィルタ後に点数が多すぎる場合（> maxDisplayPoints）でも
 * 昇降段・最高/最低確率・最初・最後・直近点を保ちながら間引くユーティリティ
 */
export function downsampleHistoryPointsForChart(
  points: ProbHistoryPoint[],
  maxDisplayPoints = 320
): { points: ProbHistoryPoint[]; downsampled: boolean } {
  if (points.length <= maxDisplayPoints) {
    return { points, downsampled: false };
  }
  const keep = new Set<number>();
  keep.add(0);
  keep.add(points.length - 1);

  // 直近25点は常に保持
  for (let i = Math.max(0, points.length - 25); i < points.length; i++) {
    keep.add(i);
  }

  let maxPromoIdx = 0;
  let minPromoIdx = 0;
  let maxDemoIdx = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (p.promoteProb >= points[maxPromoIdx].promoteProb) maxPromoIdx = i;
    if (p.promoteProb <= points[minPromoIdx].promoteProb) minPromoIdx = i;
    if (p.demoteProb >= points[maxDemoIdx].demoteProb) maxDemoIdx = i;
    if (p.rankChangeType !== null) {
      keep.add(i);
      if (i > 0) keep.add(i - 1);
    }
  }
  keep.add(maxPromoIdx);
  keep.add(minPromoIdx);
  keep.add(maxDemoIdx);

  const stride = Math.max(1, Math.ceil(points.length / maxDisplayPoints));
  for (let i = 0; i < points.length; i += stride) {
    keep.add(i);
  }

  const sortedIndices = Array.from(keep).sort((a, b) => a - b);
  return {
    points: sortedIndices.map((i) => points[i]),
    downsampled: true,
  };
}
