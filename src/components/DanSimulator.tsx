import React, { useMemo, useState, useCallback, useDeferredValue } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { TrendingUp, TrendingDown, Clock } from 'lucide-react';
import type { GameRecord, RankTier, Room, Rule, SettingsInfo } from '../types';
import { calcStableRankLevelFromRates, formatStableRank } from '../lib/mahjongLogic';
import {
  DEFAULT_SCORE_BONUSES,
  calcBoundaryInfo,
  calcBreakeven,
  getDefaultRoomAndRule,
  getEffectiveDeltas,
  isValidRoomForRank,
  normalizeRates,
  runRankDpSimulation,
  summarizeRecordsForSim,
  type RankDeltas,
  type RankRates,
  type ScoreBonusMode,
  type SimBasis,
  type SimScope,
  type StableRankDetail,
} from '../lib/danSimulator';
import {
  SimulatorControlHeader,
  BoundaryAndBreakevenPanel,
  CustomDistributionEditor,
} from './DanSimulatorControls';
import DanProbHistoryChart from './DanProbHistoryChart';

interface Props {
  records: GameRecord[];
  currentRank: RankTier;
  currentPt: number;
  settings?: SettingsInfo;
  isDark?: boolean;
}

interface TooltipPayloadItem {
  dataKey?: string;
  value?: number;
}

function ProbTooltip({
  active,
  payload,
  label,
  isMaxRank,
  isMinRank,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: number;
  isMaxRank: boolean;
  isMinRank: boolean;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const promo = payload.find((p) => p.dataKey === 'promoteProb')?.value ?? 0;
  const demo = payload.find((p) => p.dataKey === 'demoteProb')?.value ?? 0;
  const stay = Math.max(0, Math.round((100 - promo - demo) * 10) / 10);

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 shadow-lg px-3 py-2 text-xs tabular-nums space-y-1">
      <div className="font-extrabold text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-800 pb-1">
        {label}戦後
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-emerald-600 dark:text-emerald-400 font-bold">
          {isMaxRank ? '魂天到達' : '昇段済'}
        </span>
        <span className="font-extrabold text-slate-800 dark:text-slate-100">{promo.toFixed(1)}%</span>
      </div>
      {!isMinRank && (
        <div className="flex items-center justify-between gap-4">
          <span className="text-rose-600 dark:text-rose-400 font-bold">降段済</span>
          <span className="font-extrabold text-slate-800 dark:text-slate-100">{demo.toFixed(1)}%</span>
        </div>
      )}
      <div className="flex items-center justify-between gap-4">
        <span className="text-slate-500 dark:text-slate-400 font-semibold">同段継続</span>
        <span className="font-bold text-slate-600 dark:text-slate-300">{stay.toFixed(1)}%</span>
      </div>
    </div>
  );
}

