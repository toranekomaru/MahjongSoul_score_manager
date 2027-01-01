import React, { useEffect, useRef, useState } from 'react';
import type { GameRecord, RankTier, SettingsInfo } from '../types';
import { rankConfig, rankOrder } from '../lib/mahjongLogic';
import {
  type BackupSnapshot,
  type RestoreMode,
  MAX_BACKUP_FILE_BYTES,
  exportCurrentBackup,
  loadLastBackupAt,
  parseBackupJson,
  restoreBackupData,
} from '../lib/backup';
import { downloadGamesCsv } from '../lib/recordFilterAndCsv';
import {
  Save,
  Trash2,
  AlertTriangle,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle,
  FileJson,
  ShieldCheck,
  RefreshCw,
  X,
  ClipboardPaste,
  Sparkles,
} from 'lucide-react';

interface Props {
  settings: SettingsInfo;
  records: GameRecord[];
  onSave: (s: SettingsInfo) => Promise<void> | void;
  onClearAll: () => Promise<void> | void;
  onRefresh: () => Promise<void> | void;
  onOpenKoromoImport?: () => void;
}

function formatDateTimeJa(iso: string | null): string {
  if (!iso) return '未実施';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}/${m}/${day} ${hh}:${mm}`;
}

export default function SettingsPanel({ settings, records, onSave, onClearAll, onRefresh, onOpenKoromoImport }: Props) {
  const [initialRank, setInitialRank] = useState<RankTier>(settings.initialRank);
  const [initialPt, setInitialPt] = useState<number>(settings.initialPt);
  const [msg, setMsg] = useState('');

  // バックアップ・復元
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(() => loadLastBackupAt());
  const [exporting, setExporting] = useState(false);
  const [backupMsg, setBackupMsg] = useState('');
  const [backupErr, setBackupErr] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState('');
  const [parsedBackup, setParsedBackup] = useState<BackupSnapshot | null>(null);
  const [restoreMode, setRestoreMode] = useState<RestoreMode>('replace');
  const [overwriteSettingsInMerge, setOverwriteSettingsInMerge] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // 全削除
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [clearMsg, setClearMsg] = useState('');

  useEffect(() => {
    setInitialRank(settings.initialRank);
    setInitialPt(settings.initialPt);
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const maxPt = rankConfig[initialRank].promotion;
    const safePt = Number.isFinite(initialPt)
      ? Math.min(maxPt, Math.max(0, Math.round(initialPt)))
      : rankConfig[initialRank].initial;
    setInitialPt(safePt);
    await onSave({
      id: 1,
      initialRank,
      initialPt: safePt,
    });
    setMsg('設定を保存しました');
    setTimeout(() => setMsg(''), 3000);
  };

  const handleExportCsv = () => {
    setBackupErr('');
    setBackupMsg('');
    try {
      const filename = downloadGamesCsv(records, { filtered: false });
      setBackupMsg(`CSVファイルを出力しました（${filename} / ${records.length}件）。`);
    } catch (err) {
      console.error(err);
      setBackupErr('CSVのエクスポート中にエラーが発生しました。');
    }
  };

  const handleExportBackup = async () => {
    setExporting(true);
    setBackupErr('');
    setBackupMsg('');
    try {
      const { snapshot, filename } = await exportCurrentBackup();
      setLastBackupAt(snapshot.exportedAt);
      setBackupMsg(
        `バックアップを保存しました（${filename} / 対局 ${snapshot.gameRecords.length}件）。`
      );
    } catch (err) {
      console.error(err);
      setBackupErr('バックアップのエクスポート中にエラーが発生しました。');
    } finally {
      setExporting(false);
    }
  };

  const handleBackupFile = async (file: File | undefined) => {
    if (!file) return;
    setBackupErr('');
    setBackupMsg('');
    setSelectedFileName(file.name);
    if (file.size > MAX_BACKUP_FILE_BYTES) {
      setParsedBackup(null);
      setBackupErr('バックアップファイルのサイズが大きすぎます（上限 10MB）。');
      return;
    }
    try {
      const text = await file.text();
      const result = parseBackupJson(text);
      if (!result.ok) {
        setParsedBackup(null);
        setBackupErr(result.error);
        return;
      }
      setParsedBackup(result.data);
      setRestoreMode('replace');
      setOverwriteSettingsInMerge(false);
    } catch {
      setParsedBackup(null);
      setBackupErr('ファイルの読み込みに失敗しました。');
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) await handleBackupFile(file);
  };

  const handleExecuteRestore = async () => {
    if (!parsedBackup) return;
    setRestoring(true);
    setBackupErr('');
    setBackupMsg('');
    try {
      const res = await restoreBackupData(parsedBackup, restoreMode, {
        overwriteSettingsInMerge,
      });
      await onRefresh();
      setBackupMsg(
        restoreMode === 'replace'
          ? `完全復元が完了しました（対局 ${res.totalCount}件）。`
          : `差分追加が完了しました（新規 ${res.addedCount}件追加 / 累計 ${res.totalCount}件）。`
      );
      setParsedBackup(null);
      setSelectedFileName('');
    } catch (err) {
      console.error(err);
      setBackupErr('復元処理中にエラーが発生しました。');
    } finally {
      setRestoring(false);
    }
  };

  const handleClearDatabase = async () => {
    setClearing(true);
    try {
      await onClearAll();
      setConfirmClear(false);
      setClearMsg('すべての対局データを削除しました');
      setTimeout(() => setClearMsg(''), 3500);
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* ===== ① 初期設定フォーム ===== */}
      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
              開始段位
            </label>
            <select
              value={initialRank}
              onChange={(e) => setInitialRank(e.target.value as RankTier)}
              className="glass-input w-full h-10 text-sm font-bold rounded-xl"
            >
              {rankOrder.map((r) => (
                <option key={r} value={r}>
                  {r}（初期 {rankConfig[r].initial} / 昇段 {rankConfig[r].promotion}）
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
                開始ポイント (Pt)
              </label>
              <button
                type="button"
                onClick={() => setInitialPt(rankConfig[initialRank].initial)}
                className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                初期値 ({rankConfig[initialRank].initial}) を入力
              </button>
            </div>
            <input
              type="number"
              min={0}
              max={rankConfig[initialRank].promotion}
              value={initialPt}
              onChange={(e) => setInitialPt(Number(e.target.value))}
              className="glass-input w-full h-10 text-sm font-extrabold tabular-nums rounded-xl"
            />
          </div>
        </div>

        <button type="submit" className="glass-button-primary w-full h-10 text-sm font-bold rounded-xl">
          <Save size={16} />
          初期設定を保存する
        </button>

        {msg && (
          <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5">
            <CheckCircle2 size={15} />
            <span>{msg}</span>
          </div>
        )}
      </form>

      {/* ===== 牌譜屋から一括取り込み ===== */}
      {onOpenKoromoImport && (
        <div className="border-t border-slate-200 dark:border-slate-800 pt-5">
          <div className="rounded-xl p-3.5 bg-indigo-50/70 dark:bg-indigo-500/10 border border-indigo-200/80 dark:border-indigo-500/25 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                <Sparkles size={14} className="text-indigo-500 dark:text-indigo-400" />
                雀魂牌譜屋から一括取り込み
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                牌譜屋（amae-koromo）の戦績ページをコピーして貼り付けるだけで、複数戦をまとめて登録できます（重複自動スキップ）。
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenKoromoImport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition-colors whitespace-nowrap shrink-0"
            >
              <ClipboardPaste size={13} />
              <span>取り込み画面を開く</span>
            </button>
          </div>
        </div>
      )}

      {/* ===== ② バックアップ・復元・CSV出力 ===== */}
      <div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-indigo-500 dark:text-indigo-400" />
              バックアップ・復元 / CSV出力
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              最終バックアップ: <strong>{formatDateTimeJa(lastBackupAt)}</strong>（登録中 {records.length}件）
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportBackup}
              disabled={exporting}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50 transition-colors"
            >
              <Download size={13} />
              JSONバックアップ
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={records.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-400 disabled:opacity-40 transition-colors"
            >
              <Download size={13} />
              全件CSV出力
            </button>
          </div>
        </div>

        {/* ドロップゾーン */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`cursor-pointer rounded-xl border-2 border-dashed p-4 text-center transition-all ${
            isDragging
              ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-500/10'
              : 'border-slate-300 dark:border-slate-700 hover:border-indigo-400 bg-slate-50/60 dark:bg-slate-900/40'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              handleBackupFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <div className="flex flex-col items-center gap-1 text-xs text-slate-600 dark:text-slate-300">
            <Upload size={18} className="text-indigo-500 dark:text-indigo-400" />
            <span className="font-bold">JSONバックアップファイルをドロップ、またはクリックして選択</span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              完全復元または差分追加を選択して安全に復元できます
            </span>
          </div>
        </div>

        {/* 復元プレビュー */}
        {parsedBackup && (
          <div className="rounded-xl p-4 bg-indigo-50/70 dark:bg-indigo-500/10 border border-indigo-300/70 dark:border-indigo-500/30 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-indigo-700 dark:text-indigo-300">
                <FileJson size={15} />
                <span>{selectedFileName || 'バックアップファイル'}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setParsedBackup(null);
                  setSelectedFileName('');
                }}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                aria-label="閉じる"
              >
                <X size={15} />
              </button>
            </div>

            <div className="text-[11px] text-slate-600 dark:text-slate-300 tabular-nums space-y-0.5">
              <div>作成日時: {formatDateTimeJa(parsedBackup.exportedAt)}</div>
              <div>
                対局データ: <strong>{parsedBackup.gameRecords.length}件</strong> / 初期設定:{' '}
                <strong>
                  {parsedBackup.settings.initialRank} ({parsedBackup.settings.initialPt}pt)
                </strong>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRestoreMode('replace')}
                className={`p-2 rounded-xl border text-left text-xs transition-all ${
                  restoreMode === 'replace'
                    ? 'border-indigo-500 bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 font-bold shadow-sm'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                <div>完全復元</div>
                <div className="text-[10px] font-normal opacity-80">現在のデータを上書き</div>
              </button>
              <button
                type="button"
                onClick={() => setRestoreMode('merge')}
                className={`p-2 rounded-xl border text-left text-xs transition-all ${
                  restoreMode === 'merge'
                    ? 'border-emerald-500 bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 font-bold shadow-sm'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                <div>差分追加</div>
                <div className="text-[10px] font-normal opacity-80">未登録の対局のみ追加</div>
              </button>
            </div>

            {restoreMode === 'merge' && (
              <label className="flex items-center gap-2 text-[11px] text-slate-700 dark:text-slate-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={overwriteSettingsInMerge}
                  onChange={(e) => setOverwriteSettingsInMerge(e.target.checked)}
                  className="w-4 h-4 rounded accent-indigo-600"
                />
                <span>初期設定もバックアップの値で上書きする</span>
              </label>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setParsedBackup(null);
                  setSelectedFileName('');
                }}
                className="px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300"
              >
                キャンセル
              </button>
              <button
                type="button"
                onClick={handleExecuteRestore}
                disabled={restoring}
                className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-bold text-white disabled:opacity-50 transition-colors ${
                  restoreMode === 'replace'
                    ? 'bg-indigo-600 hover:bg-indigo-500'
                    : 'bg-emerald-600 hover:bg-emerald-500'
                }`}
              >
                <RefreshCw size={13} className={restoring ? 'animate-spin' : ''} />
                {restoring
                  ? '復元中...'
                  : restoreMode === 'replace'
                  ? '完全復元を実行する'
                  : '差分追加を実行する'}
              </button>
            </div>
          </div>
        )}

        {backupErr && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2">
            <AlertCircle size={15} className="shrink-0 mt-0.5" />
            <span>{backupErr}</span>
          </div>
        )}

        {backupMsg && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs flex items-start gap-2 font-semibold">
            <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
            <span>{backupMsg}</span>
          </div>
        )}
      </div>

      {/* ===== ③ データベース全削除 ===== */}
      <div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
              <Trash2 size={13} /> データベース全削除
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              登録中の対局データ: <strong>{records.length}件</strong>（初期設定の値は保持されます）
            </p>
          </div>
          {!confirmClear && (
            <button
              type="button"
              onClick={() => {
                setConfirmClear(true);
                setClearMsg('');
              }}
              disabled={records.length === 0}
              className="px-3 py-1.5 rounded-xl text-xs font-bold border border-rose-300 dark:border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
            >
              全削除...
            </button>
          )}
        </div>

        {confirmClear && (
          <div className="rounded-xl p-3.5 bg-rose-50/80 dark:bg-rose-500/10 border border-rose-300/70 dark:border-rose-500/30 space-y-3">
            <div className="flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300">
              <AlertTriangle size={15} className="shrink-0 mt-0.5" />
              <span>
                対局データ <strong>{records.length}件</strong> をすべて削除します。この操作は元に戻せません。
              </span>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                disabled={clearing}
                className="px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                キャンセル
              </button>
              <button
                type="button"
                onClick={handleClearDatabase}
                disabled={clearing}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white disabled:opacity-50"
              >
                <Trash2 size={13} />
                {clearing ? '削除中...' : '完全に削除する'}
              </button>
            </div>
          </div>
        )}

        {clearMsg && (
          <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 text-center">
            {clearMsg}
          </p>
        )}
      </div>

      {/* ===== ④ データ保存・外部通信について ===== */}
      <div className="border-t border-slate-200 dark:border-slate-800 pt-4 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed space-y-1">
        <p className="font-bold text-slate-600 dark:text-slate-300">データの保存と外部通信について</p>
        <p>
          対局成績・設定データはすべてご利用ブラウザ内の IndexedDB / localStorage にのみ保存され、外部サーバーへ送信されません。
          なお、サイトの利用状況把握のため Google Analytics（広告パーソナライズ無効）、フォント表示のため Google Fonts へ接続しています。
        </p>
      </div>
    </div>
  );
}