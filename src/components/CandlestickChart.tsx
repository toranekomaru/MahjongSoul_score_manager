import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import type { GameRecord, SettingsInfo } from '../types';
import {
  buildCandlesticks,
  buildRankBgBands,
  computeNiceTicks,
  computePinchVisibleCount,
  getRankBgStyle,
  getRankSortKey,
  UP_COLOR,
  DOWN_COLOR,
  FLAT_COLOR,
  SMA_SHORT_COLOR,
  SMA_LONG_COLOR,
  SMA_SHORT_PERIOD,
  SMA_LONG_PERIOD,
  type CandlestickMetric,
  type CandlestickTimeframe,
  type CandleRuleFilter,
  type CandleRoomFilter,
  type CandleData,
  type GamesOrderBase,
} from '../lib/candlestick';
import {
  CandlestickControlBar,
  CandlestickSummaryCards,
  CandlestickOhlcHeader,
  type CandleViewMode,
} from './CandlestickControls';
import CandlestickSvg from './CandlestickSvg';
import CandlestickTable from './CandlestickTable';

interface Props {
  records: GameRecord[];
  settings: SettingsInfo;
  isDark?: boolean;
}

const DEFAULT_VISIBLE_CANDLES = 60;
const MIN_VISIBLE_CANDLES = 6;
const LEFT_PADDING = 12;
const TOP_PADDING = 18;
const BOTTOM_AXIS_HEIGHT = 28;
const PANE_GAP = 14;
const PRICE_HEIGHT = 320;
const VOLUME_HEIGHT = 76;

