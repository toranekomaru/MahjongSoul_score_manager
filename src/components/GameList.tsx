import { useState, useMemo, useCallback } from 'react';
import type { GameRecord, Rank } from '../types';
import {
  type RankTierFilter,
  type PeriodPreset,
  downloadGamesCsv,
  filterRecordsByPeriodAndRank,
  getAvailableRankTiers,
  getPeriodPresetRange,
  isDateRangeInverted,
} from '../lib/recordFilterAndCsv';
import { GameRow, GameCard } from './GameListItems';
import { toTableCode, type TableCode, type EditPayload } from '../lib/uiHelpers';
import {
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Calendar,
  Download,
  AlertTriangle,
  LayoutGrid,
  Table2,
} from 'lucide-react';

interface Props {
  records: GameRecord[];
  onUpdate: (id: string, updated: Partial<GameRecord>) => Promise<void> | void;
  onDelete: (id: string) => Promise<void> | void;
}

type TableFilter = 'all' | TableCode;
type RankFilter = 'all' | Rank;
type ViewMode = 'card' | 'table';

const VIEW_MODE_STORAGE_KEY = 'mahjongsoul_gamelist_view_mode';

const PERIOD_PRESETS: { id: PeriodPreset; label: string }[] = [
  { id: 'thisMonth', label: '今月' },
  { id: 'lastMonth', label: '先月' },
  { id: 'last30Days', label: '直近30日' },
  { id: 'thisYear', label: '今年' },
];

