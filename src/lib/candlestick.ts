import type { GameRecord, RankTier, Room, Rule } from '../types';
import { accumulateStableRank, computeStableRankLevel, formatStableRank, rankOrder } from './mahjongLogic';

export type CandlestickMetric = 'cumulativePt' | 'point' | 'cumulativeScore';
export type CandlestickTimeframe = 'day' | 'week' | 'month' | 'games';
export type CandleRuleFilter = 'すべて' | Rule;
export type CandleRoomFilter = '全卓' | Room;
export type GamesOrderBase = 'recent' | 'oldest';

export const UP_COLOR = '#10b981'; // emerald-500 (陽線)
export const DOWN_COLOR = '#f43f5e'; // rose-500 (陰線)
export const FLAT_COLOR = '#94a3b8'; // slate-400 (十字線)
export const SMA_SHORT_COLOR = '#f59e0b'; // amber-500
export const SMA_LONG_COLOR = '#6366f1'; // indigo-500

export const SMA_SHORT_PERIOD = 5;
export const SMA_LONG_PERIOD = 20;

export interface RankBgStyle {
  /** 価格ペイン背景の塗り色 */
  fill: string;
  /** 価格ペイン背景の透明度 */
  fillOpacity: number;
  /** 出来高サブペイン背景の透明度 */
  volumeFillOpacity: number;
  /** バンド上部ラベル・境界線・バッジ文字用アクセント色 */
  accent: string;
  /** 凡例スウォッチ用カラー */
  swatch: string;
  /** バッジ背景色 */
  badgeBg: string;
  /** バッジ枠線色 */
  badgeBorder: string;
}

export interface RankBgBand {
  rank: string;
  startIdx: number;
  endIdx: number;
}

type RankFamily = '雀傑' | '雀豪' | '雀聖' | '魂天';
type RankStep = 1 | 2 | 3;

interface DualThemeRankStyle {
  light: RankBgStyle;
  dark: RankBgStyle;
}

/**
 * 段位系統（雀傑・雀豪・雀聖・魂天）ごとに同系統の色を割り当て、
 * 1〜3の段階に応じて色味・濃さを少しずつ変えるカラーパレット
 */
