import type { GameRecord, Rank, RankTier, Room, Rule, SettingsInfo } from '../types';
import { db, getAllGameRecords, getSettings } from './db';
import { rankConfig, rankOrder } from './mahjongLogic';

const LAST_BACKUP_KEY = 'mahjongsoul_last_backup_at';

export const MAX_BACKUP_FILE_BYTES = 10 * 1024 * 1024; // 10MB
export const MAX_BACKUP_RECORDS = 100_000;
const MAX_RECORD_ID_LENGTH = 200;
const MIN_FINAL_SCORE = -200_000;
const MAX_FINAL_SCORE = 300_000;

export interface BackupSnapshot {
  version: 1;
  app: 'mahjongsoul-score-manager';
  exportedAt: string;
  settings: SettingsInfo;
  gameRecords: GameRecord[];
}

export type RestoreMode = 'replace' | 'merge';

export function loadLastBackupAt(): string | null {
  try {
    return localStorage.getItem(LAST_BACKUP_KEY);
  } catch {
    return null;
  }
}

export async function exportCurrentBackup(): Promise<{ snapshot: BackupSnapshot; filename: string }> {
  const [settings, gameRecords] = await Promise.all([getSettings(), getAllGameRecords()]);
  const exportedAt = new Date().toISOString();
  const snapshot: BackupSnapshot = {
    version: 1,
    app: 'mahjongsoul-score-manager',
    exportedAt,
    settings,
    gameRecords,
  };

  const json = JSON.stringify(snapshot, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
  const filename = `mahjongsoul_backup_${stamp}.json`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  try {
    localStorage.setItem(LAST_BACKUP_KEY, exportedAt);
  } catch {
    // ignore storage quota errors
  }

  return { snapshot, filename };
}

function isRankTier(v: unknown): v is RankTier {
  return typeof v === 'string' && (rankOrder as string[]).includes(v);
}

function isRoom(v: unknown): v is Room {
  return v === '玉の間' || v === '王座の間';
}

function isRule(v: unknown): v is Rule {
  return v === '東風' || v === '東南';
}

function isRank(v: unknown): v is Rank {
  return v === 1 || v === 2 || v === 3 || v === 4;
}

function hasControlChar(s: string): boolean {
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) return true;
  }
  return false;
}

function isValidRecordId(v: unknown): v is string {
  return (
    typeof v === 'string' &&
    v.trim().length > 0 &&
    v.length <= MAX_RECORD_ID_LENGTH &&
    !hasControlChar(v)
  );
}

