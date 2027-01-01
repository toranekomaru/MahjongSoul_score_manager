import type { Rank, Rule, Room, RankTier } from "../types";

type RankPointTable = {
  [room in Room]: {
    [rule in Rule]: {
      [rankTier in RankTier]?: {
        [rank in Rank]: number;
      };
    };
  };
};

export const rankPointTable: RankPointTable = {
  玉の間: {
    東風: {
      雀豪1: { 1: 70, 2: 35, 3: -5, 4: -95 },
      雀豪2: { 1: 70, 2: 35, 3: -5, 4: -105 },
      雀豪3: { 1: 70, 2: 35, 3: -5, 4: -115 },
      雀聖1: { 1: 70, 2: 35, 3: -5, 4: -125 },
      雀聖2: { 1: 70, 2: 35, 3: -5, 4: -135 },
      雀聖3: { 1: 70, 2: 35, 3: -5, 4: -145 },
    },
    東南: {
      雀豪1: { 1: 125, 2: 60, 3: -5, 4: -180 },
      雀豪2: { 1: 125, 2: 60, 3: -5, 4: -195 },
      雀豪3: { 1: 125, 2: 60, 3: -5, 4: -210 },
      雀聖1: { 1: 125, 2: 60, 3: -5, 4: -225 },
      雀聖2: { 1: 125, 2: 60, 3: -5, 4: -240 },
      雀聖3: { 1: 125, 2: 60, 3: -5, 4: -255 },
    },
  },
  王座の間: {
    東風: {
      雀聖1: { 1: 75, 2: 35, 3: -5, 4: -125 },
      雀聖2: { 1: 75, 2: 35, 3: -5, 4: -135 },
      雀聖3: { 1: 75, 2: 35, 3: -5, 4: -145 },
    },
    東南: {
      雀聖1: { 1: 135, 2: 65, 3: -5, 4: -225 },
      雀聖2: { 1: 135, 2: 65, 3: -5, 4: -240 },
      雀聖3: { 1: 135, 2: 65, 3: -5, 4: -255 },
    },
  },
};

export const rankOrder: RankTier[] = [
  "雀豪1",
  "雀豪2",
  "雀豪3",
  "雀聖1",
  "雀聖2",
  "雀聖3",
];

export const rankConfig: Record<RankTier, { initial: number; promotion: number }> = {
  "雀豪1": { initial: 1400, promotion: 2800 },
  "雀豪2": { initial: 1600, promotion: 3200 },
  "雀豪3": { initial: 1800, promotion: 3600 },
  "雀聖1": { initial: 2000, promotion: 4000 },
  "雀聖2": { initial: 3000, promotion: 6000 },
  "雀聖3": { initial: 4500, promotion: 9000 },
};

export function isRoomAllowedForRank(room: Room, rule: Rule, rankTier: RankTier): boolean {
  return Boolean(rankPointTable[room]?.[rule]?.[rankTier]);
}

export function getRankPoint(
  room: Room,
  rule: Rule,
  rankTier: RankTier,
  rank: Rank
): number {
  const table =
    rankPointTable[room]?.[rule]?.[rankTier] ??
    (room === "王座の間" ? rankPointTable[room]?.[rule]?.["雀聖1"] : undefined);

  if (!table) {
    throw new Error(`順位点テーブル未定義: ${room} ${rule} ${rankTier}`);
  }

  return table[rank];
}

export function calcDanPoint(
  room: Room,
  rule: Rule,
  rankTier: RankTier,
  rank: Rank,
  finalScore: number
): number {
  const rankPoint = getRankPoint(room, rule, rankTier, rank);
  const scoreDiff = Math.ceil((finalScore - 25000) / 1000);

  return rankPoint + scoreDiff;
}

export function calculateNewRank(
  currentRank: RankTier,
  currentPt: number,
  pointChange: number
): { newRank: RankTier; newPt: number } {
  let newPt = currentPt + pointChange;
  let newRank = currentRank;

  const currentConfig = rankConfig[currentRank];

  // 昇段
  if (newPt >= currentConfig.promotion) {
    if (currentRank !== "雀聖3") {
      const rankIndex = rankOrder.indexOf(currentRank);
      newRank = rankOrder[rankIndex + 1];
      newPt = rankConfig[newRank].initial;
    }
  }
  // 降段
  else if (newPt < 0) {
    if (currentRank !== "雀豪1") {
      const rankIndex = rankOrder.indexOf(currentRank);
      newRank = rankOrder[rankIndex - 1];
      newPt = rankConfig[newRank].initial;
    } else {
      newPt = 0; // 雀豪1は降段なし
    }
  }

  return { newRank, newPt };
}

export interface StableRankAccumulator {
  sdNum: number;
  sdDen: number;
}

const STABLE_NON4_BASE: Record<Room, Record<Rule, [number, number, number]>> = {
  玉の間: {
    東風: [70, 35, -5],
    東南: [125, 60, -5],
  },
  王座の間: {
    東風: [75, 35, -5],
    東南: [135, 65, -5],
  },
};

const STABLE_LAST_INTERCEPT: Record<Rule, number> = {
  東風: 85,
  東南: 165,
};

const STABLE_LAST_SLOPE: Record<Rule, number> = {
  東風: 10,
  東南: 15,
};

/**
 * 雀魂・安定段位の分子・分母を1対局分積算（素点補正込み）
 * レベルL: 雀豪1=1, 雀豪2=2, 雀豪3=3, 雀聖1=4, 雀聖2=5, 雀聖3=6
 */
export function accumulateStableRank(
  acc: StableRankAccumulator,
  room: Room,
  rule: Rule,
  rank: Rank,
  finalScore: number,
  includeScoreDiff = true
): void {
  const scoreDiff = includeScoreDiff ? Math.ceil((finalScore - 25000) / 1000) : 0;
  if (rank === 4) {
    acc.sdNum += -STABLE_LAST_INTERCEPT[rule] + scoreDiff;
    acc.sdDen += STABLE_LAST_SLOPE[rule];
  } else {
    acc.sdNum += STABLE_NON4_BASE[room][rule][rank - 1] + scoreDiff;
  }
}

export function computeStableRankLevel(sdNum: number, sdDen: number): number | null {
  return sdDen > 0 ? sdNum / sdDen : null;
}

export function calcStableRankLevelFromRates(
  room: Room,
  rule: Rule,
  rates: [number, number, number, number],
  scoreBonuses: [number, number, number, number],
  includeScoreBonus: boolean
): number | null {
  const base = STABLE_NON4_BASE[room][rule];
  const intercept = STABLE_LAST_INTERCEPT[rule];
  const slope = STABLE_LAST_SLOPE[rule];
  const b = includeScoreBonus ? scoreBonuses : [0, 0, 0, 0];

  const den = rates[3] * slope;
  if (den <= 1e-9) return null;
  const num =
    rates[0] * (base[0] + b[0]) +
    rates[1] * (base[1] + b[1]) +
    rates[2] * (base[2] + b[2]) +
    rates[3] * (-intercept + b[3]);
  return num / den;
}

export function formatStableRank(level: number | null): string {
  if (level === null || !Number.isFinite(level)) return '-';
  const r = Math.round(level * 100) / 100;
  if (r >= 7.0) return '魂天相当';
  if (r >= 4.0) return `雀聖${(r - 3).toFixed(2)}`;
  if (r >= 1.0) return `雀豪${r.toFixed(2)}`;
  if (r >= -2.0) return `雀傑${(r + 3).toFixed(2)}`;
  return '雀士以下';
}
