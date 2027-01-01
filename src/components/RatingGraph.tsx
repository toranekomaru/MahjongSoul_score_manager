import { useState, useMemo } from 'react';
import type { GameRecord, RankTier, SettingsInfo } from '../types';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  ReferenceArea,
} from 'recharts';
import { rankConfig, rankOrder } from '../lib/mahjongLogic';

interface Props {
  records: GameRecord[];
  settings: SettingsInfo;
  isDark: boolean;
}

type RangeLimit = 'all' | 200 | 100 | 50;

const getRankColor = (rank: string) => {
  const colors: Record<string, string> = {
    雀豪1: '#38bdf8',
    雀豪2: '#3b82f6',
    雀豪3: '#6366f1',
    雀聖1: '#a855f7',
    雀聖2: '#d946ef',
    雀聖3: '#f43f5e',
  };
  return colors[rank] || '#6366f1';
};

const getRankLevel = (rank: string) => rankOrder.indexOf(rank as RankTier);

const estimateTextWidth = (text: string, fontSize: number) => {
  let w = 0;
  for (const ch of text) {
    w += ch.charCodeAt(0) > 0x7f ? fontSize : fontSize * 0.6;
  }
  return Math.ceil(w);
};

interface ChartPoint {
  name: number;
  pt: number;
  rank: RankTier;
  date: string;
  rankChanged: boolean;
  rankChangeType: null | 'up' | 'down';
  maxPt: number;
  delta?: number;
}

const CustomPointDot = (props: {
  cx?: number;
  cy?: number;
  payload?: ChartPoint;
  maxEntry: ChartPoint | null;
  minEntry: ChartPoint | null;
  firstX: number;
  lastX: number;
  isDark: boolean;
  dense: boolean;
}) => {
    const { cx, cy, payload, maxEntry, minEntry, firstX, lastX, isDark, dense } = props;
    if (cx == null || cy == null || !payload) return null;
    const color = getRankColor(payload.rank);

    const isMax = maxEntry && payload.name === maxEntry.name && payload.pt === maxEntry.pt;
    const isMin = minEntry && payload.name === minEntry.name && payload.pt === minEntry.pt;

    if (!isMax && !isMin) {
      if (dense) return null;
      return (
        <circle
          cx={cx}
          cy={cy}
          r={2.8}
          fill={isDark ? '#0f172a' : '#ffffff'}
          stroke={color}
          strokeWidth={1.8}
        />
      );
    }

    const labelText = `${payload.rank} ${payload.pt}pt`;
    const FONT_SIZE = 10.5;
    const labelW = estimateTextWidth(labelText, FONT_SIZE) + 10;
    const labelH = 19;
    const midX = (firstX + lastX) / 2;
    const goLeft = payload.name > midX;
    const lx = goLeft ? cx - labelW - 6 : cx + 6;
    const ly = isMax ? cy - labelH - 4 : cy + 5;
    const bgColor = isMax ? (isDark ? '#064e3b' : '#ecfdf5') : isDark ? '#4c0519' : '#fff1f2';
    const borderColor = isMax ? '#10b981' : '#f43f5e';
    const textColor = isMax ? (isDark ? '#6ee7b7' : '#047857') : isDark ? '#fda4af' : '#be123c';

    return (
      <g>
        <circle cx={cx} cy={cy} r={4.5} fill={color} stroke={isDark ? '#f8fafc' : '#ffffff'} strokeWidth={2} />
        <rect
          x={lx}
          y={ly}
          width={labelW}
          height={labelH}
          rx={5}
          fill={bgColor}
          stroke={borderColor}
          strokeWidth={1}
          fillOpacity={0.95}
        />
        <text x={lx + 5} y={ly + 13} fill={textColor} fontSize={FONT_SIZE} fontWeight="bold">
          {labelText}
        </text>
      </g>
    );
  };

const CustomActiveDot = (props: { cx?: number; cy?: number; payload?: ChartPoint }) => {
  const { cx, cy, payload } = props;
  if (cx == null || cy == null || !payload) return null;
  const color = getRankColor(payload.rank);
  return <circle cx={cx} cy={cy} r={5} fill={color} stroke="#ffffff" strokeWidth={2} />;
};

