import React, { useState } from 'react';
import {
  AlertTriangle,
  Info,
  SlidersHorizontal,
  ShieldAlert,
  TrendingUp,
  Coins,
} from 'lucide-react';
import type { RankTier, Room, Rule } from '../types';
import {
  DEFAULT_SCORE_BONUSES,
  type BoundaryInfo,
  type BreakevenInfo,
  type RankDeltas,
  type RankRates,
  type ScoreBonusMode,
  type SimBasis,
  type SimScope,
  type SimStatsSummary,
  type StableRankDetail,
} from '../lib/danSimulator';

const BASIS_OPTIONS: { id: SimBasis; label: string }[] = [
  { id: 'all', label: '全戦' },
  { id: 'recent100', label: '直近100戦' },
  { id: 'recent300', label: '直近300戦' },
  { id: 'recent500', label: '直近500戦' },
  { id: 'custom', label: 'カスタム' },
];

const RANK_LABELS = ['1位', '2位', '3位', '4位'] as const;
const RANK_TEXT_CLASS = [
  'text-emerald-600 dark:text-emerald-400',
  'text-amber-600 dark:text-amber-400',
  'text-purple-600 dark:text-purple-400',
  'text-rose-600 dark:text-rose-400',
] as const;

function formatSigned(val: number, decimals = 0, unit = ''): string {
  const fixed = decimals > 0 ? val.toFixed(decimals) : String(Math.round(val));
  const num = Number(fixed);
  const sign = num > 0 ? '+' : '';
  return `${sign}${fixed}${unit}`;
}

function formatPct(rate: number | null, decimals = 1): string {
  if (rate === null || !Number.isFinite(rate)) return '-';
  return `${(rate * 100).toFixed(decimals)}%`;
}

