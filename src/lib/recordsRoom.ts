import type { GameRecord, Rank, RankTier, Room, Rule } from '../types';
import {
  accumulateStableRank,
  computeStableRankLevel,
  formatStableRank,
  rankOrder,
} from './mahjongLogic';

export type PeriodUnit = 'day' | 'week' | 'month';
export type RuleFilter = 'all' | Rule;

export interface ConsecutiveRecord {
  maxCount: number;
  currentCount: number;
  maxStart: string;
  maxEnd: string;
  currentStart: string;
}

export interface ScoreMilestone {
  score: number;
  date: string;
  time?: string;
  rank: Rank;
  rule: Rule;
}

export interface DanMilestone {
  rank: RankTier;
  pt: number;
  label: string;
  date: string;
  time?: string;
}

export interface RoomMilestones {
  maxScore: ScoreMilestone | null;
  minScore: ScoreMilestone | null;
  maxDan: DanMilestone | null;
  minDan: DanMilestone | null;
}

export interface RoomConsecutiveStats {
  wins: ConsecutiveRecord;
  rentai: ConsecutiveRecord;
  avoidLast: ConsecutiveRecord;
  consecutiveLasts: ConsecutiveRecord;
  gyakuRentai: ConsecutiveRecord;
  noTop: ConsecutiveRecord;
}

export interface RoomRecordSummary {
  room: Room;
  count: number;
  stableRank: string;
  consecutive: RoomConsecutiveStats;
  milestones: RoomMilestones;
}

export interface PeriodRankingItem {
  key: string;
  label: string;
  totalPt: number;
  count: number;
  avgRank: number;
  ranks: [number, number, number, number];
}

function createTracker(): ConsecutiveRecord {
  return {
    maxCount: 0,
    currentCount: 0,
    maxStart: '',
    maxEnd: '',
    currentStart: '',
  };
}

function updateTracker(
  tracker: ConsecutiveRecord,
  condition: boolean,
  date: string
): void {
  if (condition) {
    if (tracker.currentCount === 0) {
      tracker.currentStart = date;
    }
    tracker.currentCount += 1;
    if (tracker.currentCount > tracker.maxCount) {
      tracker.maxCount = tracker.currentCount;
      tracker.maxStart = tracker.currentStart;
      tracker.maxEnd = date;
    }
  } else {
    tracker.currentCount = 0;
    tracker.currentStart = '';
  }
}

export function parseLocalDate(dateStr: string): Date | null {
  if (!dateStr) return null;
  const match = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const d = new Date(year, month - 1, day);
  if (
    d.getFullYear() !== year ||
    d.getMonth() !== month - 1 ||
    d.getDate() !== day
  ) {
    return null;
  }
  return d;
}

export function formatDateRange(startStr: string, endStr: string): string {
  const start = parseLocalDate(startStr);
  const end = parseLocalDate(endStr);
  if (!start || !end) return '';

  const startFmt = `${start.getMonth() + 1}/${start.getDate()}`;
  const endFmt = `${end.getMonth() + 1}/${end.getDate()}`;

  if (
    start.getFullYear() === end.getFullYear() &&
    start.getMonth() === end.getMonth() &&
    start.getDate() === end.getDate()
  ) {
    return `${start.getFullYear()}/${startFmt}`;
  }

  if (start.getFullYear() === end.getFullYear()) {
    return `${start.getFullYear()}/${startFmt} 〜 ${endFmt}`;
  }

  return `${start.getFullYear()}/${startFmt} 〜 ${end.getFullYear()}/${endFmt}`;
}