function isValidYmd(v: unknown): v is string {
  if (typeof v !== 'string') return false;
  const m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (year < 1970 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const d = new Date(year, month - 1, day);
  return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day;
}

function normalizeValidTime(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined;
  const m = v.match(/^(\d{2}):(\d{2})(?::\d{2})?$/);
  if (!m) return undefined;
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return undefined;
  return `${m[1]}:${m[2]}`;
}

function isValidFinalScore(v: unknown): v is number {
  return (
    typeof v === 'number' &&
    Number.isFinite(v) &&
    v >= MIN_FINAL_SCORE &&
    v <= MAX_FINAL_SCORE
  );
}

function normalizeExportedAt(v: unknown): string {
  if (typeof v === 'string' && v.length <= 64 && !Number.isNaN(Date.parse(v))) {
    return v;
  }
  return new Date().toISOString();
}

export function parseBackupJson(
  text: string
): { ok: true; data: BackupSnapshot } | { ok: false; error: string } {
  if (text.length > MAX_BACKUP_FILE_BYTES) {
    return { ok: false, error: 'バックアップファイルのサイズが大きすぎます（上限 10MB）。' };
  }

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'JSONの解析に失敗しました。ファイル形式を確認してください。' };
  }

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'バックアップデータの形式が不正です。' };
  }

  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.gameRecords)) {
    return { ok: false, error: '対局データ配列 (gameRecords) が見つかりません。' };
  }

  if (obj.gameRecords.length > MAX_BACKUP_RECORDS) {
    return {
      ok: false,
      error: `対局データ件数が上限（${MAX_BACKUP_RECORDS.toLocaleString()}件）を超えています。`,
    };
  }

  const validRecords: GameRecord[] = [];
  for (const item of obj.gameRecords) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    if (
      isValidRecordId(rec.id) &&
      isValidYmd(rec.date) &&
      isRank(rec.rank) &&
      isValidFinalScore(rec.finalScore) &&
      isRoom(rec.room) &&
      isRule(rec.rule)
    ) {
      validRecords.push({
        id: rec.id,
        date: rec.date,
        time: normalizeValidTime(rec.time),
        rank: rec.rank,
        finalScore: Math.round(rec.finalScore),
        room: rec.room,
        rule: rec.rule,
        startRank: isRankTier(rec.startRank) ? rec.startRank : '雀豪1',
        pointChanged:
          typeof rec.pointChanged === 'number' && Number.isFinite(rec.pointChanged)
            ? Math.round(rec.pointChanged)
            : 0,
        endRank: isRankTier(rec.endRank) ? rec.endRank : '雀豪1',
        endRankPt:
          typeof rec.endRankPt === 'number' && Number.isFinite(rec.endRankPt)
            ? Math.round(rec.endRankPt)
            : 1400,
      });
    }
  }

  if (obj.gameRecords.length > 0 && validRecords.length === 0) {
    return {
      ok: false,
      error: '有効な形式の対局レコードが見つかりませんでした。ファイル内容を確認してください。',
    };
  }

  const rawSettings =
    obj.settings && typeof obj.settings === 'object' && !Array.isArray(obj.settings)
      ? (obj.settings as Record<string, unknown>)
      : undefined;
  const initialRank: RankTier =
    rawSettings && isRankTier(rawSettings.initialRank) ? rawSettings.initialRank : '雀豪1';
  const maxInitialPt = rankConfig[initialRank].promotion;
  const rawInitialPt =
    rawSettings && typeof rawSettings.initialPt === 'number' && Number.isFinite(rawSettings.initialPt)
      ? Math.round(rawSettings.initialPt)
      : rankConfig[initialRank].initial;
  const settings: SettingsInfo = {
    id: 1,
    initialRank,
    initialPt: Math.min(maxInitialPt, Math.max(0, rawInitialPt)),
  };

  return {
    ok: true,
    data: {
      version: 1,
      app: 'mahjongsoul-score-manager',
      exportedAt: normalizeExportedAt(obj.exportedAt),
      settings,
      gameRecords: validRecords,
    },
  };
}

export async function restoreBackupData(
  snapshot: BackupSnapshot,
  mode: RestoreMode,
  opts?: { overwriteSettingsInMerge?: boolean }
): Promise<{ addedCount: number; totalCount: number }> {
  if (mode === 'replace') {
    await db.transaction('rw', db.gameRecords, db.settings, async () => {
      await db.gameRecords.clear();
      await db.settings.put(snapshot.settings);
      if (snapshot.gameRecords.length > 0) {
        await db.gameRecords.bulkPut(snapshot.gameRecords);
      }
    });
    return { addedCount: snapshot.gameRecords.length, totalCount: snapshot.gameRecords.length };
  }

  // merge mode（トランザクション内で原子的マージ）
  return await db.transaction('rw', db.gameRecords, db.settings, async () => {
    const existing = await db.gameRecords.orderBy('date').toArray();
    const existingIds = new Set(existing.map((r) => r.id));
    const newOnes = snapshot.gameRecords.filter((r) => !existingIds.has(r.id));
    if (newOnes.length > 0) {
      await db.gameRecords.bulkPut(newOnes);
    }
    if (opts?.overwriteSettingsInMerge) {
      await db.settings.put(snapshot.settings);
    }
    return { addedCount: newOnes.length, totalCount: existing.length + newOnes.length };
  });
}