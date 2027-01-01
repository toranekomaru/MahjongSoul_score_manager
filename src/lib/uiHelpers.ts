import type { GameRecord, Rank, Room, Rule } from '../types';
import { accumulateStableRank, computeStableRankLevel, formatStableRank } from './mahjongLogic';

export type TableCode = '王南' | '王東' | '玉南' | '玉東';

export interface EditPayload {
  date: string;
  time?: string;
  room: Room;
  rule: Rule;
  rank: Rank;
  finalScore: number;
}

export const RANK_COLORS = ['#10b981', '#f59e0b', '#a855f7', '#f43f5e'];
export const RANK_LABELS = ['1位', '2位', '3位', '4位'] as const;

export const RANK_CHIP_CLASS: Record<number, string> = {
  1: 'bg-emerald-500 text-white',
  2: 'bg-amber-500 text-white',
  3: 'bg-purple-500 text-white',
  4: 'bg-rose-500 text-white',
};

export const RANK_BADGE: Record<number, string> = {
  1: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  2: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  3: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30',
  4: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
};

export const RANK_ACTIVE_CLASS: Record<Rank, string> = {
  1: 'bg-emerald-500/20 border-emerald-500 text-emerald-700 dark:text-emerald-300',
  2: 'bg-amber-500/20 border-amber-500 text-amber-700 dark:text-amber-300',
  3: 'bg-purple-500/20 border-purple-500 text-purple-700 dark:text-purple-300',
  4: 'bg-rose-500/20 border-rose-500 text-rose-700 dark:text-rose-300',
};

export function toTableCode(room: Room, rule: Rule): TableCode {
  if (room === '王座の間') return rule === '東風' ? '王東' : '王南';
  return rule === '東風' ? '玉東' : '玉南';
}

export function fromTableCode(code: TableCode): { room: Room; rule: Rule } {
  switch (code) {
    case '王東':
      return { room: '王座の間', rule: '東風' };
    case '王南':
      return { room: '王座の間', rule: '東南' };
    case '玉東':
      return { room: '玉の間', rule: '東風' };
    case '玉南':
      return { room: '玉の間', rule: '東南' };
  }
}

export function getTableBadgeClass(label: TableCode): string {
  switch (label) {
    case '王東':
      return 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20';
    case '王南':
      return 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/20';
    case '玉南':
      return 'bg-teal-500/10 text-teal-700 dark:text-teal-300 border-teal-500/20';
    case '玉東':
      return 'bg-orange-500/10 text-orange-700 dark:text-orange-300 border-orange-500/20';
  }
}

export function formatRecordDateTime(date: string, time?: string): string {
  const parts = date.split('-');
  const shortDate = parts.length === 3 ? `${parts[0].slice(-2)}/${parts[1]}/${parts[2]}` : date;
  return time ? `${shortDate} ${time}` : shortDate;
}

export function toDatetimeLocal(date: string, time?: string): string {
  const safeDate = date.slice(0, 10);
  const safeTime = time && /^\d{2}:\d{2}/.test(time) ? time.slice(0, 5) : '00:00';
  return `${safeDate}T${safeTime}`;
}

export interface ComputedStats {
  count: number;
  avgRank: number;
  ranks: [number, number, number, number];
  rankRates: [number, number, number, number];
  topRate: number;
  renTaiRate: number;
  avoidLastRate: number;
  lastRate: number;
  totalPt: number;
  avgPt: number;
  avgScore: number;
  maxScore: number;
  minScore: number;
  stableRank: string;
  stableRankLevel: number | null;
}

export function computeStats(filtered: GameRecord[]): ComputedStats {
  const count = filtered.length;
  let rankSum = 0;
  const ranks: [number, number, number, number] = [0, 0, 0, 0];
  let totalPt = 0;
  let scoreSum = 0;
  let maxScore = -Infinity;
  let minScore = Infinity;
  const sdAcc = { sdNum: 0, sdDen: 0 };

  for (let i = 0; i < count; i++) {
    const r = filtered[i];
    rankSum += r.rank;
    if (r.rank >= 1 && r.rank <= 4) ranks[r.rank - 1] += 1;
    totalPt += r.pointChanged;
    scoreSum += r.finalScore;
    if (r.finalScore > maxScore) maxScore = r.finalScore;
    if (r.finalScore < minScore) minScore = r.finalScore;
    accumulateStableRank(sdAcc, r.room, r.rule, r.rank, r.finalScore);
  }

  const avgRank = rankSum / count;
  const rankRates: [number, number, number, number] = [
    (ranks[0] / count) * 100,
    (ranks[1] / count) * 100,
    (ranks[2] / count) * 100,
    (ranks[3] / count) * 100,
  ];
  const topRate = rankRates[0];
  const renTaiRate = rankRates[0] + rankRates[1];
  const lastRate = rankRates[3];
  const avoidLastRate = 100 - lastRate;
  const avgPt = totalPt / count;
  const avgScore = Math.round(scoreSum / count);
  const stableRankLevel = computeStableRankLevel(sdAcc.sdNum, sdAcc.sdDen);
  const stableRank = formatStableRank(stableRankLevel);

  return {
    count,
    avgRank,
    ranks,
    rankRates,
    topRate,
    renTaiRate,
    avoidLastRate,
    lastRate,
    totalPt,
    avgPt,
    avgScore,
    maxScore: Number.isFinite(maxScore) ? maxScore : 0,
    minScore: Number.isFinite(minScore) ? minScore : 0,
    stableRank,
    stableRankLevel,
  };
}