const LABEL_WIDTH = 78;
const LABEL_HEIGHT = 20;

const CustomRankChangeLabel = (props: {
  viewBox?: { x: number; y: number; height: number; width: number };
  rank: RankTier;
  isUp: boolean;
  pt: number;
  globalMaxPt: number;
  isDark: boolean;
}) => {
  const { viewBox, rank, isUp, pt, globalMaxPt, isDark } = props;
  if (!viewBox) return null;
  const { x, y: areaY, height: areaHeight, width: chartWidth } = viewBox;
  const prefix = isUp ? '昇' : '降';
  const bgColor = isUp ? (isDark ? '#78350f' : '#fef3c7') : isDark ? '#4c0519' : '#ffe4e6';
  const textColor = isUp ? (isDark ? '#fcd34d' : '#b45309') : isDark ? '#fda4af' : '#be123c';
  const strokeColor = isUp ? '#f59e0b' : '#f43f5e';

  const ptY = areaY + areaHeight - (pt / globalMaxPt) * areaHeight;
  const labelY = Math.max(areaY + 2, Math.min(areaY + areaHeight - LABEL_HEIGHT - 2, ptY - LABEL_HEIGHT / 2));
  const goLeft = chartWidth != null && x + LABEL_WIDTH + 8 > areaY + chartWidth;
  const rectX = goLeft ? x - LABEL_WIDTH - 4 : x + 4;
  const textX = rectX + 6;

  return (
    <g>
      <rect
        x={rectX}
        y={labelY}
        width={LABEL_WIDTH}
        height={LABEL_HEIGHT}
        rx={5}
        fill={bgColor}
        stroke={strokeColor}
        strokeWidth={1}
        fillOpacity={0.95}
      />
      <text x={textX} y={labelY + 13.5} fill={textColor} fontSize={10.5} fontWeight="bold">
        {prefix}段: {rank}
      </text>
    </g>
  );
};