export function formatMilestoneDateTime(dateStr: string, time?: string): string {
  const d = parseLocalDate(dateStr);
  if (!d) return '-';
  const base = `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
  const trimmedTime = time?.trim();
  return trimmedTime ? `${base} ${trimmedTime}` : base;
}

// 段位 + ポイントを通算比較用スコアに変換（雀豪1 2799pt < 雀豪2 0pt）
export function rankPtToScore(rank: RankTier, pt: number): number {
  const idx = rankOrder.indexOf(rank);
  if (idx < 0) return pt;
  return idx * 100000 + pt;
}

export function computeRoomRecordSummary(
  room: Room,
  targetRecords: GameRecord[]
): RoomRecordSummary {
  const wins = createTracker();
  const rentai = createTracker();
  const avoidLast = createTracker();
  const consecutiveLasts = createTracker();
  const gyakuRentai = createTracker();
  const noTop = createTracker();

  let maxScore: ScoreMilestone | null = null;
  let minScore: ScoreMilestone | null = null;
  let maxDanScore: number | null = null;
  let maxDan: DanMilestone | null = null;
  let minDanScore: number | null = null;
  let minDan: DanMilestone | null = null;

  const stableAcc = { sdNum: 0, sdDen: 0 };

  for (let i = 0; i < targetRecords.length; i++) {
    const r = targetRecords[i];
    const rank = r.rank;
    const date = r.date;

    updateTracker(wins, rank === 1, date);
    updateTracker(rentai, rank === 1 || rank === 2, date);
    updateTracker(avoidLast, rank !== 4, date);
    updateTracker(consecutiveLasts, rank === 4, date);
    updateTracker(gyakuRentai, rank === 3 || rank === 4, date);
    updateTracker(noTop, rank !== 1, date);

    accumulateStableRank(stableAcc, r.room, r.rule, r.rank, r.finalScore, true);

    if (Number.isFinite(r.finalScore)) {
      if (maxScore === null || r.finalScore > maxScore.score) {
        maxScore = {
          score: r.finalScore,
          date: r.date,
          time: r.time,
          rank: r.rank,
          rule: r.rule,
        };
      }
      if (minScore === null || r.finalScore < minScore.score) {
        minScore = {
          score: r.finalScore,
          date: r.date,
          time: r.time,
          rank: r.rank,
          rule: r.rule,
        };
      }
    }

    if (r.endRank && Number.isFinite(r.endRankPt)) {
      const score = rankPtToScore(r.endRank, r.endRankPt);
      const label = `${r.endRank} ${r.endRankPt.toLocaleString()}pt`;
      if (maxDanScore === null || score > maxDanScore) {
        maxDanScore = score;
        maxDan = {
          rank: r.endRank,
          pt: r.endRankPt,
          label,
          date: r.date,
          time: r.time,
        };
      }
      if (minDanScore === null || score < minDanScore) {
        minDanScore = score;
        minDan = {
          rank: r.endRank,
          pt: r.endRankPt,
          label,
          date: r.date,
          time: r.time,
        };
      }
    }
  }

  const stableLevel = computeStableRankLevel(stableAcc.sdNum, stableAcc.sdDen);

  return {
    room,
    count: targetRecords.length,
    stableRank: formatStableRank(stableLevel),
    consecutive: {
      wins,
      rentai,
      avoidLast,
      consecutiveLasts,
      gyakuRentai,
      noTop,
    },
    milestones: {
      maxScore,
      minScore,
      maxDan,
      minDan,
    },
  };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function getPeriodKeyInfo(
  dateStr: string,
  timeUnit: PeriodUnit,
  cache: Map<string, { key: string; label: string }>
): { key: string; label: string } | null {
  const cacheKey = timeUnit === 'month' ? dateStr.slice(0, 7) : dateStr.slice(0, 10);
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const d = parseLocalDate(dateStr);
  if (!d) return null;

  let result: { key: string; label: string };
  if (timeUnit === 'day') {
    const key = `${d.getFullYear()}/${pad2(d.getMonth() + 1)}/${pad2(d.getDate())}`;
    result = {
      key,
      label: `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`,
    };
  } else if (timeUnit === 'week') {
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(d.getFullYear(), d.getMonth(), diff);
    const sunday = new Date(
      monday.getFullYear(),
      monday.getMonth(),
      monday.getDate() + 6
    );
    const fmtFull = (dt: Date) =>
      `${dt.getFullYear()}/${pad2(dt.getMonth() + 1)}/${pad2(dt.getDate())}`;
    const fmtShort = (dt: Date) =>
      `${pad2(dt.getMonth() + 1)}/${pad2(dt.getDate())}`;
    const monKey = fmtFull(monday);
    const sunLabel =
      monday.getFullYear() === sunday.getFullYear()
        ? fmtShort(sunday)
        : fmtFull(sunday);
    result = {
      key: monKey,
      label: `${monKey} 〜 ${sunLabel}`,
    };
  } else {
    result = {
      key: `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`,
      label: `${d.getFullYear()}年${d.getMonth() + 1}月`,
    };
  }

  cache.set(cacheKey, result);
  return result;
}

export function computePeriodRankings(
  targetRecords: GameRecord[],
  timeUnit: PeriodUnit
): { best: PeriodRankingItem[]; worst: PeriodRankingItem[] } {
  const map: Record<string, PeriodRankingItem> = {};
  const keyCache = new Map<string, { key: string; label: string }>();

  for (let i = 0; i < targetRecords.length; i++) {
    const r = targetRecords[i];
    const keyInfo = getPeriodKeyInfo(r.date, timeUnit, keyCache);
    if (!keyInfo) continue;

    if (!map[keyInfo.key]) {
      map[keyInfo.key] = {
        key: keyInfo.key,
        label: keyInfo.label,
        totalPt: 0,
        count: 0,
        avgRank: 0,
        ranks: [0, 0, 0, 0],
      };
    }

    const item = map[keyInfo.key];
    item.totalPt += r.pointChanged || 0;
    item.count += 1;
    if (r.rank >= 1 && r.rank <= 4) {
      item.ranks[r.rank - 1] += 1;
    }
  }

  const items = Object.values(map);
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const rankSum =
      item.ranks[0] * 1 +
      item.ranks[1] * 2 +
      item.ranks[2] * 3 +
      item.ranks[3] * 4;
    item.avgRank = item.count > 0 ? rankSum / item.count : 0;
  }

  const best = items
    .filter((item) => item.totalPt > 0)
    .sort((a, b) => b.totalPt - a.totalPt || b.key.localeCompare(a.key))
    .slice(0, 3);

  const worst = items
    .filter((item) => item.totalPt < 0)
    .sort((a, b) => a.totalPt - b.totalPt || b.key.localeCompare(a.key))
    .slice(0, 3);

  return { best, worst };
}