const DanSimulator = React.memo(function DanSimulator({
  records,
  currentRank,
  currentPt,
  settings,
  isDark = false,
}: Props) {
  const initialRR = getDefaultRoomAndRule(records, currentRank);

  const [selectedRoom, setSelectedRoom] = useState<Room>(initialRR.room);
  const [selectedRule, setSelectedRule] = useState<Rule>(initialRR.rule);
  const [basis, setBasis] = useState<SimBasis>(records.length > 0 ? 'all' : 'custom');
  const [scope, setScope] = useState<SimScope>('matched');
  const [scoreBonusMode, setScoreBonusMode] = useState<ScoreBonusMode>('actual');
  const [customPct, setCustomPct] = useState<[number, number, number, number]>([25, 25, 25, 25]);
  const [customBonuses, setCustomBonuses] = useState<RankDeltas>([...DEFAULT_SCORE_BONUSES]);

  const canThrone = isValidRoomForRank('王座の間', currentRank);
  const effectiveRoom: Room = selectedRoom === '王座の間' && !canThrone ? '玉の間' : selectedRoom;

  const recordStats = useMemo(() => {
    const b = basis === 'custom' ? 'all' : basis;
    return summarizeRecordsForSim(records, effectiveRoom, selectedRule, b, scope);
  }, [records, effectiveRoom, selectedRule, basis, scope]);

  const allScopeCount = useMemo(
    () => records.filter((r) => r.room === effectiveRoom && r.rule === selectedRule).length,
    [records, effectiveRoom, selectedRule]
  );

  const customSum = useMemo(
    () => Math.round((customPct[0] + customPct[1] + customPct[2] + customPct[3]) * 10) / 10,
    [customPct]
  );

  const activeRates: RankRates = useMemo(() => {
    if (basis === 'custom') {
      return normalizeRates([
        customPct[0] / 100,
        customPct[1] / 100,
        customPct[2] / 100,
        customPct[3] / 100,
      ]);
    }
    if (!recordStats.hasRecords) return [0.25, 0.25, 0.25, 0.25];
    return recordStats.rates;
  }, [basis, customPct, recordStats]);

  const activeScoreBonuses: RankDeltas = useMemo(() => {
    if (basis === 'custom') return customBonuses;
    return recordStats.avgScoreBonuses;
  }, [basis, customBonuses, recordStats.avgScoreBonuses]);

  const exactScoreBonuses: RankDeltas = useMemo(() => {
    if (basis === 'custom') return customBonuses;
    return recordStats.exactAvgScoreBonuses;
  }, [basis, customBonuses, recordStats.exactAvgScoreBonuses]);

  const activeDeltas: RankDeltas = useMemo(
    () =>
      getEffectiveDeltas(
        effectiveRoom,
        selectedRule,
        currentRank,
        scoreBonusMode,
        activeScoreBonuses
      ),
    [effectiveRoom, selectedRule, currentRank, scoreBonusMode, activeScoreBonuses]
  );

  const activeAvgRank = useMemo(() => {
    if (basis === 'custom') {
      return activeRates[0] * 1 + activeRates[1] * 2 + activeRates[2] * 3 + activeRates[3] * 4;
    }
    return recordStats.avgRank;
  }, [basis, activeRates, recordStats.avgRank]);

  const boundary = useMemo(
    () => calcBoundaryInfo(currentRank, currentPt, activeDeltas),
    [currentRank, currentPt, activeDeltas]
  );

  const breakeven = useMemo(
    () => calcBreakeven(activeDeltas, activeRates),
    [activeDeltas, activeRates]
  );

  const activeStableRankInfo = useMemo(() => {
    const useActualDirect = basis !== 'custom' && recordStats.hasRecords;
    const level = useActualDirect
      ? scoreBonusMode === 'actual'
        ? recordStats.stableRankLevelWithBonus
        : recordStats.stableRankLevelNoBonus
      : calcStableRankLevelFromRates(
          effectiveRoom,
          selectedRule,
          activeRates,
          exactScoreBonuses,
          scoreBonusMode === 'actual'
        );
    const label = formatStableRank(level);
    const basisLabel =
      basis === 'all'
        ? '全戦'
        : basis === 'recent100'
        ? '直近100戦'
        : basis === 'recent300'
        ? '直近300戦'
        : basis === 'recent500'
        ? '直近500戦'
        : 'カスタム';

    const tableLabel =
      useActualDirect && scope === 'allTables'
        ? '各対局の実卓・実ルール'
        : `${effectiveRoom} ${selectedRule}`;

    const sourceLabel =
      basis === 'custom'
        ? 'カスタム入力値'
        : !recordStats.hasRecords
        ? '均等25% (対象データなし)'
        : `${scope === 'matched' ? '同卓のみ' : '全卓合算'}・${basisLabel} (${recordStats.count}戦)`;

    const bonusLabel =
      scoreBonusMode === 'actual'
        ? basis === 'custom'
          ? '込み (カスタム設定値)'
          : '込み (各対局の実素点を直接積算)'
        : 'なし (順位点のみ)';

    const levelLabel =
      level !== null
        ? `期待Pt=0均衡値 (換算Lv.${level.toFixed(2)})`
        : 'ラス0%のため未算出';

    let note: string | undefined;
    if (scoreBonusMode === 'none') {
      note = '基本集計の安定段位は常に素点補正込みで算出されます。';
    } else if (useActualDirect && scope === 'allTables') {
      note = '基本集計（全卓・全体）と同じ式で各対局の実卓・実ルール配点から直接算出しているため一致します。';
    } else if (useActualDirect && scope === 'matched') {
      note = '基本集計で同じ部屋・ルール・期間に絞った値と一致します。';
    } else if (basis === 'custom') {
      note = '入力した着順分布を選択中の卓配点に当てはめて算出しています。';
    }

    const detail: StableRankDetail = {
      tableLabel,
      sourceLabel,
      bonusLabel,
      levelLabel,
      note,
    };
    return { label, detail };
  }, [
    effectiveRoom,
    selectedRule,
    activeRates,
    exactScoreBonuses,
    scoreBonusMode,
    basis,
    scope,
    recordStats.hasRecords,
    recordStats.count,
    recordStats.stableRankLevelWithBonus,
    recordStats.stableRankLevelNoBonus,
  ]);

  const deferredRates = useDeferredValue(activeRates);
  const deferredDeltas = useDeferredValue(activeDeltas);

  const dpResult = useMemo(
    () =>
      runRankDpSimulation({
        rankTier: currentRank,
        point: currentPt,
        deltas: deferredDeltas,
        rates: deferredRates,
        maxGames: 1500,
        chartMaxGames: 500,
      }),
    [currentRank, currentPt, deferredDeltas, deferredRates]
  );

  const updateCustomPct = useCallback((index: number, raw: number) => {
    const val = Number.isFinite(raw) ? Math.max(0, Math.min(100, Math.round(raw * 10) / 10)) : 0;
    setCustomPct((prev) => {
      const next = [...prev] as [number, number, number, number];
      next[index] = val;
      return next;
    });
  }, []);

  const updateCustomBonus = useCallback((index: number, raw: number) => {
    const val = Number.isFinite(raw) ? Math.max(-60, Math.min(80, Math.round(raw))) : 0;
    setCustomBonuses((prev) => {
      const next = [...prev] as RankDeltas;
      next[index] = val;
      return next;
    });
  }, []);

  const handleNormalizeCustom = useCallback(() => {
    const norm = normalizeRates([
      customPct[0] / 100,
      customPct[1] / 100,
      customPct[2] / 100,
      customPct[3] / 100,
    ]);
    const p0 = Math.round(norm[0] * 1000) / 10;
    const p1 = Math.round(norm[1] * 1000) / 10;
    const p2 = Math.round(norm[2] * 1000) / 10;
    const p3 = Math.max(0, Math.round((100 - p0 - p1 - p2) * 10) / 10);
    setCustomPct([p0, p1, p2, p3]);
  }, [customPct]);

  const handleLoadActualToCustom = useCallback(() => {
    const src = summarizeRecordsForSim(records, effectiveRoom, selectedRule, 'all', scope);
    if (!src.hasRecords) return;
    const p0 = Math.round(src.rates[0] * 1000) / 10;
    const p1 = Math.round(src.rates[1] * 1000) / 10;
    const p2 = Math.round(src.rates[2] * 1000) / 10;
    const p3 = Math.max(0, Math.round((100 - p0 - p1 - p2) * 10) / 10);
    setCustomPct([p0, p1, p2, p3]);
    setCustomBonuses([...src.avgScoreBonuses]);
  }, [records, effectiveRoom, selectedRule, scope]);

  const handleResetEven = useCallback(() => {
    setCustomPct([25, 25, 25, 25]);
  }, []);

  const handleResetDefaultBonus = useCallback(() => {
    setCustomBonuses([...DEFAULT_SCORE_BONUSES]);
  }, []);

  return (
    <div className="space-y-5">
      {/* ===== コントロールバー ===== */}
      <SimulatorControlHeader
        effectiveRoom={effectiveRoom}
        canThrone={canThrone}
        onSelectRoom={setSelectedRoom}
        selectedRule={selectedRule}
        onSelectRule={setSelectedRule}
        basis={basis}
        onSelectBasis={setBasis}
        scope={scope}
        onToggleScope={() => setScope((s) => (s === 'matched' ? 'allTables' : 'matched'))}
        scoreBonusMode={scoreBonusMode}
        onChangeScoreBonusMode={setScoreBonusMode}
        allScopeCount={allScopeCount}
        totalRecordsCount={records.length}
        recordStats={recordStats}
      />

      {/* ===== ① 現在地ゲージ & 損益分岐 ===== */}
      <BoundaryAndBreakevenPanel
        currentRank={currentRank}
        currentPt={currentPt}
        boundary={boundary}
        breakeven={breakeven}
        activeRates={activeRates}
        activeDeltas={activeDeltas}
        stableRank={activeStableRankInfo.label}
        stableRankDetail={activeStableRankInfo.detail}
      />

      {/* ===== カスタム着順分布パネル ===== */}
      {basis === 'custom' && (
        <CustomDistributionEditor
          customPct={customPct}
          customSum={customSum}
          activeRates={activeRates}
          scoreBonusMode={scoreBonusMode}
          customBonuses={customBonuses}
          hasActualRecords={records.length > 0}
          onUpdatePct={updateCustomPct}
          onUpdateBonus={updateCustomBonus}
          onNormalize={handleNormalizeCustom}
          onLoadActual={handleLoadActualToCustom}
          onResetEven={handleResetEven}
          onResetDefaultBonus={handleResetDefaultBonus}
        />
      )}

      {/* ===== ② 昇段・降段確率シミュレーション（厳密DP＋グラフ） ===== */}
      <div className="rounded-2xl p-4 md:p-5 bg-white/95 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-700/70 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <TrendingUp size={16} className="text-emerald-500" />
              {currentRank} の昇段・降段確率シミュレーション（厳密DP）
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              前提: {effectiveRoom}・{selectedRule}（
              {scoreBonusMode === 'actual' ? '素点補正込み' : '順位点のみ'}） / 開始 {currentPt}pt / 分布 [
              {activeRates.map((v) => `${(v * 100).toFixed(1)}%`).join(' - ')}]（平順{' '}
              {activeAvgRank !== null ? activeAvgRank.toFixed(2) : '-'}）
            </p>
          </div>
          <span className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
            {dpResult.converged
              ? `最大${dpResult.maxSimulatedGames}戦で収束`
              : `${dpResult.maxSimulatedGames}戦時点（残留 ${(dpResult.stayProb * 100).toFixed(1)}%）`}{' '}
            ・ step={dpResult.step}
          </span>
        </div>

        {/* 3大確率＆平均決着対局数カード */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
          <div className="rounded-xl p-3.5 bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/30 space-y-1">
            <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
              <TrendingUp size={13} />
              {boundary.isMaxRank ? '魂天到達確率' : `先に ${boundary.nextRank} へ昇段`}
            </div>
            <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 leading-none">
              {(dpResult.promoteProb * 100).toFixed(1)}%
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-400">
              昇段時平均:{' '}
              <strong className="text-slate-800 dark:text-slate-200">
                {dpResult.expectedGamesIfPromote !== null
                  ? `約 ${Math.round(dpResult.expectedGamesIfPromote)} 戦`
                  : '-'}
              </strong>
            </div>
          </div>

          <div className="rounded-xl p-3.5 bg-rose-50/70 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/30 space-y-1">
            <div className="text-[11px] font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
              <TrendingDown size={13} />
              {boundary.isMinRank ? '降段確率（雀豪1）' : `先に ${boundary.prevRank} へ降段`}
            </div>
            <div className="text-2xl font-black text-rose-600 dark:text-rose-400 leading-none">
              {boundary.isMinRank ? '0.0%' : `${(dpResult.demoteProb * 100).toFixed(1)}%`}
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-400">
              {boundary.isMinRank ? (
                <span>降段なし（0pt下限ストップ）</span>
              ) : (
                <>
                  降段時平均:{' '}
                  <strong className="text-slate-800 dark:text-slate-200">
                    {dpResult.expectedGamesIfDemote !== null
                      ? `約 ${Math.round(dpResult.expectedGamesIfDemote)} 戦`
                      : '-'}
                  </strong>
                </>
              )}
            </div>
          </div>

          <div className="rounded-xl p-3.5 bg-slate-50/90 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/70 space-y-1">
            <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <Clock size={13} className="text-indigo-500 dark:text-indigo-400" />
              平均決着対局数
            </div>
            <div className="text-2xl font-black text-slate-800 dark:text-slate-100 leading-none">
              {dpResult.expectedGamesAny !== null
                ? `約 ${Math.round(dpResult.expectedGamesAny)} 戦`
                : '長期戦'}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2">
              <span>残留 {(dpResult.stayProb * 100).toFixed(1)}%</span>
              {dpResult.settledPromoteRatio !== null && !dpResult.converged && (
                <span>決着内昇段 {(dpResult.settledPromoteRatio * 100).toFixed(1)}%</span>
              )}
            </div>
          </div>
        </div>

        {/* 50 / 100 / 300 / 500 / 1000戦後の内訳バー */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-2.5 tabular-nums">
          {dpResult.checkpoints.map((cp) => (
            <div
              key={cp.games}
              className="rounded-xl p-3 bg-slate-50/80 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800 space-y-1.5"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-extrabold text-slate-700 dark:text-slate-200">
                  {cp.games}戦後
                </span>
                <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                  昇 {cp.promoteProb.toFixed(1)}%
                </span>
              </div>
              <div className="flex h-2.5 w-full rounded-full overflow-hidden bg-slate-200 dark:bg-slate-800">
                <div className="h-full bg-emerald-500" style={{ width: `${cp.promoteProb}%` }} />
                <div
                  className="h-full bg-slate-300 dark:bg-slate-600"
                  style={{ width: `${cp.stayProb}%` }}
                />
                <div className="h-full bg-rose-500" style={{ width: `${cp.demoteProb}%` }} />
              </div>
              <div className="flex items-center justify-between text-[10px] font-semibold">
                <span className="text-slate-500 dark:text-slate-400">続 {cp.stayProb.toFixed(1)}%</span>
                {!boundary.isMinRank && (
                  <span className="text-rose-600 dark:text-rose-400">降 {cp.demoteProb.toFixed(1)}%</span>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Recharts AreaChart（0〜500戦） */}
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={dpResult.series} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="promoGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="demoGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#f43f5e" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
              <XAxis
                dataKey="game"
                tick={{ fontSize: 11, fill: '#94a3b8' }}
                tickFormatter={(v) => `${v}戦`}
              />
              <YAxis
                domain={[0, 100]}
                tick={{ fontSize: 11, fill: '#94a3b8' }}
                tickFormatter={(v) => `${v}%`}
              />
              <ReferenceLine y={50} stroke="#64748b" strokeDasharray="4 4" strokeOpacity={0.5} />
              <Tooltip
                content={
                  <ProbTooltip isMaxRank={boundary.isMaxRank} isMinRank={boundary.isMinRank} />
                }
              />
              <Area
                type="monotone"
                dataKey="promoteProb"
                name={boundary.isMaxRank ? '魂天到達' : '昇段済'}
                stroke="#10b981"
                strokeWidth={2.2}
                fill="url(#promoGrad)"
                isAnimationActive={false}
              />
              {!boundary.isMinRank && (
                <Area
                  type="monotone"
                  dataKey="demoteProb"
                  name="降段済"
                  stroke="#f43f5e"
                  strokeWidth={2.2}
                  fill="url(#demoGrad)"
                  isAnimationActive={false}
                />
              )}
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
          ※ 各局が独立かつ同一の着順分布・平均Pt変動で推移する仮定での厳密マルコフ連鎖計算（Float64Array）です。
        </p>
      </div>

      {/* ===== ③ 昇段・降段確率の履歴推移 ===== */}
      <DanProbHistoryChart
        records={records}
        initialRank={settings?.initialRank ?? (records[0]?.startRank ?? currentRank)}
        initialPt={settings?.initialPt ?? 1400}
        currentRank={currentRank}
        effectiveRoom={effectiveRoom}
        selectedRule={selectedRule}
        basis={basis}
        scope={scope}
        scoreBonusMode={scoreBonusMode}
        activeRates={activeRates}
        activeScoreBonuses={activeScoreBonuses}
        isDark={isDark}
      />
    </div>
  );
});

export default DanSimulator;