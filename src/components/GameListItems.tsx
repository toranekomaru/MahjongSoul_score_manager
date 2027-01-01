import React, { useState, useRef, useEffect } from 'react';
import type { GameRecord, Rank } from '../types';
import {
  RANK_ACTIVE_CLASS,
  RANK_BADGE,
  formatRecordDateTime,
  fromTableCode,
  getTableBadgeClass,
  toDatetimeLocal,
  toTableCode,
  type EditPayload,
  type TableCode,
} from '../lib/uiHelpers';
import { Trash2, Pencil, Check, X } from 'lucide-react';

export interface RowCommonProps {
  record: GameRecord;
  isEditing: boolean;
  onStartEdit: (id: string) => void;
  onCancelEdit: () => void;
  onSaveEdit: (id: string, payload: EditPayload) => void;
  onDelete: (id: string) => void;
}

function GameRowEditor({
  record: r,
  onCancelEdit,
  onSaveEdit,
}: {
  record: GameRecord;
  onCancelEdit: () => void;
  onSaveEdit: (id: string, payload: EditPayload) => void;
}) {
  const [draftDateTime, setDraftDateTime] = useState(() => toDatetimeLocal(r.date, r.time));
  const [draftTable, setDraftTable] = useState<TableCode>(() => toTableCode(r.room, r.rule));
  const [draftRank, setDraftRank] = useState<Rank>(() => r.rank);
  const [draftScoreH, setDraftScoreH] = useState(() => String(Math.round(r.finalScore / 100)));
  const scoreInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    scoreInputRef.current?.focus();
  }, []);

  const parsedH = draftScoreH.trim() === '' || draftScoreH === '-' ? NaN : Number(draftScoreH);
  const isDraftValid =
    draftDateTime.trim() !== '' && Number.isInteger(parsedH) && parsedH >= -2000 && parsedH <= 3000;

  const commitEdit = () => {
    if (!isDraftValid) return;
    const { room, rule } = fromTableCode(draftTable);
    const [dPart, tPart] = draftDateTime.split('T');
    onSaveEdit(r.id, {
      date: dPart,
      time: tPart ? tPart.slice(0, 5) : undefined,
      room,
      rule,
      rank: draftRank,
      finalScore: parsedH * 100,
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitEdit();
    } else if (e.key === 'Escape') {
      onCancelEdit();
    }
  };

  return (
    <tr className="bg-indigo-50/70 dark:bg-indigo-500/10" onKeyDown={handleKeyDown}>
      <td className="px-3 py-2 text-center text-xs font-bold text-indigo-600 dark:text-indigo-300 tabular-nums">
        {r.gameIndex}
      </td>
      <td className="px-2 py-2">
        <input
          type="datetime-local"
          value={draftDateTime}
          onChange={(e) => setDraftDateTime(e.target.value)}
          aria-label="日時"
          className="w-40 px-2 py-1 rounded-lg text-xs font-semibold tabular-nums bg-white dark:bg-slate-800 border border-indigo-400/70 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
        />
      </td>
      <td className="px-2 py-2 text-center">
        <select
          value={draftTable}
          onChange={(e) => setDraftTable(e.target.value as TableCode)}
          aria-label="卓"
          className="px-1.5 py-1 rounded-lg text-xs font-bold bg-white dark:bg-slate-800 border border-indigo-400/70 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
        >
          <option value="玉南">玉南</option>
          <option value="玉東">玉東</option>
          <option value="王南">王南</option>
          <option value="王東">王東</option>
        </select>
      </td>
      <td className="px-2 py-2 text-center">
        <div className="inline-flex gap-0.5">
          {([1, 2, 3, 4] as Rank[]).map((rk) => (
            <button
              key={rk}
              type="button"
              onClick={() => setDraftRank(rk)}
              className={`w-6 h-6 rounded-md text-xs font-extrabold border transition-all ${
                draftRank === rk
                  ? RANK_ACTIVE_CLASS[rk]
                  : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400'
              }`}
            >
              {rk}
            </button>
          ))}
        </div>
      </td>
      <td className="px-2 py-2 text-right">
        <div className="inline-flex items-center gap-0.5">
          <input
            ref={scoreInputRef}
            type="text"
            inputMode="numeric"
            value={draftScoreH}
            onChange={(e) => {
              const raw = e.target.value.replace(/[^0-9-]/g, '');
              setDraftScoreH(raw.replace(/(?!^)-/g, ''));
            }}
            aria-label="最終点数"
            className="w-16 px-2 py-1 rounded-lg text-xs font-extrabold text-right tabular-nums bg-white dark:bg-slate-800 border border-indigo-400/70 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
          />
          <span className="text-[10px] font-bold text-slate-400">00</span>
        </div>
      </td>
      <td className="px-3 py-2 text-center text-xs text-slate-400">—</td>
      <td className="px-3 py-2 text-right text-xs text-slate-400">再計算</td>
      <td className="px-3 py-2 text-center">
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={commitEdit}
            disabled={!isDraftValid}
            className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40 transition-colors"
            title="保存 (Enter)"
            aria-label="保存"
          >
            <Check size={14} />
          </button>
          <button
            type="button"
            onClick={onCancelEdit}
            className="p-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-600 transition-colors"
            title="キャンセル (Esc)"
            aria-label="キャンセル"
          >
            <X size={14} />
          </button>
        </div>
      </td>
    </tr>
  );
}