export default function RatingGraph({ records, settings, isDark }: Props) {
  const [rangeLimit, setRangeLimit] = useState<RangeLimit>('all');

  const fullData: ChartPoint[] = useMemo(() => {
    return [
      {
        name: 0,
        pt: settings.initialPt,
        rank: settings.initialRank,
        date: '初期設定',
        rankChanged: false,
        rankChangeType: null,
        maxPt: rankConfig[settings.initialRank]?.promotion || settings.initialPt,
      },
      ...records.map((r, i) => {
        const prevRank = i === 0 ? settings.initialRank : records[i - 1].endRank;
        const rankChanged = r.endRank !== prevRank;
        let rankChangeType: null | 'up' | 'down' = null;
        if (rankChanged) {
          rankChangeType = getRankLevel(r.endRank) > getRankLevel(prevRank) ? 'up' : 'down';
        }
        return {
          name: i + 1,
          pt: r.endRankPt,
          rank: r.endRank,
          date: r.time ? `${r.date} ${r.time}` : r.date,
          rankChanged,
          rankChangeType,
          maxPt: rankConfig[r.endRank]?.promotion || r.endRankPt,
          delta: r.pointChanged,
        };
      }),
    ];
  }, [records, settings]);

  const data = useMemo(() => {
    if (rangeLimit === 'all' || fullData.length <= rangeLimit + 1) return fullData;
    return fullData.slice(-(rangeLimit + 1));
  }, [fullData, rangeLimit]);

  const { areas, globalMaxPt, maxEntry, minEntry, promoCount, demoCount } = useMemo(() => {
    const segs: { start: number; end: number; rank: RankTier }[] = [];
    if (data.length > 0) {
      let currentArea = { start: data[0].name, end: data[0].name, rank: data[0].rank };
      for (let i = 1; i < data.length; i++) {
        if (data[i].rank !== currentArea.rank) {
          currentArea.end = data[i].name;
          segs.push(currentArea);
          currentArea = { start: data[i].name, end: data[i].name, rank: data[i].rank };
        } else {
          currentArea.end = data[i].name;
        }
      }
      segs.push(currentArea);
    }

    const gMax = Math.max(...data.map((d) => Math.max(d.pt, d.maxPt)), 2800);
    let maxE: ChartPoint | null = null;
    let minE: ChartPoint | null = null;
    let pCount = 0;
    let dCount = 0;

    for (const d of data) {
      if (d.rankChangeType === 'up') pCount++;
      if (d.rankChangeType === 'down') dCount++;
      const dLvl = getRankLevel(d.rank);
      if (
        !maxE ||
        dLvl > getRankLevel(maxE.rank) ||
        (dLvl === getRankLevel(maxE.rank) && d.pt > maxE.pt)
      ) {
        maxE = d;
      }
      if (
        !minE ||
        dLvl < getRankLevel(minE.rank) ||
        (dLvl === getRankLevel(minE.rank) && d.pt < minE.pt)
      ) {
        minE = d;
      }
    }

    return {
      areas: segs,
      globalMaxPt: gMax,
      maxEntry: maxE,
      minEntry: minE,
      promoCount: pCount,
      demoCount: dCount,
    };
  }, [data]);

  if (records.length === 0) {
    return (
      <div className="py-14 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/30">
        <p className="text-sm font-bold text-slate-600 dark:text-slate-300">対局データがありません</p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          対局を記録すると段位ポイントの推移チャートが表示されます。
        </p>
      </div>
    );
  }

  const latest = data[data.length - 1];
  const latestRank = latest.rank;
  const promoPt = rankConfig[latestRank].promotion;
  const remainPromo = Math.max(0, promoPt - latest.pt);
  const rankChangedData = data.filter((d) => d.rankChanged);
  const firstX = data[0].name;
  const lastX = latest.name;
  const dense = data.length > 80;

  return (
    <div className="space-y-4">
      {/* コントロール & ステータス帯 */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="inline-flex bg-slate-200/80 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-300/60 dark:border-slate-700/60">
          {(
            [
              { value: 'all', label: '全期間' },
              { value: 200, label: '直近200戦' },
              { value: 100, label: '直近100戦' },
              { value: 50, label: '直近50戦' },
            ] as const
          ).map((opt) => (
            <button
              key={String(opt.value)}
              type="button"
              onClick={() => setRangeLimit(opt.value)}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                rangeLimit === opt.value
                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
          <span
            className="px-2.5 py-1 rounded-lg font-extrabold border"
            style={{
              backgroundColor: `${getRankColor(latestRank)}1a`,
              borderColor: `${getRankColor(latestRank)}50`,
              color: getRankColor(latestRank),
            }}
          >
            現在: {latestRank} ({latest.pt}pt)
          </span>
          <span className="px-2.5 py-1 rounded-lg font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
            昇段まであと <strong className="text-indigo-600 dark:text-indigo-400">{remainPromo}pt</strong>
          </span>
          {(promoCount > 0 || demoCount > 0) && (
            <span className="px-2.5 py-1 rounded-lg font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
              昇段 {promoCount} / 降段 {demoCount}
            </span>
          )}
        </div>
      </div>

      {/* チャート本体 */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-700/70 bg-white/95 dark:bg-slate-950/70 p-3 sm:p-4">
        <div className="w-full h-[340px] sm:h-[420px] md:h-[480px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 28, right: 20, left: 4, bottom: 8 }}>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={isDark ? '#1e293b' : '#e2e8f0'}
              />
              <XAxis
                dataKey="name"
                stroke={isDark ? '#64748b' : '#94a3b8'}
                tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#64748b' }}
              />
              <YAxis
                stroke={isDark ? '#64748b' : '#94a3b8'}
                domain={[0, globalMaxPt]}
                tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#64748b' }}
                width={52}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: isDark ? 'rgba(15, 23, 42, 0.95)' : 'rgba(255, 255, 255, 0.96)',
                  borderColor: isDark ? '#334155' : '#cbd5e1',
                  color: isDark ? '#f8fafc' : '#0f172a',
                  borderRadius: '12px',
                  fontSize: '12px',
                  boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.2)',
                }}
                labelFormatter={(_, payload) => {
                  const item = payload?.[0]?.payload as ChartPoint | undefined;
                  if (!item) return '';
                  if (item.name === 0) return `初期設定 - ${item.rank}`;
                  const deltaStr =
                    item.delta !== undefined
                      ? ` (${item.delta > 0 ? '+' : ''}${item.delta}pt)`
                      : '';
                  return `#${item.name} (${item.date}) - ${item.rank}${deltaStr}`;
                }}
                formatter={(value, name) => {
                  if (name === 'maxPt') return [`${value} pt`, '昇段ライン'];
                  return [`${value} pt`, '段位Pt'];
                }}
              />

              {/* 段位ごとの背景エリア */}
              {areas.map((area, idx) => (
                <ReferenceArea
                  key={`area-${idx}`}
                  x1={area.start}
                  x2={area.end}
                  fill={getRankColor(area.rank)}
                  fillOpacity={isDark ? 0.12 : 0.09}
                  ifOverflow="hidden"
                />
              ))}

              {/* 昇段ライン以上の領域をグレーアウト */}
              {areas.map((area, idx) => {
                const promotionPt = rankConfig[area.rank]?.promotion;
                if (!promotionPt) return null;
                return (
                  <ReferenceArea
                    key={`gray-${idx}`}
                    x1={area.start}
                    x2={area.end}
                    y1={promotionPt}
                    y2={globalMaxPt}
                    fill={isDark ? '#475569' : '#94a3b8'}
                    fillOpacity={isDark ? 0.2 : 0.14}
                    ifOverflow="hidden"
                  />
                );
              })}

              {/* 昇降段ライン＋カスタムラベル */}
              {rankChangedData.map((d) => {
                const isUp = d.rankChangeType === 'up';
                const strokeColor = isUp ? '#f59e0b' : '#f43f5e';
                return (
                  <ReferenceLine
                    key={`line-${d.name}`}
                    x={d.name}
                    stroke={strokeColor}
                    strokeWidth={1.8}
                    strokeDasharray="3 3"
                    label={(labelProps: { viewBox?: { x: number; y: number; height: number; width: number } }) => (
                      <CustomRankChangeLabel
                        viewBox={labelProps.viewBox}
                        rank={d.rank}
                        isUp={isUp}
                        pt={d.pt}
                        globalMaxPt={globalMaxPt}
                        isDark={isDark}
                      />
                    )}
                  />
                );
              })}

              {/* 昇段ライン */}
              <Line
                type="step"
                dataKey="maxPt"
                stroke="#f59e0b"
                strokeWidth={1.8}
                strokeDasharray="6 6"
                dot={false}
                activeDot={false}
                isAnimationActive={false}
              />

              {/* ポイント推移 */}
              <Line
                type="monotone"
                dataKey="pt"
                stroke={isDark ? '#818cf8' : '#4f46e5'}
                strokeWidth={2.2}
                dot={(dotProps: { cx?: number; cy?: number; payload?: ChartPoint; index?: number }) => (
                  <CustomPointDot
                    key={dotProps.payload?.name ?? dotProps.index}
                    cx={dotProps.cx}
                    cy={dotProps.cy}
                    payload={dotProps.payload}
                    maxEntry={maxEntry}
                    minEntry={minEntry}
                    firstX={firstX}
                    lastX={lastX}
                    isDark={isDark}
                    dense={dense}
                  />
                )}
                activeDot={<CustomActiveDot />}
                animationDuration={500}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* 凡例 */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 mt-2 border-t border-slate-200/80 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-indigo-500 inline-block" /> 段位ポイント推移
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 border-t-2 border-dashed border-amber-500 inline-block" /> 昇段ライン
            </span>
          </div>
          <span>※背景色は各段位、最高・最低到達点にラベルを表示</span>
        </div>
      </div>
    </div>
  );
}