const RANK_BG_PALETTE: Record<RankFamily, Record<RankStep, DualThemeRankStyle>> = {
  // 雀傑: ティール（青緑）系
  雀傑: {
    1: {
      light: {
        fill: '#2dd4bf',
        fillOpacity: 0.11,
        volumeFillOpacity: 0.07,
        accent: '#0f766e',
        swatch: '#99f6e4',
        badgeBg: 'rgba(45, 212, 191, 0.16)',
        badgeBorder: 'rgba(20, 184, 166, 0.36)',
      },
      dark: {
        fill: '#5eead4',
        fillOpacity: 0.09,
        volumeFillOpacity: 0.06,
        accent: '#5eead4',
        swatch: '#99f6e4',
        badgeBg: 'rgba(45, 212, 191, 0.16)',
        badgeBorder: 'rgba(94, 234, 212, 0.36)',
      },
    },
    2: {
      light: {
        fill: '#14b8a6',
        fillOpacity: 0.18,
        volumeFillOpacity: 0.11,
        accent: '#0d9488',
        swatch: '#2dd4bf',
        badgeBg: 'rgba(20, 184, 166, 0.22)',
        badgeBorder: 'rgba(13, 148, 136, 0.45)',
      },
      dark: {
        fill: '#2dd4bf',
        fillOpacity: 0.16,
        volumeFillOpacity: 0.1,
        accent: '#2dd4bf',
        swatch: '#2dd4bf',
        badgeBg: 'rgba(20, 184, 166, 0.24)',
        badgeBorder: 'rgba(45, 212, 191, 0.45)',
      },
    },
    3: {
      light: {
        fill: '#0d9488',
        fillOpacity: 0.25,
        volumeFillOpacity: 0.15,
        accent: '#115e59',
        swatch: '#0d9488',
        badgeBg: 'rgba(13, 148, 136, 0.26)',
        badgeBorder: 'rgba(15, 118, 110, 0.55)',
      },
      dark: {
        fill: '#14b8a6',
        fillOpacity: 0.25,
        volumeFillOpacity: 0.15,
        accent: '#99f6e4',
        swatch: '#0d9488',
        badgeBg: 'rgba(13, 148, 136, 0.32)',
        badgeBorder: 'rgba(45, 212, 191, 0.55)',
      },
    },
  },
  // 雀豪: ブルー（青）系
  雀豪: {
    1: {
      light: {
        fill: '#38bdf8',
        fillOpacity: 0.11,
        volumeFillOpacity: 0.07,
        accent: '#0369a1',
        swatch: '#7dd3fc',
        badgeBg: 'rgba(56, 189, 248, 0.16)',
        badgeBorder: 'rgba(14, 165, 233, 0.38)',
      },
      dark: {
        fill: '#38bdf8',
        fillOpacity: 0.09,
        volumeFillOpacity: 0.06,
        accent: '#7dd3fc',
        swatch: '#7dd3fc',
        badgeBg: 'rgba(56, 189, 248, 0.16)',
        badgeBorder: 'rgba(125, 211, 252, 0.38)',
      },
    },
    2: {
      light: {
        fill: '#3b82f6',
        fillOpacity: 0.17,
        volumeFillOpacity: 0.11,
        accent: '#1d4ed8',
        swatch: '#3b82f6',
        badgeBg: 'rgba(59, 130, 246, 0.20)',
        badgeBorder: 'rgba(37, 99, 235, 0.45)',
      },
      dark: {
        fill: '#3b82f6',
        fillOpacity: 0.17,
        volumeFillOpacity: 0.11,
        accent: '#60a5fa',
        swatch: '#3b82f6',
        badgeBg: 'rgba(59, 130, 246, 0.24)',
        badgeBorder: 'rgba(96, 165, 250, 0.48)',
      },
    },
    3: {
      light: {
        fill: '#1d4ed8',
        fillOpacity: 0.23,
        volumeFillOpacity: 0.15,
        accent: '#1e3a8a',
        swatch: '#1d4ed8',
        badgeBg: 'rgba(29, 78, 216, 0.24)',
        badgeBorder: 'rgba(30, 64, 175, 0.55)',
      },
      dark: {
        fill: '#2563eb',
        fillOpacity: 0.27,
        volumeFillOpacity: 0.17,
        accent: '#93c5fd',
        swatch: '#2563eb',
        badgeBg: 'rgba(37, 99, 235, 0.32)',
        badgeBorder: 'rgba(96, 165, 250, 0.58)',
      },
    },
  },
  // 雀聖: パープル（紫）系
  雀聖: {
    1: {
      light: {
        fill: '#c084fc',
        fillOpacity: 0.13,
        volumeFillOpacity: 0.08,
        accent: '#7e22ce',
        swatch: '#d8b4fe',
        badgeBg: 'rgba(192, 132, 252, 0.18)',
        badgeBorder: 'rgba(168, 85, 247, 0.40)',
      },
      dark: {
        fill: '#d8b4fe',
        fillOpacity: 0.09,
        volumeFillOpacity: 0.06,
        accent: '#d8b4fe',
        swatch: '#d8b4fe',
        badgeBg: 'rgba(192, 132, 252, 0.16)',
        badgeBorder: 'rgba(216, 180, 254, 0.38)',
      },
    },
    2: {
      light: {
        fill: '#a855f7',
        fillOpacity: 0.19,
        volumeFillOpacity: 0.12,
        accent: '#6b21a8',
        swatch: '#a855f7',
        badgeBg: 'rgba(168, 85, 247, 0.22)',
        badgeBorder: 'rgba(147, 51, 234, 0.48)',
      },
      dark: {
        fill: '#a855f7',
        fillOpacity: 0.18,
        volumeFillOpacity: 0.11,
        accent: '#c084fc',
        swatch: '#a855f7',
        badgeBg: 'rgba(168, 85, 247, 0.26)',
        badgeBorder: 'rgba(192, 132, 252, 0.48)',
      },
    },
    3: {
      light: {
        fill: '#7e22ce',
        fillOpacity: 0.25,
        volumeFillOpacity: 0.16,
        accent: '#581c87',
        swatch: '#7e22ce',
        badgeBg: 'rgba(126, 34, 206, 0.26)',
        badgeBorder: 'rgba(107, 33, 168, 0.58)',
      },
      dark: {
        fill: '#9333ea',
        fillOpacity: 0.28,
        volumeFillOpacity: 0.17,
        accent: '#e9d5ff',
        swatch: '#9333ea',
        badgeBg: 'rgba(147, 51, 234, 0.34)',
        badgeBorder: 'rgba(192, 132, 252, 0.58)',
      },
    },
  },
  // 魂天: ゴールド／アンバー（金）系
  魂天: {
    1: {
      light: {
        fill: '#fbbf24',
        fillOpacity: 0.12,
        volumeFillOpacity: 0.08,
        accent: '#b45309',
        swatch: '#fde68a',
        badgeBg: 'rgba(251, 191, 36, 0.18)',
        badgeBorder: 'rgba(245, 158, 11, 0.42)',
      },
      dark: {
        fill: '#fde68a',
        fillOpacity: 0.09,
        volumeFillOpacity: 0.06,
        accent: '#fde68a',
        swatch: '#fde68a',
        badgeBg: 'rgba(251, 191, 36, 0.16)',
        badgeBorder: 'rgba(253, 230, 138, 0.38)',
      },
    },
    2: {
      light: {
        fill: '#f59e0b',
        fillOpacity: 0.19,
        volumeFillOpacity: 0.12,
        accent: '#92400e',
        swatch: '#f59e0b',
        badgeBg: 'rgba(245, 158, 11, 0.22)',
        badgeBorder: 'rgba(217, 119, 6, 0.48)',
      },
      dark: {
        fill: '#fbbf24',
        fillOpacity: 0.17,
        volumeFillOpacity: 0.11,
        accent: '#fcd34d',
        swatch: '#fbbf24',
        badgeBg: 'rgba(245, 158, 11, 0.25)',
        badgeBorder: 'rgba(252, 211, 77, 0.48)',
      },
    },
    3: {
      light: {
        fill: '#d97706',
        fillOpacity: 0.26,
        volumeFillOpacity: 0.16,
        accent: '#78350f',
        swatch: '#d97706',
        badgeBg: 'rgba(217, 119, 6, 0.26)',
        badgeBorder: 'rgba(180, 83, 9, 0.58)',
      },
      dark: {
        fill: '#f59e0b',
        fillOpacity: 0.26,
        volumeFillOpacity: 0.16,
        accent: '#fef08a',
        swatch: '#d97706',
        badgeBg: 'rgba(217, 119, 6, 0.34)',
        badgeBorder: 'rgba(251, 191, 36, 0.58)',
      },
    },
  },
};