const CandlestickChart = React.memo(function CandlestickChart({
  records,
  settings,
  isDark = false,
}: Props) {
  const [metric, setMetric] = useState<CandlestickMetric>('cumulativePt');
  const [timeframe, setTimeframe] = useState<CandlestickTimeframe>('day');
  const [gamesPerCandle, setGamesPerCandle] = useState<number>(10);
  const [gamesOrderBase, setGamesOrderBase] = useState<GamesOrderBase>('recent');
  const [viewMode, setViewMode] = useState<CandleViewMode>('both');
  const [ruleFilter, setRuleFilter] = useState<CandleRuleFilter>('すべて');
  const [roomFilter, setRoomFilter] = useState<CandleRoomFilter>('全卓');

  const [showSMA, setShowSMA] = useState<boolean>(true);
  const [showVolume, setShowVolume] = useState<boolean>(true);
  const [showDanMarkers, setShowDanMarkers] = useState<boolean>(true);
  const [showDanBg, setShowDanBg] = useState<boolean>(true);
  const [showHighLow, setShowHighLow] = useState<boolean>(true);
  const [compactSummary, setCompactSummary] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 767px)').matches : false
  );
  const [showTable, setShowTable] = useState<boolean>(false);
  const [tableMode, setTableMode] = useState<'ohlc' | 'stats'>('stats');
  const [tablePage, setTablePage] = useState<number>(1);

  const [visibleCount, setVisibleCount] = useState<number>(DEFAULT_VISIBLE_CANDLES);
  const [viewEndOffset, setViewEndOffset] = useState<number>(0);

  const [hoverIdxInView, setHoverIdxInView] = useState<number | null>(null);
  const [hoverY, setHoverY] = useState<number | null>(null);

  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(900);

  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    pointerType: string;
    startX: number;
    startY: number;
    startOffset: number;
    slotWidth: number;
    lockedHorizontal: boolean;
  }>({
    active: false,
    pointerId: null,
    pointerType: 'mouse',
    startX: 0,
    startY: 0,
    startOffset: 0,
    slotWidth: 10,
    lockedHorizontal: false,
  });
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStateRef = useRef<{
    active: boolean;
    initialDist: number;
    initialVisibleCount: number;
  }>({ active: false, initialDist: 0, initialVisibleCount: DEFAULT_VISIBLE_CANDLES });
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const resetViewState = useCallback(() => {
    setViewEndOffset(0);
    setHoverIdxInView(null);
    setHoverY(null);
    setTablePage(1);
  }, []);

  const result = useMemo(
    () =>
      buildCandlesticks(records, {
        metric,
        timeframe,
        gamesPerCandle,
        gamesOrderBase,
        ruleFilter,
        roomFilter,
        initialRank: settings.initialRank,
        initialPoint: settings.initialPt,
        smaShortPeriod: SMA_SHORT_PERIOD,
        smaLongPeriod: SMA_LONG_PERIOD,
      }),
    [
      records,
      metric,
      timeframe,
      gamesPerCandle,
      gamesOrderBase,
      ruleFilter,
      roomFilter,
      settings.initialRank,
      settings.initialPt,
    ]
  );

  const { candles, effectiveMetric, isRelative, filteredGames } = result;
  const totalCandles = candles.length;
  const isFiltered = ruleFilter !== 'すべて' || roomFilter !== '全卓';

  useEffect(() => {
    const el = chartContainerRef.current;
    if (!el) return;
    const updateWidth = () => {
      const w = Math.floor(el.clientWidth);
      if (w > 0) setContainerWidth(w);
    };
    updateWidth();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateWidth);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, [viewMode]);

  const actualVisibleCount = useMemo(() => {
    if (totalCandles === 0) return 0;
    const clamped = Math.max(MIN_VISIBLE_CANDLES, Math.min(visibleCount, totalCandles));
    return Math.min(clamped, totalCandles);
  }, [visibleCount, totalCandles]);

  const maxOffset = Math.max(0, totalCandles - actualVisibleCount);
  const clampedOffset = Math.max(0, Math.min(viewEndOffset, maxOffset));
  const endIndex = totalCandles - clampedOffset;
  const startIndex = Math.max(0, endIndex - actualVisibleCount);

  const visibleCandles = useMemo(
    () => candles.slice(startIndex, endIndex),
    [candles, startIndex, endIndex]
  );

  const rankBands = useMemo(() => buildRankBgBands(visibleCandles), [visibleCandles]);

  const visibleRanks = useMemo(() => {
    const seen = new Set<string>();
    for (const band of rankBands) seen.add(band.rank);
    return Array.from(seen).sort((a, b) => getRankSortKey(a) - getRankSortKey(b));
  }, [rankBands]);

  const rightAxisWidth = effectiveMetric === 'cumulativeScore' ? 78 : 66;
  const chartWidth = Math.max(320, containerWidth);
  const plotWidth = Math.max(120, chartWidth - LEFT_PADDING - rightAxisWidth);
  const volumePaneHeight = showVolume ? VOLUME_HEIGHT : 0;
  const totalGap = showVolume ? PANE_GAP : 0;
  const priceTop = TOP_PADDING;
  const priceBottom = priceTop + PRICE_HEIGHT;
  const volumeTop = priceBottom + totalGap;
  const volumeBottom = volumeTop + volumePaneHeight;
  const totalHeight = volumeBottom + BOTTOM_AXIS_HEIGHT;

  const priceBounds = useMemo(() => {
    if (visibleCandles.length === 0) return { min: 0, max: 100 };
    let minVal = Infinity;
    let maxVal = -Infinity;
    for (const c of visibleCandles) {
      if (c.low < minVal) minVal = c.low;
      if (c.high > maxVal) maxVal = c.high;
      if (showSMA) {
        if (c.smaShort !== null) {
          if (c.smaShort < minVal) minVal = c.smaShort;
          if (c.smaShort > maxVal) maxVal = c.smaShort;
        }
        if (c.smaLong !== null) {
          if (c.smaLong < minVal) minVal = c.smaLong;
          if (c.smaLong > maxVal) maxVal = c.smaLong;
        }
      }
    }
    const minPad = effectiveMetric === 'cumulativeScore' ? 5000 : 25;
    if (minVal === maxVal) {
      return { min: minVal - minPad * 2, max: maxVal + minPad * 2 };
    }
    const span = maxVal - minVal;
    const padRatio = showHighLow ? 0.18 : 0.1;
    const pad = Math.max(span * padRatio, minPad);
    return { min: minVal - pad, max: maxVal + pad };
  }, [visibleCandles, showSMA, showHighLow, effectiveMetric]);

  const maxVolume = useMemo(() => {
    let m = 1;
    for (const c of visibleCandles) {
      if (c.count > m) m = c.count;
    }
    return m;
  }, [visibleCandles]);

  const priceTicks = useMemo(
    () => computeNiceTicks(priceBounds.min, priceBounds.max, 6),
    [priceBounds.min, priceBounds.max]
  );

  const slotWidth = visibleCandles.length > 0 ? plotWidth / visibleCandles.length : plotWidth;
  const bodyWidth = Math.max(2, Math.min(26, slotWidth * 0.68));

  const yToPrice = useCallback(
    (y: number) => {
      const ratio = (y - priceTop) / PRICE_HEIGHT;
      return priceBounds.max - ratio * (priceBounds.max - priceBounds.min);
    },
    [priceBounds.max, priceBounds.min, priceTop]
  );

  const priceToY = useCallback(
    (val: number) => {
      const span = priceBounds.max - priceBounds.min;
      if (span <= 0) return priceTop + PRICE_HEIGHT / 2;
      return priceTop + ((priceBounds.max - val) / span) * PRICE_HEIGHT;
    },
    [priceBounds.max, priceBounds.min, priceTop]
  );

  const idxToX = useCallback(
    (idxInView: number) => LEFT_PADDING + (idxInView + 0.5) * slotWidth,
    [slotWidth]
  );

  const volumeToY = useCallback(
    (vol: number) => volumeBottom - (vol / maxVolume) * (volumePaneHeight - 10),
    [volumeBottom, maxVolume, volumePaneHeight]
  );

  const smaShortPoints = useMemo(() => {
    if (!showSMA) return '';
    const segments: string[] = [];
    for (let i = 0; i < visibleCandles.length; i++) {
      const v = visibleCandles[i].smaShort;
      if (v !== null) segments.push(`${idxToX(i).toFixed(1)},${priceToY(v).toFixed(1)}`);
    }
    return segments.join(' ');
  }, [visibleCandles, showSMA, idxToX, priceToY]);

  const smaLongPoints = useMemo(() => {
    if (!showSMA) return '';
    const segments: string[] = [];
    for (let i = 0; i < visibleCandles.length; i++) {
      const v = visibleCandles[i].smaLong;
      if (v !== null) segments.push(`${idxToX(i).toFixed(1)},${priceToY(v).toFixed(1)}`);
    }
    return segments.join(' ');
  }, [visibleCandles, showSMA, idxToX, priceToY]);

  const highLowAnnotations = useMemo(() => {
    if (!showHighLow || visibleCandles.length === 0) {
      return { maxIdx: -1, minIdx: -1, swingHighs: [] as number[], swingLows: [] as number[] };
    }
    let maxVal = -Infinity;
    let maxIdx = 0;
    let minVal = Infinity;
    let minIdx = 0;
    for (let i = 0; i < visibleCandles.length; i++) {
      const c = visibleCandles[i];
      if (c.high >= maxVal) {
        maxVal = c.high;
        maxIdx = i;
      }
      if (c.low <= minVal) {
        minVal = c.low;
        minIdx = i;
      }
    }

    const win = Math.max(2, Math.min(5, Math.floor(visibleCandles.length / 10)));
    const rawHighs: Array<{ idx: number; val: number }> = [];
    const rawLows: Array<{ idx: number; val: number }> = [];

    if (visibleCandles.length >= win * 2 + 1) {
      for (let i = win; i < visibleCandles.length - win; i++) {
        const curH = visibleCandles[i].high;
        const curL = visibleCandles[i].low;
        let isHigh = true;
        let isLow = true;
        for (let k = i - win; k <= i + win; k++) {
          if (k === i) continue;
          if (visibleCandles[k].high > curH || (visibleCandles[k].high === curH && k > i)) {
            isHigh = false;
          }
          if (visibleCandles[k].low < curL || (visibleCandles[k].low === curL && k > i)) {
            isLow = false;
          }
          if (!isHigh && !isLow) break;
        }
        if (isHigh && i !== maxIdx) rawHighs.push({ idx: i, val: curH });
        if (isLow && i !== minIdx) rawLows.push({ idx: i, val: curL });
      }
    }

    const pickNonOverlapping = (
      candidates: Array<{ idx: number; val: number }>,
      anchorIdx: number,
      maxCount: number
    ): number[] => {
      const picked: number[] = [];
      const minGapPx = 64;
      const anchorX = idxToX(anchorIdx);
      for (const item of candidates) {
        if (picked.length >= maxCount) break;
        const x = idxToX(item.idx);
        if (Math.abs(x - anchorX) < 76) continue;
        if (picked.some((pIdx) => Math.abs(idxToX(pIdx) - x) < minGapPx)) continue;
        picked.push(item.idx);
      }
      return picked;
    };

    rawHighs.sort((a, b) => b.val - a.val);
    rawLows.sort((a, b) => a.val - b.val);

    return {
      maxIdx,
      minIdx,
      swingHighs: pickNonOverlapping(rawHighs, maxIdx, 3),
      swingLows: pickNonOverlapping(rawLows, minIdx, 3),
    };
  }, [showHighLow, visibleCandles, idxToX]);

  const xTickIndices = useMemo(() => {
    if (visibleCandles.length === 0) return [];
    const maxLabels = Math.max(3, Math.floor(plotWidth / 88));
    const step = Math.max(1, Math.ceil(visibleCandles.length / maxLabels));
    const idxs: number[] = [];
    for (let i = 0; i < visibleCandles.length; i += step) idxs.push(i);
    const last = visibleCandles.length - 1;
    if (idxs[idxs.length - 1] !== last && last - idxs[idxs.length - 1] > step * 0.4) {
      idxs.push(last);
    }
    return idxs;
  }, [visibleCandles.length, plotWidth]);

  const zoomBy = useCallback(
    (factor: number) => {
      if (totalCandles === 0) return;
      const base = Math.min(visibleCount, totalCandles);
      const next = Math.round(base * factor);
      setVisibleCount(Math.max(MIN_VISIBLE_CANDLES, Math.min(totalCandles, next)));
    },
    [totalCandles, visibleCount]
  );

  const handleResetAll = useCallback(() => {
    setVisibleCount(Math.max(MIN_VISIBLE_CANDLES, totalCandles));
    setViewEndOffset(0);
  }, [totalCandles]);

  const handleJumpLatest = useCallback(() => {
    setViewEndOffset(0);
  }, []);

  useEffect(() => {
    const el = chartContainerRef.current;
    if (!el || totalCandles === 0) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 1.18 : 0.85;
      setVisibleCount((prev) => {
        const base = Math.min(prev, totalCandles);
        const next = Math.round(base * factor);
        return Math.max(MIN_VISIBLE_CANDLES, Math.min(totalCandles, next));
      });
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length >= 2 || dragStateRef.current.lockedHorizontal) {
        e.preventDefault();
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('touchmove', onTouchMove);
    };
  }, [totalCandles, viewMode]);

  const updateCrosshairAt = useCallback(
    (svgEl: SVGSVGElement, clientX: number, clientY: number) => {
      const rect = svgEl.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      if (x >= LEFT_PADDING && x <= LEFT_PADDING + plotWidth && visibleCandles.length > 0) {
        const rawIdx = Math.floor((x - LEFT_PADDING) / slotWidth);
        const clampedIdx = Math.max(0, Math.min(visibleCandles.length - 1, rawIdx));
        setHoverIdxInView(clampedIdx);
        setHoverY(y >= priceTop && y <= priceBottom ? y : null);
      } else if (dragStateRef.current.pointerType === 'mouse') {
        setHoverIdxInView(null);
        setHoverY(null);
      }
    },
    [plotWidth, visibleCandles.length, slotWidth, priceTop, priceBottom]
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointersRef.current.size === 2) {
        const pts = Array.from(activePointersRef.current.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        dragStateRef.current.active = false;
        dragStateRef.current.lockedHorizontal = false;
        setIsDragging(false);
        pinchStateRef.current = {
          active: true,
          initialDist: Math.max(10, dist),
          initialVisibleCount: Math.max(MIN_VISIBLE_CANDLES, Math.min(visibleCount, totalCandles)),
        };
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
        return;
      }

      if (activePointersRef.current.size === 1) {
        const isMouse = e.pointerType === 'mouse';
        dragStateRef.current = {
          active: true,
          pointerId: e.pointerId,
          pointerType: e.pointerType,
          startX: e.clientX,
          startY: e.clientY,
          startOffset: clampedOffset,
          slotWidth: Math.max(1, slotWidth),
          lockedHorizontal: isMouse,
        };
        if (isMouse) {
          setIsDragging(true);
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            /* ignore */
          }
        } else {
          updateCrosshairAt(e.currentTarget, e.clientX, e.clientY);
        }
      }
    },
    [visibleCount, totalCandles, clampedOffset, slotWidth, updateCrosshairAt]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (activePointersRef.current.has(e.pointerId)) {
        activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (pinchStateRef.current.active && activePointersRef.current.size >= 2) {
        const pts = Array.from(activePointersRef.current.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const nextCount = computePinchVisibleCount(
          pinchStateRef.current.initialVisibleCount,
          pinchStateRef.current.initialDist,
          dist,
          MIN_VISIBLE_CANDLES,
          totalCandles
        );
        setVisibleCount(nextCount);
        return;
      }

      if (dragStateRef.current.active && dragStateRef.current.pointerId === e.pointerId) {
        const dx = e.clientX - dragStateRef.current.startX;
        const dy = e.clientY - dragStateRef.current.startY;

        if (!dragStateRef.current.lockedHorizontal) {
          if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy) * 1.1) {
            dragStateRef.current.lockedHorizontal = true;
            setIsDragging(true);
          } else if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
            dragStateRef.current.active = false;
            setIsDragging(false);
            return;
          }
        }

        if (dragStateRef.current.lockedHorizontal) {
          const shiftCandles = Math.round(dx / dragStateRef.current.slotWidth);
          const nextOffset = Math.max(
            0,
            Math.min(maxOffset, dragStateRef.current.startOffset + shiftCandles)
          );
          setViewEndOffset(nextOffset);
        }
      }

      if (e.pointerType === 'mouse' || dragStateRef.current.lockedHorizontal) {
        updateCrosshairAt(e.currentTarget, e.clientX, e.clientY);
      }
    },
    [totalCandles, maxOffset, updateCrosshairAt]
  );

  const handlePointerUp = useCallback((e: React.PointerEvent<SVGSVGElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchStateRef.current.active = false;
    }
    if (dragStateRef.current.pointerId === e.pointerId || activePointersRef.current.size === 0) {
      dragStateRef.current.active = false;
      dragStateRef.current.pointerId = null;
      dragStateRef.current.lockedHorizontal = false;
      setIsDragging(false);
    }
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  }, []);

  const handlePointerLeave = useCallback((e: React.PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === 'mouse' && !dragStateRef.current.active) {
      setHoverIdxInView(null);
      setHoverY(null);
    }
  }, []);

  const activeCandle: CandleData | null =
    hoverIdxInView !== null && visibleCandles[hoverIdxInView]
      ? visibleCandles[hoverIdxInView]
      : visibleCandles.length > 0
      ? visibleCandles[visibleCandles.length - 1]
      : null;

  const viewStats = useMemo(() => {
    if (visibleCandles.length === 0) return null;
    let high = -Infinity;
    let highLabel = '';
    let low = Infinity;
    let lowLabel = '';
    let upCount = 0;
    let downCount = 0;
    let games = 0;
    let rankSum = 0;

    for (const c of visibleCandles) {
      if (c.high >= high) {
        high = c.high;
        highLabel = c.fullLabel;
      }
      if (c.low <= low) {
        low = c.low;
        lowLabel = c.fullLabel;
      }
      if (c.isUp) upCount += 1;
      else if (!c.isFlat) downCount += 1;
      games += c.count;
      rankSum += c.avgRank * c.count;
    }

    const latest = visibleCandles[visibleCandles.length - 1];
    const first = visibleCandles[0];
    return {
      latest,
      periodChange: latest.close - first.open,
      high,
      highLabel,
      low,
      lowLabel,
      upCount,
      downCount,
      candleCount: visibleCandles.length,
      games,
      avgRank: games > 0 ? rankSum / games : 0,
    };
  }, [visibleCandles]);

  const metricLabel =
    effectiveMetric === 'cumulativePt'
      ? '累積ポイント (ΔPt)'
      : effectiveMetric === 'point'
      ? '段位ポイント (Pt)'
      : '累積素点収支 (対25,000)';

  const latestCandle = visibleCandles.length > 0 ? visibleCandles[visibleCandles.length - 1] : null;
  const latestColor = latestCandle
    ? latestCandle.isUp
      ? UP_COLOR
      : latestCandle.isFlat
      ? FLAT_COLOR
      : DOWN_COLOR
    : FLAT_COLOR;

  const zeroY = isRelative && priceBounds.min <= 0 && priceBounds.max >= 0 ? priceToY(0) : null;

  return (
    <div className="space-y-4">
      <CandlestickControlBar
        metric={metric}
        onMetricChange={(m) => {
          setMetric(m);
          resetViewState();
        }}
        timeframe={timeframe}
        onTimeframeChange={(tf) => {
          setTimeframe(tf);
          resetViewState();
        }}
        gamesPerCandle={gamesPerCandle}
        onGamesPerCandleChange={(n) => {
          setGamesPerCandle(n);
          resetViewState();
        }}
        gamesOrderBase={gamesOrderBase}
        onGamesOrderBaseChange={(b) => {
          setGamesOrderBase(b);
          resetViewState();
        }}
        viewMode={viewMode}
        onViewModeChange={(m) => {
          setViewMode(m);
          if (m === 'table') setShowTable(true);
        }}
        roomFilter={roomFilter}
        onRoomFilterChange={(r) => {
          setRoomFilter(r);
          resetViewState();
        }}
        ruleFilter={ruleFilter}
        onRuleFilterChange={(r) => {
          setRuleFilter(r);
          resetViewState();
        }}
        showSMA={showSMA}
        onToggleSMA={() => setShowSMA((v) => !v)}
        showVolume={showVolume}
        onToggleVolume={() => setShowVolume((v) => !v)}
        showHighLow={showHighLow}
        onToggleHighLow={() => setShowHighLow((v) => !v)}
        showDanMarkers={showDanMarkers}
        onToggleDanMarkers={() => setShowDanMarkers((v) => !v)}
        showDanBg={showDanBg}
        onToggleDanBg={() => setShowDanBg((v) => !v)}
        compactSummary={compactSummary}
        onToggleCompactSummary={() => setCompactSummary((v) => !v)}
        isFiltered={isFiltered}
        filteredGames={filteredGames}
        effectiveMetric={effectiveMetric}
        totalCandles={totalCandles}
        minVisibleCandles={MIN_VISIBLE_CANDLES}
        actualVisibleCount={actualVisibleCount}
        clampedOffset={clampedOffset}
        onZoomIn={() => zoomBy(0.75)}
        onZoomOut={() => zoomBy(1.33)}
        onResetAll={handleResetAll}
        onJumpLatest={handleJumpLatest}
      />

      {totalCandles === 0 ? (
        <div className="py-14 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/30">
          <p className="text-sm font-bold text-slate-600 dark:text-slate-300">表示できる対局データがありません</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            対局を記録するか、絞り込み条件を変更してください。
          </p>
        </div>
      ) : (
        <>
          {viewMode !== 'table' && viewStats && (
            <CandlestickSummaryCards
              viewStats={viewStats}
              compactSummary={compactSummary}
              metricLabel={metricLabel}
              effectiveMetric={effectiveMetric}
              isRelative={isRelative}
            />
          )}

          {/* チャート本体 */}
          {viewMode !== 'table' && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700/70 bg-white/95 dark:bg-slate-950/70 overflow-hidden shadow-inner">
            {activeCandle && (
              <CandlestickOhlcHeader
                activeCandle={activeCandle}
                effectiveMetric={effectiveMetric}
                isRelative={isRelative}
                showSMA={showSMA}
                isDark={isDark}
                isHovering={hoverIdxInView !== null}
                onClearHover={() => {
                  setHoverIdxInView(null);
                  setHoverY(null);
                }}
              />
            )}

            <div ref={chartContainerRef} className="w-full select-none touch-pan-y">
              <CandlestickSvg
                chartWidth={chartWidth}
                totalHeight={totalHeight}
                leftPadding={LEFT_PADDING}
                rightAxisWidth={rightAxisWidth}
                plotWidth={plotWidth}
                priceTop={priceTop}
                priceHeight={PRICE_HEIGHT}
                priceBottom={priceBottom}
                volumeTop={volumeTop}
                volumeBottom={volumeBottom}
                visibleCandles={visibleCandles}
                priceTicks={priceTicks}
                xTickIndices={xTickIndices}
                maxVolume={maxVolume}
                slotWidth={slotWidth}
                bodyWidth={bodyWidth}
                effectiveMetric={effectiveMetric}
                isRelative={isRelative}
                isFiltered={isFiltered}
                rankBands={rankBands}
                showDanBg={showDanBg}
                isDark={isDark}
                showSMA={showSMA}
                showVolume={showVolume}
                showDanMarkers={showDanMarkers}
                showHighLow={showHighLow}
                smaShortPoints={smaShortPoints}
                smaLongPoints={smaLongPoints}
                highLowAnnotations={highLowAnnotations}
                zeroY={zeroY}
                latestCandle={latestCandle}
                latestColor={latestColor}
                hoverIdxInView={hoverIdxInView}
                hoverY={hoverY}
                isDragging={isDragging}
                idxToX={idxToX}
                priceToY={priceToY}
                yToPrice={yToPrice}
                volumeToY={volumeToY}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerLeave}
              />
            </div>

            {/* フッター凡例 */}
            <div className="px-4 py-2 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ backgroundColor: UP_COLOR }} />
                  陽線（上昇）
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ backgroundColor: DOWN_COLOR }} />
                  陰線（下降）
                </span>
                {showSMA && (
                  <>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-3 h-0.5 inline-block" style={{ backgroundColor: SMA_SHORT_COLOR }} />
                      SMA{SMA_SHORT_PERIOD}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-3 h-0.5 inline-block" style={{ backgroundColor: SMA_LONG_COLOR }} />
                      SMA{SMA_LONG_PERIOD}
                    </span>
                  </>
                )}
                {showHighLow && (
                  <span className="inline-flex items-center gap-1">
                    <span className="w-3 border-t border-dashed inline-block" style={{ borderColor: UP_COLOR }} />
                    高値 / 安値（節目含む）
                  </span>
                )}
                {showDanMarkers && !isFiltered && (
                  <span className="inline-flex items-center gap-1">
                    <span className="text-emerald-500">▲</span>昇段 /{' '}
                    <span className="text-rose-500">▼</span>降段
                  </span>
                )}
                {showDanBg && visibleRanks.length > 0 && (
                  <span className="inline-flex flex-wrap items-center gap-1.5 pl-1 border-l border-slate-300/80 dark:border-slate-700">
                    <span className="text-slate-400 dark:text-slate-500">背景:</span>
                    {visibleRanks.map((rank) => {
                      const style = getRankBgStyle(rank, isDark);
                      return (
                        <span key={rank} className="inline-flex items-center gap-1">
                          <span
                            className="w-2.5 h-2.5 rounded-sm inline-block border"
                            style={{
                              backgroundColor: style.swatch,
                              borderColor: style.badgeBorder,
                            }}
                          />
                          <span>{rank}</span>
                        </span>
                      );
                    })}
                  </span>
                )}
              </div>
              <span className="hidden sm:inline">ホイールで拡大縮小 ・ ドラッグで左右スクロール</span>
            </div>
          </div>
          )}

          {viewMode !== 'chart' && (
            <CandlestickTable
              candles={candles}
              effectiveMetric={effectiveMetric}
              isRelative={isRelative}
              showTable={showTable}
              standalone={viewMode === 'table'}
              onToggleShowTable={() => setShowTable((v) => !v)}
              tableMode={tableMode}
              onChangeTableMode={setTableMode}
              tablePage={tablePage}
              onChangeTablePage={setTablePage}
            />
          )}
        </>
      )}
    </div>
  );
});

export default CandlestickChart;