export const SimulatorControlHeader = React.memo(function SimulatorControlHeader({
  effectiveRoom,
  canThrone,
  onSelectRoom,
  selectedRule,
  onSelectRule,
  basis,
  onSelectBasis,
  scope,
  onToggleScope,
  scoreBonusMode,
  onChangeScoreBonusMode,
  allScopeCount,
  totalRecordsCount,
  recordStats,
}: {
  effectiveRoom: Room;
  canThrone: boolean;
  onSelectRoom: (r: Room) => void;
  selectedRule: Rule;
  onSelectRule: (r: Rule) => void;
  basis: SimBasis;
  onSelectBasis: (b: SimBasis) => void;
  scope: SimScope;
  onToggleScope: () => void;
  scoreBonusMode: ScoreBonusMode;
  onChangeScoreBonusMode: (m: ScoreBonusMode) => void;
  allScopeCount: number;
  totalRecordsCount: number;
  recordStats: SimStatsSummary;
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2">
          {/* 部屋 */}
          <div className="inline-flex bg-slate-200/80 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-300/60 dark:border-slate-700/60">
            {(['玉の間', '王座の間'] as Room[]).map((rm) => {
              const disabled = rm === '王座の間' && !canThrone;
              return (
                <button
                  key={rm}
                  type="button"
                  disabled={disabled}
                  onClick={() => onSelectRoom(rm)}
                  title={disabled ? '王座の間は雀聖1以上から選択できます' : undefined}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    effectiveRoom === rm
                      ? rm === '王座の間'
                        ? 'bg-white dark:bg-slate-700 text-amber-600 dark:text-amber-300 shadow-sm'
                        : 'bg-white dark:bg-slate-700 text-teal-600 dark:text-teal-300 shadow-sm'
                      : disabled
                      ? 'text-slate-400/70 dark:text-slate-600 cursor-not-allowed'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {rm}
                </button>
              );
            })}
          </div>

          {/* ルール */}
          <div className="inline-flex bg-slate-200/80 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-300/60 dark:border-slate-700/60">
            {(['東南', '東風'] as Rule[]).map((rl) => (
              <button
                key={rl}
                type="button"
                onClick={() => onSelectRule(rl)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  selectedRule === rl
                    ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {rl}
              </button>
            ))}
          </div>

          {/* 素点補正モード */}
          <div className="inline-flex bg-slate-200/80 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-300/60 dark:border-slate-700/60">
            {(
              [
                { id: 'actual', label: '素点補正込み' },
                { id: 'none', label: '順位点のみ' },
              ] as { id: ScoreBonusMode; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeScoreBonusMode(opt.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  scoreBonusMode === opt.id
                    ? 'bg-white dark:bg-slate-700 text-cyan-600 dark:text-cyan-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* 基準選択 */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap bg-slate-200/80 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-300/60 dark:border-slate-700/60">
            {BASIS_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSelectBasis(opt.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  basis === opt.id
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {basis !== 'custom' && totalRecordsCount > 0 && (
            <button
              type="button"
              onClick={onToggleScope}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all whitespace-nowrap ${
                scope === 'matched'
                  ? 'border-indigo-300 dark:border-indigo-500/40 bg-indigo-50/70 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
                  : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
              title="基準とする着順分布の集計対象を切替"
            >
              {scope === 'matched'
                ? `同卓のみ(${allScopeCount}戦)`
                : `全卓合算(${totalRecordsCount}戦)`}
            </button>
          )}
        </div>
      </div>

      {basis !== 'custom' && !recordStats.hasRecords && (
        <div className="p-3 rounded-xl bg-amber-50/80 dark:bg-amber-500/10 border border-amber-300/70 dark:border-amber-500/30 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-800 dark:text-amber-200">
          <span className="flex items-center gap-1.5">
            <AlertTriangle size={14} className="shrink-0" />
            {effectiveRoom}・{selectedRule} の対局履歴がありません（仮で均等25%として試算中）。
          </span>
          <div className="flex items-center gap-2">
            {totalRecordsCount > 0 && scope === 'matched' && (
              <button
                type="button"
                onClick={onToggleScope}
                className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold text-[11px]"
              >
                全卓の着順分布を使う
              </button>
            )}
            <button
              type="button"
              onClick={() => onSelectBasis('custom')}
              className="px-2.5 py-1 rounded-lg border border-amber-400/70 bg-white/80 dark:bg-slate-800 text-amber-700 dark:text-amber-300 font-bold text-[11px]"
            >
              カスタム入力へ
            </button>
          </div>
        </div>
      )}

      {basis !== 'custom' && recordStats.hasRecords && recordStats.count < 30 && (
        <div className="p-2.5 rounded-xl bg-slate-100/90 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
          <Info size={13} className="text-indigo-500 dark:text-indigo-400 shrink-0" />
          <span>
            現在のサンプル数は <strong>{recordStats.count}戦</strong>{' '}
            と少なめです。偏りが大きく出るため、全卓合算やカスタム分布での確認もおすすめです。
          </span>
        </div>
      )}
    </div>
  );
});

export const BoundaryAndBreakevenPanel = React.memo(function BoundaryAndBreakevenPanel({
  currentRank,
  currentPt,
  boundary,
  breakeven,
  activeRates,
  activeDeltas,
  stableRank,
  stableRankDetail,
}: {
  currentRank: RankTier;
  currentPt: number;
  boundary: BoundaryInfo;
  breakeven: BreakevenInfo;
  activeRates: RankRates;
  activeDeltas: RankDeltas;
  stableRank: string;
  stableRankDetail: StableRankDetail;
}) {
  const [tooltipPinned, setTooltipPinned] = useState(false);

  const plainTooltip = [
    `配点卓: ${stableRankDetail.tableLabel}`,
    `集計対象: ${stableRankDetail.sourceLabel}`,
    `素点補正: ${stableRankDetail.bonusLabel}`,
    `算出定義: ${stableRankDetail.levelLabel}`,
    ...(stableRankDetail.note ? [`※${stableRankDetail.note}`] : []),
  ].join('\n');
  const initialMarkerPct = Math.max(0, Math.min(100, (boundary.initialPt / boundary.promotionPt) * 100));
  const topPreviewPct = Math.max(0, Math.min(100, (boundary.previewTopPt / boundary.promotionPt) * 100));
  const lastPreviewPct = boundary.isMinRank
    ? null
    : Math.max(0, Math.min(100, (boundary.previewLastPt / boundary.promotionPt) * 100));

  const statusChips: Array<{ label: string; className: string }> = [];
  if (boundary.isPromoteNextTop) {
    statusChips.push({
      label: boundary.isMaxRank ? '次トップで魂天到達' : `次トップで ${boundary.nextRank} 昇段`,
      className: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    });
  }
  if (boundary.isDemoteNextLast) {
    statusChips.push({
      label: `次ラスで ${boundary.prevRank} 降段圏`,
      className: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
    });
  }
  if (boundary.isMinRank) {
    statusChips.push({
      label: '降段なし (0pt下限)',
      className: 'bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300/60 dark:border-slate-700',
    });
  }

  return (
    <div className="rounded-2xl p-4 md:p-5 bg-gradient-to-br from-indigo-500/10 via-white/95 to-white dark:from-indigo-500/15 dark:via-slate-900/70 dark:to-slate-900/50 border border-indigo-200/80 dark:border-indigo-500/30 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-2.5">
          <span className="text-xl md:text-2xl font-black text-slate-800 dark:text-slate-100">
            {currentRank}
          </span>
          <span className="text-xl md:text-2xl font-black text-indigo-600 dark:text-indigo-300 tabular-nums">
            {currentPt}
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 ml-0.5">
              / {boundary.promotionPt}pt
            </span>
          </span>
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400 tabular-nums">
            ({boundary.progressPct.toFixed(1)}%)
          </span>
          <div
            className="relative inline-flex items-center group"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                setTooltipPinned(false);
              }
            }}
          >
            <button
              type="button"
              onClick={() => setTooltipPinned((v) => !v)}
              title={plainTooltip}
              aria-expanded={tooltipPinned}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/15 border border-indigo-500/25 text-xs font-extrabold text-indigo-700 dark:text-indigo-300 tabular-nums transition-colors cursor-help"
            >
              <span>安定段位: {stableRank}</span>
              <Info size={12} className="opacity-75 shrink-0" />
            </button>
            <div
              role="tooltip"
              className={`absolute left-0 top-full mt-1.5 z-40 w-72 max-w-[calc(100vw-3rem)] rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-xl p-3 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed transition-opacity duration-150 ${
                tooltipPinned
                  ? 'opacity-100 pointer-events-auto'
                  : 'opacity-0 pointer-events-none group-hover:opacity-100 group-focus-within:opacity-100'
              }`}
            >
              <div className="font-extrabold text-slate-800 dark:text-slate-100 border-b border-slate-200 dark:border-slate-800 pb-1 mb-1.5 flex items-center gap-1">
                <Info size={12} className="text-indigo-500 shrink-0" />
                <span>安定段位の算出条件</span>
              </div>
              <dl className="space-y-1 tabular-nums">
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400 shrink-0">配点卓</dt>
                  <dd className="font-bold text-slate-800 dark:text-slate-100 text-right">{stableRankDetail.tableLabel}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400 shrink-0">集計対象</dt>
                  <dd className="font-bold text-slate-800 dark:text-slate-100 text-right">{stableRankDetail.sourceLabel}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400 shrink-0">素点補正</dt>
                  <dd className="font-bold text-slate-800 dark:text-slate-100 text-right">{stableRankDetail.bonusLabel}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400 shrink-0">算出定義</dt>
                  <dd className="font-semibold text-indigo-600 dark:text-indigo-300 text-right">{stableRankDetail.levelLabel}</dd>
                </div>
              </dl>
              {stableRankDetail.note && (
                <p className="mt-2 pt-1.5 border-t border-slate-200/80 dark:border-slate-800 text-[10px] text-slate-500 dark:text-slate-400">
                  ※{stableRankDetail.note}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {statusChips.map((chip) => (
            <span
              key={chip.label}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold ${chip.className}`}
            >
              {chip.label}
            </span>
          ))}
        </div>
      </div>

      {/* 進捗ゲージ */}
      <div className="space-y-1.5">
        <div className="relative h-5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-visible border border-slate-300/60 dark:border-slate-700/60">
          {lastPreviewPct !== null && (
            <div
              className="absolute top-0 bottom-0 rounded-l-full bg-rose-500/20"
              style={{
                left: `${lastPreviewPct}%`,
                width: `${Math.max(0, boundary.progressPct - lastPreviewPct)}%`,
              }}
            />
          )}
          <div
            className="absolute top-0 bottom-0 left-0 rounded-full bg-gradient-to-r from-indigo-500 to-cyan-500 transition-all duration-300"
            style={{ width: `${boundary.progressPct}%` }}
          />
          {topPreviewPct > boundary.progressPct && (
            <div
              className="absolute top-0 bottom-0 bg-emerald-500/35 border-r-2 border-emerald-600 dark:border-emerald-400 transition-all"
              style={{
                left: `${boundary.progressPct}%`,
                width: `${Math.max(0, topPreviewPct - boundary.progressPct)}%`,
              }}
            />
          )}
          <div
            className="absolute -top-1 -bottom-1 w-0.5 bg-slate-500/80 dark:bg-slate-300/80"
            style={{ left: `${initialMarkerPct}%` }}
            title={`初期配分 ${boundary.initialPt}pt`}
          />
          {lastPreviewPct !== null && (
            <div
              className="absolute -top-1 -bottom-1 w-0.5 bg-rose-600 dark:bg-rose-400"
              style={{ left: `${lastPreviewPct}%` }}
              title={`次1戦ラス: ${boundary.isDemoteNextLast ? '降段' : `${boundary.previewLastPt}pt`}`}
            />
          )}
          <div
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white dark:bg-slate-900 border-2 border-indigo-600 dark:border-indigo-400 shadow"
            style={{ left: `${boundary.progressPct}%` }}
            title={`現在 ${currentPt}pt`}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
          <span>{boundary.isMinRank ? '0pt（下限）' : '0pt（降段ライン）'}</span>
          <span>
            適用Pt: 1位 {formatSigned(activeDeltas[0])} / 2位 {formatSigned(activeDeltas[1])} / 3位{' '}
            {formatSigned(activeDeltas[2])} / 4位 {formatSigned(activeDeltas[3])}
          </span>
          <span>
            {boundary.promotionPt}pt（{boundary.isMaxRank ? '魂天到達' : `${boundary.nextRank}昇段`}）
          </span>
        </div>
      </div>

      {/* 境界・損益分岐サマリー3枚 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 tabular-nums">
        <div className="rounded-xl p-3 bg-white/90 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/70 space-y-1">
          <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
            <TrendingUp size={13} /> {boundary.isMaxRank ? '魂天ラインまで' : `${boundary.nextRank} 昇段まで`}
          </div>
          <div className="text-xl font-black text-slate-800 dark:text-slate-100">
            あと {boundary.pointsToPromote}
            <span className="text-xs font-semibold text-slate-500 ml-0.5">pt</span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            1位 {boundary.topToPromote ?? '-'}回 / 2位 {boundary.secondToPromote ?? '-'}回相当
          </div>
        </div>

        <div className="rounded-xl p-3 bg-white/90 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/70 space-y-1">
          <div className="text-[11px] font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1">
            <ShieldAlert size={13} /> {boundary.isMinRank ? '降段保護' : `${boundary.prevRank} 降段まで`}
          </div>
          {boundary.isMinRank ? (
            <>
              <div className="text-xl font-black text-slate-700 dark:text-slate-200">降段なし</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">0pt 未満は 0pt で停止</div>
            </>
          ) : (
            <>
              <div className="text-xl font-black text-slate-800 dark:text-slate-100">
                あと {boundary.pointsToDemote}
                <span className="text-xs font-semibold text-slate-500 ml-0.5">pt</span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                ラス {boundary.lastToDemote ?? '-'}回で降段（耐えられるラス {boundary.survivableLasts ?? 0}回）
              </div>
            </>
          )}
        </div>

        <div className="rounded-xl p-3 bg-white/90 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/70 space-y-1 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400 font-semibold">期待Pt / 1戦</span>
            <span
              className={`text-sm font-black ${
                breakeven.evPt > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : breakeven.evPt < 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-700 dark:text-slate-200'
              }`}
            >
              {formatSigned(breakeven.evPt, 1, 'pt')}
              <span className="text-[10px] font-semibold text-slate-400 ml-1">
                ({formatSigned(breakeven.evPer100, 0)}/100戦)
              </span>
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400">許容ラス率上限</span>
            <span className="font-extrabold text-slate-800 dark:text-slate-100">
              {formatPct(breakeven.maxLastRate)}
              {breakeven.maxLastRate !== null && (
                <span
                  className={`ml-1 text-[10px] font-bold ${
                    activeRates[3] <= breakeven.maxLastRate
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  ({formatSigned((activeRates[3] - breakeven.maxLastRate) * 100, 1)}%)
                </span>
              )}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400">必要トップ率</span>
            <span className="font-extrabold text-slate-800 dark:text-slate-100">
              {formatPct(breakeven.minTopRate)}
              {breakeven.minTopRate !== null && (
                <span
                  className={`ml-1 text-[10px] font-bold ${
                    activeRates[0] >= breakeven.minTopRate
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  ({formatSigned((activeRates[0] - breakeven.minTopRate) * 100, 1)}%)
                </span>
              )}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
});

export const CustomDistributionEditor = React.memo(function CustomDistributionEditor({
  customPct,
  customSum,
  activeRates,
  scoreBonusMode,
  customBonuses,
  hasActualRecords,
  onUpdatePct,
  onUpdateBonus,
  onNormalize,
  onLoadActual,
  onResetEven,
  onResetDefaultBonus,
}: {
  customPct: [number, number, number, number];
  customSum: number;
  activeRates: RankRates;
  scoreBonusMode: ScoreBonusMode;
  customBonuses: RankDeltas;
  hasActualRecords: boolean;
  onUpdatePct: (index: number, value: number) => void;
  onUpdateBonus: (index: number, value: number) => void;
  onNormalize: () => void;
  onLoadActual: () => void;
  onResetEven: () => void;
  onResetDefaultBonus: () => void;
}) {
  return (
    <div className="rounded-2xl p-4 bg-slate-50/90 dark:bg-slate-800/50 border border-indigo-200/80 dark:border-indigo-500/30 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-extrabold text-indigo-700 dark:text-indigo-300">
          <SlidersHorizontal size={14} />
          カスタム着順分布（仮想の腕前・改善シナリオ）
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`px-2 py-0.5 rounded-md text-[11px] font-bold tabular-nums ${
              Math.abs(customSum - 100) < 0.05
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
            }`}
          >
            合計 {customSum.toFixed(1)}%
            {Math.abs(customSum - 100) >= 0.05 && '（正規化して計算中）'}
          </span>
          {Math.abs(customSum - 100) >= 0.05 && (
            <button
              type="button"
              onClick={onNormalize}
              className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors"
            >
              100%に自動調整
            </button>
          )}
          {hasActualRecords && (
            <button
              type="button"
              onClick={onLoadActual}
              className="px-2.5 py-1 rounded-lg text-[11px] font-bold border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
            >
              実績を反映
            </button>
          )}
          <button
            type="button"
            onClick={onResetEven}
            className="px-2.5 py-1 rounded-lg text-[11px] font-bold border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          >
            均等25%
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {RANK_LABELS.map((label, i) => (
          <div
            key={label}
            className="rounded-xl p-3 bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700/70 space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className={`text-xs font-extrabold ${RANK_TEXT_CLASS[i]}`}>{label}率</span>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  value={customPct[i]}
                  onChange={(e) => onUpdatePct(i, Number(e.target.value))}
                  aria-label={`${label}率`}
                  className="w-16 px-2 py-1 text-right rounded-lg text-xs font-extrabold tabular-nums bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100"
                />
                <span className="text-[11px] text-slate-500">%</span>
              </div>
            </div>
            <input
              type="range"
              min={0}
              max={60}
              step={0.5}
              value={Math.min(60, customPct[i])}
              onChange={(e) => onUpdatePct(i, Number(e.target.value))}
              aria-label={`${label}率スライダー`}
              className="w-full accent-indigo-600 cursor-pointer"
            />
            <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
              {scoreBonusMode === 'actual' ? (
                <label className="inline-flex items-center gap-1">
                  <span>素点補正</span>
                  <input
                    type="number"
                    min={-60}
                    max={80}
                    step={1}
                    value={customBonuses[i]}
                    onChange={(e) => onUpdateBonus(i, Number(e.target.value))}
                    className="w-12 px-1 py-0.5 text-right rounded bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-[10.5px] font-bold text-slate-700 dark:text-slate-200"
                  />
                  <span>pt</span>
                </label>
              ) : (
                <span>順位点のみ</span>
              )}
              <span>実効 {(activeRates[i] * 100).toFixed(1)}%</span>
            </div>
          </div>
        ))}
      </div>

      {scoreBonusMode === 'actual' && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1">
            <Coins size={12} className="text-amber-500" />
            標準素点補正目安: [{DEFAULT_SCORE_BONUSES.map((v) => formatSigned(v)).join(' / ')}pt]
          </span>
          <button
            type="button"
            onClick={onResetDefaultBonus}
            className="text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
          >
            素点補正を標準値にリセット
          </button>
        </div>
      )}
    </div>
  );
});