const FALLBACK_RANK_BG_STYLE: DualThemeRankStyle = {
  light: {
    fill: '#94a3b8',
    fillOpacity: 0.1,
    volumeFillOpacity: 0.06,
    accent: '#475569',
    swatch: '#94a3b8',
    badgeBg: 'rgba(148, 163, 184, 0.16)',
    badgeBorder: 'rgba(100, 116, 139, 0.35)',
  },
  dark: {
    fill: '#94a3b8',
    fillOpacity: 0.1,
    volumeFillOpacity: 0.06,
    accent: '#cbd5e1',
    swatch: '#94a3b8',
    badgeBg: 'rgba(148, 163, 184, 0.18)',
    badgeBorder: 'rgba(148, 163, 184, 0.35)',
  },
};

const RANK_FAMILY_ORDER: Record<RankFamily, number> = {
  雀傑: 1,
  雀豪: 2,
  雀聖: 3,
  魂天: 4,
};

function parseRankFamilyAndLevel(rank: string): { family: RankFamily; level: number } | null {
  const normalized = rank.replace(/[０-９]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0xfee0)
  );
  const familyMatch = /^(雀傑|雀豪|雀聖|魂天)/.exec(normalized);
  if (!familyMatch) return null;
  const family = familyMatch[1] as RankFamily;
  const numMatch = /(\d+)/.exec(normalized.slice(family.length));
  const level = numMatch ? Math.max(1, Number(numMatch[1])) : 1;
  return { family, level };
}

