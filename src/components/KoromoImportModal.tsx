import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { GameRecord, RankTier, Room, Rule } from '../types';
import {
  type KoromoResolvedCandidate,
  MAX_KOROMO_HTML_LENGTH,
  MAX_KOROMO_TEXT_LENGTH,
  parseKoromoClipboard,
  resolveKoromoCandidates,
  saveKoromoPlayer,
} from '../lib/koromoParser';
import {
  RANK_BADGE,
  formatRecordDateTime,
  getTableBadgeClass,
  toTableCode,
} from '../lib/uiHelpers';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ClipboardPaste,
  ExternalLink,
  Info,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  existingRecords: GameRecord[];
  currentRank: RankTier;
  onImport: (records: GameRecord[]) => Promise<void> | void;
  onGoToSettings?: () => void;
}

export default function KoromoImportModal({
  isOpen,
  onClose,
  existingRecords,
  currentRank,
  onImport,
  onGoToSettings,
}: Props) {
  const [rawText, setRawText] = useState('');
  const [rawHtml, setRawHtml] = useState('');
  const [manualPlayer, setManualPlayer] = useState<string | null>(null);
  const [referenceYear, setReferenceYear] = useState<number>(() => new Date().getFullYear());
  const [fallbackRoom, setFallbackRoom] = useState<Room>('玉の間');
  const [fallbackRule, setFallbackRule] = useState<Rule>('東南');
  const [selectionOverrides, setSelectionOverrides] = useState<Record<string, boolean>>({});
  const [clipboardErr, setClipboardErr] = useState('');
  const [importing, setImporting] = useState(false);
  const [importSuccess, setImportSuccess] = useState<{ count: number; isFirstImport: boolean } | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const pastedViaEventRef = useRef(false);

  // Esc キーで閉じる・背景スクロール抑止
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !importing) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, importing, onClose]);

  const parsed = useMemo(() => {
    if (!rawText.trim()) return null;
    return parseKoromoClipboard(rawText, rawHtml || undefined, { referenceYear });
  }, [rawText, rawHtml, referenceYear]);

  const effectivePlayer = useMemo(() => {
    if (manualPlayer !== null) return manualPlayer;
    return parsed?.suggestedPlayer ?? '';
  }, [manualPlayer, parsed]);

  const candidates = useMemo<KoromoResolvedCandidate[]>(() => {
    if (!parsed || !effectivePlayer.trim()) return [];
    return resolveKoromoCandidates(parsed, effectivePlayer, existingRecords, {
      fallbackRoom,
      fallbackRule,
      currentRank,
    });
  }, [parsed, effectivePlayer, existingRecords, fallbackRoom, fallbackRule, currentRank]);

  const isSelected = (c: KoromoResolvedCandidate): boolean =>
    Object.prototype.hasOwnProperty.call(selectionOverrides, c.key)
      ? selectionOverrides[c.key]
      : c.status === 'new';

  const summary = useMemo(() => {
    let newCount = 0;
    let exactCount = 0;
    let nearCount = 0;
    let selectedCount = 0;
    let mismatchCount = 0;
    for (const c of candidates) {
      if (c.status === 'new') newCount += 1;
      else if (c.status === 'exact') exactCount += 1;
      else nearCount += 1;
      const selected = Object.prototype.hasOwnProperty.call(selectionOverrides, c.key)
        ? selectionOverrides[c.key]
        : c.status === 'new';
      if (selected) {
        selectedCount += 1;
      }
      if (c.rankMismatchWarning) mismatchCount += 1;
    }
    return { newCount, exactCount, nearCount, selectedCount, mismatchCount };
  }, [candidates, selectionOverrides]);

  if (!isOpen) return null;

  const resetInput = () => {
    setRawText('');
    setRawHtml('');
    setManualPlayer(null);
    setSelectionOverrides({});
    setClipboardErr('');
    setImportSuccess(null);
    setTimeout(() => textareaRef.current?.focus(), 0);
  };

  const handleClose = () => {
    if (importing) return;
    resetInput();
    onClose();
  };

  const handlePasteEvent = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    setClipboardErr('');
    setImportSuccess(null);
    const html = e.clipboardData?.getData('text/html') ?? '';
    pastedViaEventRef.current = true;
    setRawHtml(html.length <= MAX_KOROMO_HTML_LENGTH ? html : '');
    setManualPlayer(null);
    setSelectionOverrides({});
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const next = e.target.value;
    if (next.length > MAX_KOROMO_TEXT_LENGTH) {
      pastedViaEventRef.current = false;
      setRawHtml('');
      setClipboardErr('貼り付けデータが大きすぎます（上限 1MB）。対局履歴を分割してコピーしてください。');
      return;
    }
    setRawText(next);
    setClipboardErr('');
    setImportSuccess(null);
    if (pastedViaEventRef.current) {
      pastedViaEventRef.current = false;
    } else {
      // 手動編集時は古いHTMLメタとの不整合を防ぐためクリア
      setRawHtml('');
    }
    if (!next.trim()) {
      setManualPlayer(null);
      setSelectionOverrides({});
    }
  };

  const handleReadClipboard = async () => {
    setClipboardErr('');
    setImportSuccess(null);
    try {
      if (!navigator.clipboard) {
        setClipboardErr('このブラウザでは自動貼り付けが利用できません。下の欄に Ctrl+V で貼り付けてください。');
        textareaRef.current?.focus();
        return;
      }

      let plain = '';
      let html = '';

      if (typeof navigator.clipboard.read === 'function') {
        try {
          const items = await navigator.clipboard.read();
          for (const item of items) {
            if (!html && item.types.includes('text/html')) {
              const blob = await item.getType('text/html');
              html = await blob.text();
            }
            if (!plain && item.types.includes('text/plain')) {
              const blob = await item.getType('text/plain');
              plain = await blob.text();
            }
          }
        } catch {
          // clipboard.read() が拒否・非対応の場合は readText() にフォールバック
          plain = await navigator.clipboard.readText();
        }
      } else {
        plain = await navigator.clipboard.readText();
      }

      if (!plain.trim()) {
        setClipboardErr('クリップボードにテキストが見つかりませんでした。牌譜屋の画面をコピーしてからお試しください。');
        return;
      }

      if (plain.length > MAX_KOROMO_TEXT_LENGTH) {
        setClipboardErr('クリップボードのテキストが大きすぎます（上限 1MB）。対局履歴を分割してコピーしてください。');
        return;
      }

      setRawText(plain);
      setRawHtml(html.length <= MAX_KOROMO_HTML_LENGTH ? html : '');
      setManualPlayer(null);
      setSelectionOverrides({});
    } catch {
      setClipboardErr('クリップボードへのアクセスが許可されませんでした。下の入力欄をクリックして Ctrl+V（または長押し→貼り付け）してください。');
      textareaRef.current?.focus();
    }
  };

  const handleToggleItem = (c: KoromoResolvedCandidate) => {
    const current = isSelected(c);
    setSelectionOverrides((prev) => ({ ...prev, [c.key]: !current }));
  };

  const handleSelectPreset = (mode: 'newOnly' | 'includeNear' | 'none') => {
    const next: Record<string, boolean> = {};
    for (const c of candidates) {
      if (mode === 'newOnly') next[c.key] = c.status === 'new';
      else if (mode === 'includeNear') next[c.key] = c.status === 'new' || c.status === 'near';
      else next[c.key] = false;
    }
    setSelectionOverrides(next);
  };

  const handleExecuteImport = async () => {
    const selectedRecords = candidates
      .filter((c) => isSelected(c))
      .map((c) => c.record);

    if (selectedRecords.length === 0) return;

    const wasEmpty = existingRecords.length === 0;
    setImporting(true);
    setClipboardErr('');
    try {
      if (effectivePlayer.trim()) {
        saveKoromoPlayer(effectivePlayer.trim());
      }
      await onImport(selectedRecords);
      setSelectionOverrides({});
      setImportSuccess({ count: selectedRecords.length, isFirstImport: wasEmpty });
    } catch (err) {
      console.error(err);
      setClipboardErr('データの登録中にエラーが発生しました。');
    } finally {
      setImporting(false);
    }
  };

  const currentYear = new Date().getFullYear();
  const yearOptions = [currentYear, currentYear - 1, currentYear - 2, currentYear - 3];

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="koromo-import-title"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ===== ヘッダー ===== */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0 bg-slate-50/80 dark:bg-slate-900/90">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Sparkles size={17} />
            </div>
            <div className="min-w-0">
              <h2
                id="koromo-import-title"
                className="text-sm sm:text-base font-extrabold text-slate-800 dark:text-slate-100 truncate"
              >
                雀魂牌譜屋から一括取り込み
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                牌譜屋の戦績ページをそのままコピー＆貼り付けでまとめて登録（重複は自動除外）
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={importing}
            aria-label="閉じる"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* ===== 本文（スクロール領域） ===== */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-4">
          {/* ① 使い方ステップ */}
          <div className="rounded-xl p-3 bg-indigo-50/70 dark:bg-indigo-500/10 border border-indigo-200/70 dark:border-indigo-500/25 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <ol className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <li className="flex items-center gap-1.5">
                  <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-indigo-600 text-white text-[10px] font-extrabold">
                    1
                  </span>
                  <span>牌譜屋で自分の戦績ページを開く</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-indigo-600 text-white text-[10px] font-extrabold">
                    2
                  </span>
                  <span>ページ全体（Ctrl+A → Ctrl+C）または対局表をコピー</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-indigo-600 text-white text-[10px] font-extrabold">
                    3
                  </span>
                  <span>下の欄に貼り付け</span>
                </li>
              </ol>
              <a
                href="https://amae-koromo.sapk.ch/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white dark:bg-slate-800 border border-indigo-300 dark:border-indigo-500/40 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-500/20 transition-colors shrink-0"
              >
                <span>雀魂牌譜屋を開く</span>
                <ExternalLink size={12} />
              </a>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-start gap-1.5 leading-relaxed">
              <Info size={13} className="shrink-0 mt-0.5 text-indigo-500 dark:text-indigo-400" />
              <span>
                牌譜屋の履歴表はスクロール表示のため、1回のコピーで表示中のおよそ15〜30戦分を取り込めます。過去分を追加したい場合は少し下にスクロールして同じ手順で貼り付けてください（登録済みの対局は自動でスキップされます）。
              </span>
            </p>
          </div>

          {/* ② 貼り付けエリア */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="koromo-paste-area"
                className="text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                コピーしたテキストをここに貼り付け
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleReadClipboard}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition-colors"
                >
                  <ClipboardPaste size={13} />
                  <span>クリップボードから貼り付け</span>
                </button>
                {rawText && (
                  <button
                    type="button"
                    onClick={resetInput}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                  >
                    <Trash2 size={12} />
                    <span>クリア</span>
                  </button>
                )}
              </div>
            </div>

            <textarea
              id="koromo-paste-area"
              ref={textareaRef}
              rows={rawText ? 4 : 5}
              value={rawText}
              onPaste={handlePasteEvent}
              onChange={handleTextChange}
              placeholder={'例:\n玉\n一\n[豪2] プレイヤー名 [42300]\n[豪1] 相手A [28100]\n[聖1] 相手B [19400]\n[豪3] 相手C [10200]\n2026/12/25 23:15\n\n※ ページ丸ごと（Ctrl+A → Ctrl+C）貼り付けても自動で履歴部分だけを抽出します'}
              className="glass-input w-full text-xs font-mono leading-relaxed resize-y"
            />

            {clipboardErr && (
              <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2">
                <AlertCircle size={14} className="shrink-0 mt-0.5" />
                <span>{clipboardErr}</span>
              </div>
            )}

            {importSuccess && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-200 text-xs space-y-2">
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 font-bold">
                    <CheckCircle2 size={15} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>{importSuccess.count}件の対局データを取り込みました！</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={resetInput}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors"
                    >
                      クリアして次の範囲を取り込む
                    </button>
                    {importSuccess.isFirstImport && onGoToSettings && (
                      <button
                        type="button"
                        onClick={() => {
                          handleClose();
                          onGoToSettings();
                        }}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-bold border border-emerald-500/40 bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-slate-700 transition-colors"
                      >
                        初期設定を確認
                      </button>
                    )}
                  </div>
                </div>
                {importSuccess.isFirstImport && (
                  <p className="text-[11px] text-emerald-700/90 dark:text-emerald-300/90">
                    ※ 途中からの対局データを取り込んだ場合は、「初期設定」タブで最も古い対局開始時点の段位・Ptを設定すると、現在の段位・Pt推移が正確に一致します。
                  </p>
                )}
              </div>
            )}
          </div>

          {/* ③ 解析結果 */}
          {parsed && parsed.matches.length === 0 && (
            <div className="p-3.5 rounded-xl bg-amber-50/90 dark:bg-amber-500/10 border border-amber-300/70 dark:border-amber-500/30 text-amber-800 dark:text-amber-200 text-xs space-y-1.5">
              <div className="flex items-center gap-1.5 font-bold">
                <AlertTriangle size={15} className="shrink-0" />
                <span>
                  {parsed.unsupportedCount > 0
                    ? `対象外の対局のみ検出されました（${parsed.unsupportedDetails.join(' / ')}）`
                    : '玉の間・王座の間の対局履歴を認識できませんでした'}
                </span>
              </div>
              <p className="text-[11px] opacity-90 leading-relaxed">
                {parsed.unsupportedCount > 0
                  ? '本アプリは四人麻雀の「玉の間」「王座の間」のみ対応しています。牌譜屋で「四人玉/王座」ページを開いてコピーしてください。'
                  : '牌譜屋のプレイヤー詳細ページで、下の対局履歴テーブルが画面に表示されている状態でコピーしてください（日本語・英語・中国語いずれの表示にも対応しています）。'}
              </p>
            </div>
          )}

          {parsed && parsed.matches.length > 0 && (
            <div className="space-y-3">
              {/* 対象プレイヤー選択 */}
              <div className="rounded-xl p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                    <UserCheck size={14} className="text-indigo-500 dark:text-indigo-400" />
                    <span>対象プレイヤー（あなたの雀魂名）</span>
                    {parsed.suggestedPlayer && effectivePlayer === parsed.suggestedPlayer && (
                      <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">
                        自動検出
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={effectivePlayer}
                    onChange={(e) => {
                      setManualPlayer(e.target.value);
                      setSelectionOverrides({});
                    }}
                    placeholder="プレイヤー名を選択または入力"
                    aria-label="対象プレイヤー名"
                    className="glass-input h-8 px-2.5 text-xs font-bold w-full sm:w-56"
                  />
                </div>

                {/* プレイヤー候補チップ */}
                {parsed.playerCandidates.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10.5px] font-bold text-slate-400 mr-0.5">候補:</span>
                    {parsed.playerCandidates.slice(0, 8).map((cand) => {
                      const active = effectivePlayer === cand.nickname;
                      return (
                        <button
                          key={cand.nickname}
                          type="button"
                          onClick={() => {
                            setManualPlayer(cand.nickname);
                            setSelectionOverrides({});
                          }}
                          className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border transition-colors ${
                            active
                              ? 'bg-indigo-600 border-indigo-600 text-white'
                              : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:border-indigo-400'
                          }`}
                        >
                          {cand.nickname}
                          <span className={`ml-1 text-[10px] ${active ? 'text-indigo-100' : 'text-slate-400'}`}>
                            ({cand.matchCount}戦)
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* 条件付き補助設定：モバイル年省略 / モード列欠落 */}
                {(parsed.hasInferredYear || parsed.hasMissingMode) && (
                  <div className="pt-2 border-t border-slate-200/80 dark:border-slate-700/80 flex flex-wrap items-center gap-3 text-[11px]">
                    {parsed.hasInferredYear && (
                      <div className="flex items-center gap-1.5 text-amber-700 dark:text-amber-300 font-semibold">
                        <AlertTriangle size={13} className="shrink-0" />
                        <span>年省略の日付あり（基準年）:</span>
                        <select
                          value={referenceYear}
                          onChange={(e) => {
                            setReferenceYear(Number(e.target.value));
                            setSelectionOverrides({});
                          }}
                          className="glass-input h-7 px-2 py-0 text-xs font-bold"
                        >
                          {yearOptions.map((y) => (
                            <option key={y} value={y}>
                              {y}年
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {parsed.hasMissingMode && (
                      <div className="flex flex-wrap items-center gap-1.5 text-amber-700 dark:text-amber-300 font-semibold">
                        <AlertTriangle size={13} className="shrink-0" />
                        <span>部屋・ルール列なし行の仮設定:</span>
                        <select
                          value={fallbackRoom}
                          onChange={(e) => {
                            setFallbackRoom(e.target.value as Room);
                            setSelectionOverrides({});
                          }}
                          className="glass-input h-7 px-2 py-0 text-xs font-bold"
                        >
                          <option value="玉の間">玉の間</option>
                          <option value="王座の間">王座の間</option>
                        </select>
                        <select
                          value={fallbackRule}
                          onChange={(e) => {
                            setFallbackRule(e.target.value as Rule);
                            setSelectionOverrides({});
                          }}
                          className="glass-input h-7 px-2 py-0 text-xs font-bold"
                        >
                          <option value="東南">東南</option>
                          <option value="東風">東風</option>
                        </select>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* サマリー & 一括選択バー */}
              {effectivePlayer.trim() ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold tabular-nums">
                      <span className="px-2 py-0.5 rounded-lg bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                        検出 {candidates.length}件
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                        新規 {summary.newCount}件
                      </span>
                      {summary.exactCount > 0 && (
                        <span className="px-2 py-0.5 rounded-lg bg-slate-500/15 text-slate-600 dark:text-slate-400">
                          登録済み {summary.exactCount}件
                        </span>
                      )}
                      {summary.nearCount > 0 && (
                        <span className="px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300">
                          重複候補 {summary.nearCount}件
                        </span>
                      )}
                      {parsed.unsupportedCount > 0 && (
                        <span
                          title={parsed.unsupportedDetails.join(' / ')}
                          className="px-2 py-0.5 rounded-lg bg-slate-500/10 text-slate-500 dark:text-slate-400 border border-slate-300/60 dark:border-slate-700"
                        >
                          対象外除外 {parsed.unsupportedCount}件
                        </span>
                      )}
                    </div>

                    {candidates.length > 0 && (
                      <div className="flex items-center gap-1.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => handleSelectPreset('newOnly')}
                          className="px-2 py-1 rounded-lg font-bold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-indigo-400 transition-colors"
                        >
                          新規のみ
                        </button>
                        {summary.nearCount > 0 && (
                          <button
                            type="button"
                            onClick={() => handleSelectPreset('includeNear')}
                            className="px-2 py-1 rounded-lg font-bold border border-amber-300 dark:border-amber-500/40 bg-amber-50/70 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-100/70 transition-colors"
                          >
                            重複候補も含む
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleSelectPreset('none')}
                          className="px-2 py-1 rounded-lg font-bold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:border-slate-400 transition-colors"
                        >
                          全解除
                        </button>
                      </div>
                    )}
                  </div>

                  {summary.mismatchCount > 0 && (
                    <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200 text-[11px] flex items-start gap-2">
                      <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                      <span>
                        牌譜屋の順位表示と、選択中プレイヤー（<strong>{effectivePlayer}</strong>）の計算順位が異なる行が {summary.mismatchCount} 件あります。対象プレイヤーがご自身の名前になっているかご確認ください。
                      </span>
                    </div>
                  )}

                  {/* プレビューテーブル */}
                  {candidates.length === 0 ? (
                    <div className="p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500 dark:text-slate-400">
                      「<strong>{effectivePlayer}</strong>」が含まれる対局が見つかりません。上の候補から対象プレイヤーを選択してください。
                    </div>
                  ) : (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 overflow-hidden">
                      <div className="overflow-x-auto max-h-72 overflow-y-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-slate-800/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-700 text-[11px] text-slate-500 dark:text-slate-400">
                            <tr>
                              <th className="py-2 pl-3 pr-1.5 w-8 text-center">取込</th>
                              <th className="py-2 px-2 whitespace-nowrap">開始日時</th>
                              <th className="py-2 px-2 whitespace-nowrap">卓</th>
                              <th className="py-2 px-2 whitespace-nowrap text-center">順位</th>
                              <th className="py-2 px-2 whitespace-nowrap text-right">最終点数</th>
                              <th className="py-2 pl-2 pr-3 whitespace-nowrap">状態</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800 tabular-nums">
                            {candidates.map((c) => {
                              const checked = isSelected(c);
                              const tableCode = toTableCode(c.record.room, c.record.rule);
                              return (
                                <tr
                                  key={c.key}
                                  onClick={() => handleToggleItem(c)}
                                  className={`cursor-pointer transition-colors ${
                                    checked
                                      ? 'bg-white dark:bg-slate-900/40 hover:bg-indigo-50/40 dark:hover:bg-indigo-500/10'
                                      : 'bg-slate-50/70 dark:bg-slate-900/80 opacity-65 hover:opacity-90'
                                  }`}
                                >
                                  <td
                                    className="py-2 pl-3 pr-1.5 text-center"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() => handleToggleItem(c)}
                                      aria-label={`${c.record.date} ${c.record.time} の対局を選択`}
                                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                                    />
                                  </td>
                                  <td className="py-2 px-2 whitespace-nowrap font-semibold text-slate-700 dark:text-slate-200">
                                    <span>{formatRecordDateTime(c.record.date, c.record.time)}</span>
                                    {c.isYearInferred && (
                                      <span
                                        title="年が省略されていたため基準年から補完"
                                        className="ml-1 text-[10px] text-amber-600 dark:text-amber-400"
                                      >
                                        (年補完)
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-2 px-2 whitespace-nowrap">
                                    <span
                                      className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-[10.5px] font-bold border ${getTableBadgeClass(tableCode)}`}
                                    >
                                      {tableCode}
                                    </span>
                                    {c.modeMissing && (
                                      <span className="ml-1 text-[10px] text-amber-600 dark:text-amber-400">
                                        仮
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-2 px-2 whitespace-nowrap text-center">
                                    <span
                                      className={`inline-flex items-center justify-center min-w-[2.2rem] px-1.5 py-0.5 rounded-md text-[11px] font-extrabold border ${RANK_BADGE[c.record.rank]}`}
                                    >
                                      {c.record.rank}位
                                    </span>
                                  </td>
                                  <td className="py-2 px-2 whitespace-nowrap text-right font-bold text-slate-800 dark:text-slate-100">
                                    {c.record.finalScore.toLocaleString()}
                                    <span className="ml-1 text-[10px] font-medium text-slate-400">
                                      [{c.playerLevelTag}]
                                    </span>
                                  </td>
                                  <td className="py-2 pl-2 pr-3">
                                    <div className="flex flex-col gap-0.5">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        {c.status === 'new' && (
                                          <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                                            新規
                                          </span>
                                        )}
                                        {c.status === 'exact' && (
                                          <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-slate-500/15 text-slate-600 dark:text-slate-400">
                                            登録済み
                                          </span>
                                        )}
                                        {c.status === 'near' && (
                                          <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300">
                                            重複候補
                                          </span>
                                        )}
                                        {c.rankMismatchWarning && (
                                          <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-400">
                                            <AlertTriangle size={11} />
                                            順位不一致
                                          </span>
                                        )}
                                      </div>
                                      {c.matchReason && (
                                        <span className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
                                          {c.matchReason}
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="p-3 rounded-xl bg-amber-50/80 dark:bg-amber-500/10 border border-amber-300/60 dark:border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
                  <AlertCircle size={15} className="shrink-0" />
                  <span>上の候補チップから対象プレイヤー（あなたの雀魂名）を選択してください。</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ===== フッター ===== */}
        <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/90 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {candidates.length > 0 ? (
              <span>
                取り込み選択中: <strong className="text-slate-800 dark:text-slate-100 tabular-nums">{summary.selectedCount}件</strong> / {candidates.length}件
              </span>
            ) : (
              <span>※ サーバー通信なし・ブラウザ内で安全に解析します</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClose}
              disabled={importing}
              className="px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
            >
              閉じる
            </button>
            <button
              type="button"
              onClick={handleExecuteImport}
              disabled={importing || summary.selectedCount === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm disabled:opacity-40 disabled:cursor-not-allowed transition-all active:scale-95"
            >
              <Upload size={14} />
              <span>
                {importing
                  ? '取り込み中...'
                  : summary.selectedCount > 0
                  ? `選択した ${summary.selectedCount}件を取り込む`
                  : '取り込む対局を選択'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