export const GameRow = React.memo(function GameRow({
  record: r,
  isOdd,
  isEditing,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onDelete,
}: RowCommonProps & { isOdd: boolean }) {
  if (isEditing) {
    return <GameRowEditor record={r} onCancelEdit={onCancelEdit} onSaveEdit={onSaveEdit} />;
  }

  const tableLabel = toTableCode(r.room, r.rule);
  const tableBadgeClass = getTableBadgeClass(tableLabel);
  const formattedDate = formatRecordDateTime(r.date, r.time);

  return (
    <tr
      className={`border-b border-slate-200/70 dark:border-slate-800/60 transition-colors hover:bg-indigo-50/40 dark:hover:bg-slate-800/50 ${
        isOdd ? 'bg-slate-50/50 dark:bg-slate-900/30' : ''
      }`}
    >
      <td className="px-3 py-2.5 text-center text-xs font-bold text-slate-400 dark:text-slate-500 tabular-nums">
        {r.gameIndex}
      </td>
      <td className="px-3 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
        {formattedDate}
      </td>
      <td className="px-3 py-2.5 text-center">
        <span className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-bold border ${tableBadgeClass}`}>
          {tableLabel}
        </span>
      </td>
      <td className="px-3 py-2.5 text-center">
        <span
          className={`inline-flex items-center justify-center w-7 h-7 rounded-lg text-xs font-black border tabular-nums ${
            RANK_BADGE[r.rank] ?? ''
          }`}
        >
          {r.rank}
        </span>
      </td>
      <td className="px-3 py-2.5 text-right text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums">
        {r.finalScore.toLocaleString()}
      </td>
      <td className="px-3 py-2.5 text-center">
        <span className="inline-block px-2 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
          {r.endRank}
        </span>
      </td>
      <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
        <span
          className={`text-xs font-extrabold mr-1.5 ${
            r.pointChanged > 0
              ? 'text-emerald-600 dark:text-emerald-400'
              : r.pointChanged < 0
              ? 'text-rose-600 dark:text-rose-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          {r.pointChanged > 0 ? `+${r.pointChanged}` : r.pointChanged}
        </span>
        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          ({r.endRankPt}pt)
        </span>
      </td>
      <td className="px-3 py-2.5 text-center">
        <div className="inline-flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => onStartEdit(r.id)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-500/10 transition-colors"
            title="編集"
            aria-label="編集"
          >
            <Pencil size={14} />
          </button>
          <button
            type="button"
            onClick={() => onDelete(r.id)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
            title="削除"
            aria-label="削除"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </td>
    </tr>
  );
});

function GameCardEditor({
  record: r,
  onCancelEdit,
  onSaveEdit,
}: {
  record: GameRecord;
  onCancelEdit: () => void;
  onSaveEdit: (id: string, payload: EditPayload) => void;
}) {
  const [draftDateTime, setDraftDateTime] = useState(() => toDatetimeLocal(r.date, r.time));
  const [draftTable, setDraftTable] = useState<TableCode>(() => toTableCode(r.room, r.rule));
  const [draftRank, setDraftRank] = useState<Rank>(() => r.rank);
  const [draftScoreH, setDraftScoreH] = useState(() => String(Math.round(r.finalScore / 100)));

  const parsedH = draftScoreH.trim() === '' || draftScoreH === '-' ? NaN : Number(draftScoreH);
  const isDraftValid =
    draftDateTime.trim() !== '' && Number.isInteger(parsedH) && parsedH >= -2000 && parsedH <= 3000;

  const commitEdit = () => {
    if (!isDraftValid) return;
    const { room, rule } = fromTableCode(draftTable);
    const [dPart, tPart] = draftDateTime.split('T');
    onSaveEdit(r.id, {
      date: dPart,
      time: tPart ? tPart.slice(0, 5) : undefined,
      room,
      rule,
      rank: draftRank,
      finalScore: parsedH * 100,
    });
  };

  return (
    <div className="rounded-xl p-3 bg-indigo-50/70 dark:bg-indigo-500/10 border border-indigo-400/60 space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-extrabold text-indigo-600 dark:text-indigo-300 tabular-nums">
          #{r.gameIndex} を編集
        </span>
        <button
          type="button"
          onClick={onCancelEdit}
          className="p-1 rounded-lg text-slate-500 hover:text-slate-700 dark:hover:text-slate-200"
          aria-label="閉じる"
        >
          <X size={15} />
        </button>
      </div>

      <div className="space-y-2">
        <div>
          <label className="block text-[10.5px] font-bold text-slate-500 dark:text-slate-400 mb-1">日時</label>
          <input
            type="datetime-local"
            value={draftDateTime}
            onChange={(e) => setDraftDateTime(e.target.value)}
            className="glass-input w-full h-9 px-2.5 text-xs font-semibold tabular-nums rounded-xl"
          />
        </div>

        <div>
          <label className="block text-[10.5px] font-bold text-slate-500 dark:text-slate-400 mb-1">卓・ルール</label>
          <div className="grid grid-cols-4 gap-1.5">
            {(['玉南', '玉東', '王南', '王東'] as TableCode[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setDraftTable(code)}
                className={`h-9 rounded-lg text-xs font-extrabold border transition-all ${
                  draftTable === code
                    ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                    : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {code}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-[10.5px] font-bold text-slate-500 dark:text-slate-400 mb-1">順位</label>
          <div className="grid grid-cols-4 gap-1.5">
            {([1, 2, 3, 4] as Rank[]).map((rk) => (
              <button
                key={rk}
                type="button"
                onClick={() => setDraftRank(rk)}
                className={`h-10 rounded-xl text-sm font-extrabold border transition-all ${
                  draftRank === rk
                    ? RANK_ACTIVE_CLASS[rk]
                    : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                }`}
              >
                {rk}位
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-[10.5px] font-bold text-slate-500 dark:text-slate-400 mb-1">
            最終点数（百点単位）
          </label>
          <div className="relative">
            <input
              type="text"
              inputMode="numeric"
              value={draftScoreH}
              onChange={(e) => {
                const raw = e.target.value.replace(/[^0-9-]/g, '');
                setDraftScoreH(raw.replace(/(?!^)-/g, ''));
              }}
              className="glass-input w-full h-10 pl-3 pr-12 text-right text-sm font-extrabold tabular-nums rounded-xl"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">
              00点
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 pt-1">
        <button
          type="button"
          onClick={onCancelEdit}
          className="h-10 rounded-xl text-xs font-bold bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200"
        >
          キャンセル
        </button>
        <button
          type="button"
          onClick={commitEdit}
          disabled={!isDraftValid}
          className="h-10 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40 inline-flex items-center justify-center gap-1"
        >
          <Check size={14} /> 保存する
        </button>
      </div>
    </div>
  );
}

export const GameCard = React.memo(function GameCard({
  record: r,
  isEditing,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onDelete,
}: RowCommonProps) {
  if (isEditing) {
    return <GameCardEditor record={r} onCancelEdit={onCancelEdit} onSaveEdit={onSaveEdit} />;
  }

  const tableLabel = toTableCode(r.room, r.rule);
  const tableBadgeClass = getTableBadgeClass(tableLabel);
  const formattedDate = formatRecordDateTime(r.date, r.time);

  return (
    <div className="rounded-xl p-3 bg-white/95 dark:bg-slate-900/70 border border-slate-200/90 dark:border-slate-700/70 shadow-sm space-y-2.5 tabular-nums">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500">#{r.gameIndex}</span>
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 truncate">
            {formattedDate}
          </span>
          <span
            className={`inline-block px-2 py-0.5 rounded-md text-[10.5px] font-bold border shrink-0 ${tableBadgeClass}`}
          >
            {tableLabel}
          </span>
        </div>
        <div className="inline-flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onStartEdit(r.id)}
            className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-500/10 active:scale-95 transition-all"
            title="編集"
            aria-label="編集"
          >
            <Pencil size={15} />
          </button>
          <button
            type="button"
            onClick={() => onDelete(r.id)}
            className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 hover:bg-rose-500/10 active:scale-95 transition-all"
            title="削除"
            aria-label="削除"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center text-base font-black border shrink-0 ${
            RANK_BADGE[r.rank] ?? ''
          }`}
        >
          {r.rank}
        </div>
        <div className="grid grid-cols-3 gap-2 flex-1 min-w-0">
          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 px-2 py-1.5 text-center">
            <div className="text-[9.5px] font-semibold text-slate-400">±Pt</div>
            <div
              className={`text-xs font-extrabold ${
                r.pointChanged > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : r.pointChanged < 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {r.pointChanged > 0 ? `+${r.pointChanged}` : r.pointChanged}
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 px-2 py-1.5 text-center">
            <div className="text-[9.5px] font-semibold text-slate-400">終了段位</div>
            <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
              {r.endRank}
            </div>
            <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">{r.endRankPt}pt</div>
          </div>
          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 px-2 py-1.5 text-center">
            <div className="text-[9.5px] font-semibold text-slate-400">素点</div>
            <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
              {r.finalScore.toLocaleString()}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});