export function getRankBgStyle(rank: string, isDark: boolean): RankBgStyle {
  const parsed = parseRankFamilyAndLevel(rank);
  if (!parsed) {
    return isDark ? FALLBACK_RANK_BG_STYLE.dark : FALLBACK_RANK_BG_STYLE.light;
  }
  const step: RankStep = parsed.level <= 1 ? 1 : parsed.level === 2 ? 2 : 3;
  const entry = RANK_BG_PALETTE[parsed.family][step];
  return isDark ? entry.dark : entry.light;
}

export function getRankSortKey(rank: string): number {
  const parsed = parseRankFamilyAndLevel(rank);
  if (!parsed) return 9999;
  return RANK_FAMILY_ORDER[parsed.family] * 100 + parsed.level;
}

export function buildRankBgBands(candles: CandleData[]): RankBgBand[] {
  if (candles.length === 0) return [];
  const bands: RankBgBand[] = [];
  let current: RankBgBand = {
    rank: candles[0].closeRank,
    startIdx: 0,
    endIdx: 0,
  };
  for (let i = 1; i < candles.length; i++) {
    const r = candles[i].closeRank;
    if (r === current.rank) {
      current.endIdx = i;
    } else {
      bands.push(current);
      current = { rank: r, startIdx: i, endIdx: i };
    }
  }
  bands.push(current);
  return bands;
}

export interface CandleData {
  key: string;
  label: string;
  fullLabel: string;
  startDate: string;
  endDate: string;
  startGameIndex: number;
  endGameIndex: number;
  open: number;
  high: number;
  low: number;
  close: number;
  change: number;
  isUp: boolean;
  isFlat: boolean;
  count: number;
  eastCount: number;
  southCount: number;
  ranks: [number, number, number, number];
  avgRank: number;
  avgScore: number;
  stableRank: string;
  totalDelta: number;
  totalScoreDiff: number;
  openRank: RankTier;
  closeRank: RankTier;
  promotions: number;
  demotions: number;
  hasRankReset: boolean;
  smaShort: number | null;
  smaLong: number | null;
}

export interface CandlestickResult {
  candles: CandleData[];
  effectiveMetric: CandlestickMetric;
  isRelative: boolean;
  totalGames: number;
  filteredGames: number;
}

export function formatCandleVal(
  val: number,
  metric: CandlestickMetric,
  isRelative: boolean
): string {
  if (metric === 'cumulativeScore') {
    const rounded = Math.round(val);
    const sign = rounded > 0 ? '+' : '';
    return `${sign}${rounded.toLocaleString()}`;
  }
  const rounded = Math.round(val);
  if (isRelative) {
    const sign = rounded > 0 ? '+' : '';
    return `${sign}${rounded}pt`;
  }
  return `${rounded}`;
}

export function formatCandleDelta(val: number, metric: CandlestickMetric): string {
  const rounded = Math.round(val);
  const sign = rounded > 0 ? '+' : '';
  if (metric === 'cumulativeScore') {
    return `${sign}${rounded.toLocaleString()}点`;
  }
  return `${sign}${rounded}pt`;
}

export function computeNiceTicks(minVal: number, maxVal: number, targetCount: number): number[] {
  const span = maxVal - minVal;
  if (span <= 0) return [minVal];
  const rawStep = span / Math.max(1, targetCount - 1);
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const normalized = rawStep / magnitude;
  let niceNormalized = 1;
  if (normalized <= 1) niceNormalized = 1;
  else if (normalized <= 2) niceNormalized = 2;
  else if (normalized <= 2.5) niceNormalized = 2.5;
  else if (normalized <= 5) niceNormalized = 5;
  else niceNormalized = 10;
  const step = niceNormalized * magnitude;
  const start = Math.ceil(minVal / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= maxVal + step * 0.001; v += step) {
    ticks.push(Math.round(v * 100) / 100);
  }
  return ticks;
}