export default function GameList({ records, onUpdate, onDelete }: Props) {
  const [tableFilter, setTableFilter] = useState<TableFilter>('all');
  const [rankFilter, setRankFilter] = useState<RankFilter>('all');
  const [rankTierFilter, setRankTierFilter] = useState<RankTierFilter>('全段位');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    try {
      const saved = localStorage.getItem(VIEW_MODE_STORAGE_KEY);
      if (saved === 'card' || saved === 'table') return saved;
    } catch { /* ignore storage errors */ }
    return typeof window !== 'undefined' && window.innerWidth < 768 ? 'card' : 'table';
  });

  const changeViewMode = (next: ViewMode) => {
    setViewMode(next);
    try {
      localStorage.setItem(VIEW_MODE_STORAGE_KEY, next);
    } catch { /* ignore storage errors */ }
  };

  const availableRankTiers = useMemo(() => getAvailableRankTiers(records), [records]);
  const effectiveRankTierFilter: RankTierFilter =
    rankTierFilter === '全段位' || availableRankTiers.includes(rankTierFilter)
      ? rankTierFilter
      : '全段位';

  const rangeInverted = isDateRangeInverted(dateFrom, dateTo);

  const filteredRecords = useMemo(() => {
    const byPeriodAndRank = filterRecordsByPeriodAndRank(records, {
      dateFrom,
      dateTo,
      rankFilter: effectiveRankTierFilter,
    });
    return byPeriodAndRank
      .filter((r) => {
        if (tableFilter !== 'all' && toTableCode(r.room, r.rule) !== tableFilter) return false;
        if (rankFilter !== 'all' && r.rank !== rankFilter) return false;
        return true;
      })
      .reverse();
  }, [records, dateFrom, dateTo, effectiveRankTierFilter, tableFilter, rankFilter]);

  const totalCount = filteredRecords.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(page, totalPages);

  const paginatedRecords = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredRecords.slice(start, start + pageSize);
  }, [filteredRecords, safePage, pageSize]);

  const hasFilter =
    tableFilter !== 'all' ||
    rankFilter !== 'all' ||
    effectiveRankTierFilter !== '全段位' ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  const resetAllFilters = () => {
    setTableFilter('all');
    setRankFilter('all');
    setRankTierFilter('全段位');
    setDateFrom('');
    setDateTo('');
    setPage(1);
    setEditingId(null);
  };

  const handleStartEdit = useCallback((id: string) => setEditingId(id), []);
  const handleCancelEdit = useCallback(() => setEditingId(null), []);
  const handleSaveEdit = useCallback(
    async (id: string, payload: EditPayload) => {
      await onUpdate(id, payload);
      setEditingId(null);
    },
    [onUpdate]
  );

  const handleDelete = useCallback(
    (id: string) => {
      if (window.confirm('この対局データを削除しますか？\n以降の段位・Ptも自動で再計算されます。')) {
        onDelete(id);
      }
    },
    [onDelete]
  );

  if (records.length === 0) {
    return (
      <div className="py-14 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/30">
        <p className="text-sm font-bold text-slate-600 dark:text-slate-300">まだ対局履歴がありません</p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          上部のクイック入力フォームから最初の対局を記録してください。
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* フィルターバー */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2">
          {/* 卓フィルター */}
          <div className="inline-flex bg-slate-200/80 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-300/60 dark:border-slate-700/60">
            {(['all', '玉南', '玉東', '王南', '王東'] as TableFilter[]).map((item) => {
              const isSelected = tableFilter === item;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => {
                    setTableFilter(tableFilter === item ? 'all' : item);
                    setPage(1);
                    setEditingId(null);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                    isSelected
                      ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {item === 'all' ? '全卓' : item}
                </button>
              );
            })}
          </div>

          {/* 順位フィルター */}
          <div className="inline-flex bg-slate-200/80 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-300/60 dark:border-slate-700/60">
            {(['all', 1, 2, 3, 4] as const).map((item) => {
              const isSelected = rankFilter === item;
              const activeText =
                item === 1
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : item === 2
                  ? 'text-amber-600 dark:text-amber-400'
                  : item === 3
                  ? 'text-purple-600 dark:text-purple-400'
                  : item === 4
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-indigo-600 dark:text-indigo-300';
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => {
                    setRankFilter(rankFilter === item ? 'all' : item);
                    setPage(1);
                    setEditingId(null);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                    isSelected
                      ? `bg-white dark:bg-slate-700 ${activeText} shadow-sm`
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {item === 'all' ? '全順位' : `${item}位`}
                </button>
              );
            })}
          </div>
        </div>

        {/* 件数・表示切替・CSV */}
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="font-semibold tabular-nums">
            {totalCount === records.length ? `全${records.length}件` : `${totalCount} / ${records.length}件`}
          </span>
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
              setEditingId(null);
            }}
            className="glass-input text-xs font-bold py-1 px-2 h-8"
            aria-label="1ページの表示件数"
          >
            <option value={50}>50件</option>
            <option value={100}>100件</option>
            <option value={200}>200件</option>
          </select>
          {hasFilter && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-rose-500 dark:hover:text-rose-400 transition-colors"
            >
              <RotateCcw size={12} />
              <span>クリア</span>
            </button>
          )}
          <div className="inline-flex bg-slate-200/80 dark:bg-slate-800/80 p-0.5 rounded-lg border border-slate-300/60 dark:border-slate-700/60">
            <button
              type="button"
              onClick={() => changeViewMode('card')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-bold transition-all ${
                viewMode === 'card'
                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
              title="カード表示"
              aria-label="カード表示"
            >
              <LayoutGrid size={13} />
              <span className="hidden sm:inline">カード</span>
            </button>
            <button
              type="button"
              onClick={() => changeViewMode('table')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-bold transition-all ${
                viewMode === 'table'
                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
              title="テーブル表示"
              aria-label="テーブル表示"
            >
              <Table2 size={13} />
              <span className="hidden sm:inline">表</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => downloadGamesCsv([...filteredRecords].reverse(), { filtered: hasFilter })}
            disabled={totalCount === 0}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-300 disabled:opacity-40 transition-colors"
            title="表示中の履歴をCSV出力"
          >
            <Download size={13} />
            <span className="hidden sm:inline">CSV</span>
          </button>
        </div>

        {/* 2段目: 期間・段位フィルター */}
        <div className="w-full flex flex-wrap items-center gap-2 pt-1">
          <div className="inline-flex items-center gap-1.5 text-xs">
            <Calendar size={13} className="text-indigo-500 dark:text-indigo-400 shrink-0" />
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
                setEditingId(null);
              }}
              aria-label="開始日"
              className="glass-input h-8 px-2 py-1 text-xs font-semibold tabular-nums rounded-lg"
            />
            <span className="text-slate-400 font-bold">〜</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
                setEditingId(null);
              }}
              aria-label="終了日"
              className="glass-input h-8 px-2 py-1 text-xs font-semibold tabular-nums rounded-lg"
            />
          </div>

          <div className="inline-flex flex-wrap items-center gap-1">
            {PERIOD_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  const range = getPeriodPresetRange(p.id);
                  setDateFrom(range.from);
                  setDateTo(range.to);
                  setPage(1);
                  setEditingId(null);
                }}
                className="px-2 py-1 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-300 transition-colors"
              >
                {p.label}
              </button>
            ))}
          </div>

          <select
            value={effectiveRankTierFilter}
            onChange={(e) => {
              setRankTierFilter(e.target.value as RankTierFilter);
              setPage(1);
              setEditingId(null);
            }}
            aria-label="段位フィルター"
            className="glass-input h-8 px-2.5 py-1 text-xs font-bold rounded-lg"
          >
            <option value="全段位">全段位</option>
            {availableRankTiers.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      {rangeInverted && (
        <div className="p-2.5 rounded-xl bg-rose-50/90 dark:bg-rose-500/10 border border-rose-300/70 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
          <AlertTriangle size={14} className="shrink-0" />
          <span>
            開始日（{dateFrom}）が終了日（{dateTo}）より後になっています。日付範囲を確認してください。
          </span>
        </div>
      )}

      {totalCount === 0 ? (
        <div className="py-12 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400">
          <p className="text-sm font-semibold">条件に一致する対局履歴がありません。</p>
          <button
            type="button"
            onClick={resetAllFilters}
            className="mt-2 text-xs text-indigo-600 dark:text-indigo-400 font-bold underline underline-offset-2"
          >
            フィルターを解除する
          </button>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-700/70 bg-white/95 dark:bg-slate-950/70 overflow-hidden">
          {viewMode === 'card' ? (
            <div className="p-2.5 sm:p-3 grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {paginatedRecords.map((r) => (
                <GameCard
                  key={r.id}
                  record={r}
                  isEditing={editingId === r.id}
                  onStartEdit={handleStartEdit}
                  onCancelEdit={handleCancelEdit}
                  onSaveEdit={handleSaveEdit}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left whitespace-nowrap">
                <thead className="bg-slate-100 dark:bg-slate-800/95 text-slate-600 dark:text-slate-300 text-xs font-bold border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className="px-3 py-2.5 text-center w-12">No.</th>
                    <th className="px-3 py-2.5 text-left">日時</th>
                    <th className="px-3 py-2.5 text-center w-20">卓</th>
                    <th className="px-3 py-2.5 text-center w-24">順位</th>
                    <th className="px-3 py-2.5 text-right">最終点数</th>
                    <th className="px-3 py-2.5 text-center">終了段位</th>
                    <th className="px-3 py-2.5 text-right">Pt変動 (累計)</th>
                    <th className="px-3 py-2.5 text-center w-20">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedRecords.map((r, i) => (
                    <GameRow
                      key={r.id}
                      record={r}
                      isOdd={i % 2 === 1}
                      isEditing={editingId === r.id}
                      onStartEdit={handleStartEdit}
                      onCancelEdit={handleCancelEdit}
                      onSaveEdit={handleSaveEdit}
                      onDelete={handleDelete}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {totalPages > 1 && (
            <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                {(safePage - 1) * pageSize + 1}〜{Math.min(safePage * pageSize, totalCount)} / {totalCount}件
              </span>
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPage(1)}
                  disabled={safePage <= 1}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 disabled:opacity-40"
                  aria-label="最初のページ"
                >
                  <ChevronsLeft size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 disabled:opacity-40"
                  aria-label="前のページ"
                >
                  <ChevronLeft size={14} />
                </button>
                <span className="px-2.5 font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 disabled:opacity-40"
                  aria-label="次のページ"
                >
                  <ChevronRight size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setPage(totalPages)}
                  disabled={safePage >= totalPages}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 disabled:opacity-40"
                  aria-label="最後のページ"
                >
                  <ChevronsRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}