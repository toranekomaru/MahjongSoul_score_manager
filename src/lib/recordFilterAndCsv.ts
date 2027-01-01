import type { GameRecord, RankTier } from '../types';
import { rankOrder } from './mahjongLogic';

export type RankTierFilter = '全段位' | RankTier;
export type PeriodPreset = 'thisMonth' | 'lastMonth' | 'last30Days' | 'thisYear';

function formatYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getPeriodPresetRange(preset: PeriodPreset, now = new Date()): { from: string; to: string } {
  const y = now.getFullYear();
  const m = now.getMonth();
  switch (preset) {
    case 'thisMonth': {
      const from = new Date(y, m, 1);
      return { from: formatYmd(from), to: formatYmd(now) };
    }
    case 'lastMonth': {
      const from = new Date(y, m - 1, 1);
      const to = new Date(y, m, 0);
      return { from: formatYmd(from), to: formatYmd(to) };
    }
    case 'last30Days': {
      const from = new Date(now);
      from.setDate(from.getDate() - 29);
      return { from: formatYmd(from), to: formatYmd(now) };
    }
    case 'thisYear': {
      const from = new Date(y, 0, 1);
      return { from: formatYmd(from), to: formatYmd(now) };
    }
  }
}

export function isDateRangeInverted(dateFrom: string, dateTo: string): boolean {
  return Boolean(dateFrom && dateTo && dateFrom > dateTo);
}

export function getAvailableRankTiers(records: GameRecord[]): RankTier[] {
  const set = new Set<RankTier>();
  for (const r of records) {
    set.add(r.startRank);
  }
  return rankOrder.filter((tier) => set.has(tier));
}

export function filterRecordsByPeriodAndRank(
  records: GameRecord[],
  opts: { dateFrom: string; dateTo: string; rankFilter: RankTierFilter }
): GameRecord[] {
  const { dateFrom, dateTo, rankFilter } = opts;
  if (isDateRangeInverted(dateFrom, dateTo)) return [];
  return records.filter((r) => {
    if (rankFilter !== '全段位' && r.startRank !== rankFilter) return false;
    const d = r.date.slice(0, 10);
    if (dateFrom && d < dateFrom) return false;
    if (dateTo && d > dateTo) return false;
    return true;
  });
}

export function escapeCsvCell(v: string | number): string {
  if (typeof v === 'number') {
    return Number.isFinite(v) ? String(v) : '';
  }
  let s = String(v);
  // CSV Formula Injection 対策: 表計算ソフトで数式として解釈され得る先頭文字を無害化
  if (/^[\t\r\n ]*[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function downloadGamesCsv(
  records: GameRecord[],
  options?: { filtered?: boolean }
): string {
  const header = ['No', '日付', '時刻', '部屋', 'ルール', '順位', '最終点数', '開始段位', 'Pt変動', '終了段位', '終了Pt'];
  const rows = records.map((r, i) => [
    r.gameIndex ?? i + 1,
    r.date,
    r.time ?? '',
    r.room,
    r.rule,
    r.rank,
    r.finalScore,
    r.startRank,
    r.pointChanged,
    r.endRank,
    r.endRankPt,
  ]);
  const csvBody = [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
  const bom = '\uFEFF';
  const blob = new Blob([bom + csvBody], { type: 'text/csv;charset=utf-8;' });
  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const suffix = options?.filtered ? '_filtered' : '';
  const filename = `mahjongsoul_records_${stamp}${suffix}.csv`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  return filename;
}