/**
 * 2本指ピンチ距離の比から表示ローソク足本数を算出する
 */
export function computePinchVisibleCount(
  initialVisibleCount: number,
  initialDist: number,
  currentDist: number,
  minCandles: number,
  totalCandles: number
): number {
  if (
    !Number.isFinite(initialDist) ||
    !Number.isFinite(currentDist) ||
    initialDist <= 0 ||
    currentDist <= 0
  ) {
    return Math.max(minCandles, Math.min(totalCandles, initialVisibleCount));
  }
  const safeMax = Math.max(minCandles, totalCandles);
  const next = Math.round(initialVisibleCount * (initialDist / currentDist));
  return Math.max(minCandles, Math.min(safeMax, next));
}

function parseLocalDateParts(dateStr: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
  if (match) {
    return {
      year: Number(match[1]),
      month: Number(match[2]),
      day: Number(match[3]),
    };
  }
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  return {
    year: d.getFullYear(),
    month: d.getMonth() + 1,
    day: d.getDate(),
  };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function getMondayKey(dateStr: string): { key: string; label: string; fullLabel: string } {
  const parts = parseLocalDateParts(dateStr);
  if (!parts) {
    return { key: dateStr, label: dateStr, fullLabel: dateStr };
  }
  const d = new Date(parts.year, parts.month - 1, parts.day);
  const dayOfWeek = d.getDay();
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(parts.year, parts.month - 1, parts.day + diffToMonday);
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
  const my = monday.getFullYear();
  const mm = monday.getMonth() + 1;
  const md = monday.getDate();
  const sm = sunday.getMonth() + 1;
  const sd = sunday.getDate();
  const key = `${my}-${pad2(mm)}-${pad2(md)}`;
  return {
    key,
    label: `${mm}/${md}`,
    fullLabel: `${my}/${pad2(mm)}/${pad2(md)} 〜 ${pad2(sm)}/${pad2(sd)}`,
  };
}

function getGroupInfo(
  record: GameRecord,
  timeframe: CandlestickTimeframe
): { key: string; label: string; fullLabel: string } {
  const parts = parseLocalDateParts(record.date);
  if (!parts) {
    return { key: record.date, label: record.date, fullLabel: record.date };
  }
  const { year, month, day } = parts;
  if (timeframe === 'day') {
    const key = `${year}-${pad2(month)}-${pad2(day)}`;
    return {
      key,
      label: `${month}/${day}`,
      fullLabel: `${year}/${pad2(month)}/${pad2(day)}`,
    };
  }
  if (timeframe === 'week') {
    return getMondayKey(record.date);
  }
  const key = `${year}-${pad2(month)}`;
  return {
    key,
    label: `${year}/${pad2(month)}`,
    fullLabel: `${year}年${month}月`,
  };
}

function isRankPromotion(fromRank: RankTier, toRank: RankTier): boolean {
  return rankOrder.indexOf(toRank) > rankOrder.indexOf(fromRank);
}

function isRankDemotion(fromRank: RankTier, toRank: RankTier): boolean {
  return rankOrder.indexOf(toRank) < rankOrder.indexOf(fromRank);
}

function computeSMA(values: number[], period: number): (number | null)[] {
  const result: (number | null)[] = new Array(values.length).fill(null);
  if (period <= 0 || values.length < period) return result;
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) {
      sum -= values[i - period];
    }
    if (i >= period - 1) {
      result[i] = Math.round((sum / period) * 10) / 10;
    }
  }
  return result;
}

export function buildCandlesticks(
  records: GameRecord[],
  options: {
    metric: CandlestickMetric;
    timeframe: CandlestickTimeframe;
    gamesPerCandle: number;
    gamesOrderBase?: GamesOrderBase;
    ruleFilter: CandleRuleFilter;
    roomFilter: CandleRoomFilter;
    initialRank: RankTier;
    initialPoint: number;
    smaShortPeriod?: number;
    smaLongPeriod?: number;
  }
): CandlestickResult {
  const {
    metric,
    timeframe,
    gamesPerCandle,
    gamesOrderBase = 'recent',
    ruleFilter,
    roomFilter,
    initialRank,
    initialPoint,
    smaShortPeriod = SMA_SHORT_PERIOD,
    smaLongPeriod = SMA_LONG_PERIOD,
  } = options;

  const isFiltered = ruleFilter !== 'すべて' || roomFilter !== '全卓';
  const filtered = isFiltered
    ? records.filter(
        (r) =>
          (ruleFilter === 'すべて' || r.rule === ruleFilter) &&
          (roomFilter === '全卓' || r.room === roomFilter)
      )
    : records;

  // 絞り込み時は昇降段リセットを伴う段位Ptは連続性が崩れるため累積Pt扱いとする
  const effectiveMetric: CandlestickMetric =
    isFiltered && metric === 'point' ? 'cumulativePt' : metric;
  const isRelative =
    effectiveMetric === 'cumulativePt' || effectiveMetric === 'cumulativeScore';

  if (filtered.length === 0) {
    return {
      candles: [],
      effectiveMetric,
      isRelative,
      totalGames: records.length,
      filteredGames: 0,
    };
  }

  const initialValue = effectiveMetric === 'point' ? initialPoint : 0;
  const valuesAfter: number[] = new Array(filtered.length);
  let runningValue = initialValue;

  for (let i = 0; i < filtered.length; i++) {
    const r = filtered[i];
    if (effectiveMetric === 'point') {
      valuesAfter[i] = r.endRankPt;
    } else if (effectiveMetric === 'cumulativeScore') {
      runningValue += r.finalScore - 25000;
      valuesAfter[i] = runningValue;
    } else {
      runningValue += r.pointChanged;
      valuesAfter[i] = runningValue;
    }
  }

  interface GroupBucket {
    key: string;
    label: string;
    fullLabel: string;
    indices: number[];
  }

  const buckets: GroupBucket[] = [];
  if (timeframe === 'games') {
    const step = Math.max(1, gamesPerCandle);
    const ranges: Array<{ start: number; end: number }> = [];
    if (gamesOrderBase === 'recent') {
      for (let end = filtered.length; end > 0; end -= step) {
        const start = Math.max(0, end - step);
        ranges.push({ start, end });
      }
      ranges.reverse();
    } else {
      for (let start = 0; start < filtered.length; start += step) {
        const end = Math.min(filtered.length, start + step);
        ranges.push({ start, end });
      }
    }

    for (const { start, end } of ranges) {
      const indices: number[] = [];
      for (let k = start; k < end; k++) indices.push(k);
      const startParts = parseLocalDateParts(filtered[start].date);
      const endParts = parseLocalDateParts(filtered[end - 1].date);
      const dateSpan =
        startParts && endParts
          ? startParts.year === endParts.year &&
            startParts.month === endParts.month &&
            startParts.day === endParts.day
            ? `${startParts.year}/${pad2(startParts.month)}/${pad2(startParts.day)}`
            : `${startParts.year}/${pad2(startParts.month)}/${pad2(startParts.day)} 〜 ${pad2(endParts.month)}/${pad2(endParts.day)}`
          : '';

      let label: string;
      let fullTitle: string;
      if (gamesOrderBase === 'recent') {
        const recentStart = filtered.length - end + 1;
        const recentEnd = filtered.length - start;
        label = recentStart === recentEnd ? `直近${recentStart}` : `直近${recentStart}-${recentEnd}`;
        fullTitle =
          recentStart === recentEnd
            ? `直近 ${recentStart}戦`
            : `直近 ${recentStart}〜${recentEnd}戦`;
      } else {
        const startNum = filtered[start].gameIndex ?? start + 1;
        const endNum = filtered[end - 1].gameIndex ?? end;
        label = startNum === endNum ? `#${startNum}` : `#${startNum}-${endNum}`;
        fullTitle = startNum === endNum ? `${startNum}戦目` : `${startNum}〜${endNum}戦`;
      }

      buckets.push({
        key: `games-${gamesOrderBase}-${start}-${end}`,
        label,
        fullLabel: dateSpan ? `${fullTitle} (${dateSpan})` : fullTitle,
        indices,
      });
    }
  } else {
    const bucketMap = new Map<string, GroupBucket>();
    for (let i = 0; i < filtered.length; i++) {
      const info = getGroupInfo(filtered[i], timeframe);
      const existing = bucketMap.get(info.key);
      if (existing) {
        existing.indices.push(i);
      } else {
        const created: GroupBucket = {
          key: info.key,
          label: info.label,
          fullLabel: info.fullLabel,
          indices: [i],
        };
        bucketMap.set(info.key, created);
        buckets.push(created);
      }
    }
  }

  const candles: CandleData[] = [];
  for (const bucket of buckets) {
    const firstPos = bucket.indices[0];
    const lastPos = bucket.indices[bucket.indices.length - 1];
    const open = firstPos === 0 ? initialValue : valuesAfter[firstPos - 1];
    const close = valuesAfter[lastPos];
    let high = open;
    let low = open;
    let totalRank = 0;
    let totalScore = 0;
    let totalDelta = 0;
    let totalScoreDiff = 0;
    let eastCount = 0;
    let southCount = 0;
    let promotions = 0;
    let demotions = 0;
    const ranks: [number, number, number, number] = [0, 0, 0, 0];
    const sdAcc = { sdNum: 0, sdDen: 0 };

    const openRank: RankTier =
      firstPos === 0 ? initialRank : filtered[firstPos - 1].endRank;
    const closeRank: RankTier = filtered[lastPos].endRank;

    for (const pos of bucket.indices) {
      const v = valuesAfter[pos];
      if (v > high) high = v;
      if (v < low) low = v;

      const r = filtered[pos];
      totalRank += r.rank;
      totalScore += r.finalScore;
      totalDelta += r.pointChanged;
      totalScoreDiff += r.finalScore - 25000;
      if (r.rank >= 1 && r.rank <= 4) ranks[r.rank - 1] += 1;
      accumulateStableRank(sdAcc, r.room, r.rule, r.rank, r.finalScore);
      if (r.rule === '東風') eastCount += 1;
      else if (r.rule === '東南') southCount += 1;

      if (!isFiltered) {
        const prevRank: RankTier = pos === 0 ? initialRank : filtered[pos - 1].endRank;
        if (isRankPromotion(prevRank, r.endRank)) promotions += 1;
        else if (isRankDemotion(prevRank, r.endRank)) demotions += 1;
      }
    }

    const hasRankReset = promotions > 0 || demotions > 0;
    const change = effectiveMetric === 'point' && hasRankReset ? totalDelta : close - open;
    const count = bucket.indices.length;

    candles.push({
      key: bucket.key,
      label: bucket.label,
      fullLabel: bucket.fullLabel,
      startDate: filtered[firstPos].date,
      endDate: filtered[lastPos].date,
      startGameIndex: filtered[firstPos].gameIndex ?? firstPos + 1,
      endGameIndex: filtered[lastPos].gameIndex ?? lastPos + 1,
      open,
      high,
      low,
      close,
      change,
      isUp: change > 0,
      isFlat: change === 0,
      count,
      eastCount,
      southCount,
      ranks,
      avgRank: count > 0 ? totalRank / count : 0,
      avgScore: count > 0 ? Math.round(totalScore / count) : 0,
      stableRank: formatStableRank(computeStableRankLevel(sdAcc.sdNum, sdAcc.sdDen)),
      totalDelta,
      totalScoreDiff,
      openRank,
      closeRank,
      promotions,
      demotions,
      hasRankReset,
      smaShort: null,
      smaLong: null,
    });
  }

  const closes = candles.map((c) => c.close);
  const smaShortArr = computeSMA(closes, smaShortPeriod);
  const smaLongArr = computeSMA(closes, smaLongPeriod);
  for (let i = 0; i < candles.length; i++) {
    candles[i].smaShort = smaShortArr[i];
    candles[i].smaLong = smaLongArr[i];
  }

  return {
    candles,
    effectiveMetric,
    isRelative,
    totalGames: records.length,
    filteredGames: filtered.length,
  };
}