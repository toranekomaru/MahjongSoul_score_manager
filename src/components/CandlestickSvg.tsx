import React from 'react';
import {
  UP_COLOR,
  DOWN_COLOR,
  FLAT_COLOR,
  SMA_SHORT_COLOR,
  SMA_LONG_COLOR,
  formatCandleVal,
  getRankBgStyle,
  type CandleData,
  type CandlestickMetric,
  type RankBgBand,
} from '../lib/candlestick';

interface Props {
  chartWidth: number;
  totalHeight: number;
  leftPadding: number;
  rightAxisWidth: number;
  plotWidth: number;
  priceTop: number;
  priceHeight: number;
  priceBottom: number;
  volumeTop: number;
  volumeBottom: number;
  visibleCandles: CandleData[];
  priceTicks: number[];
  xTickIndices: number[];
  maxVolume: number;
  slotWidth: number;
  bodyWidth: number;
  effectiveMetric: CandlestickMetric;
  isRelative: boolean;
  isFiltered: boolean;
  rankBands: RankBgBand[];
  showDanBg: boolean;
  isDark: boolean;
  showSMA: boolean;
  showVolume: boolean;
  showDanMarkers: boolean;
  showHighLow: boolean;
  smaShortPoints: string;
  smaLongPoints: string;
  highLowAnnotations: {
    maxIdx: number;
    minIdx: number;
    swingHighs: number[];
    swingLows: number[];
  };
  zeroY: number | null;
  latestCandle: CandleData | null;
  latestColor: string;
  hoverIdxInView: number | null;
  hoverY: number | null;
  isDragging: boolean;
  idxToX: (idx: number) => number;
  priceToY: (val: number) => number;
  yToPrice: (y: number) => number;
  volumeToY: (vol: number) => number;
  onPointerDown: (e: React.PointerEvent<SVGSVGElement>) => void;
  onPointerMove: (e: React.PointerEvent<SVGSVGElement>) => void;
  onPointerUp: (e: React.PointerEvent<SVGSVGElement>) => void;
  onPointerLeave: (e: React.PointerEvent<SVGSVGElement>) => void;
}

const CandlestickSvg = React.memo(function CandlestickSvg({
  chartWidth,
  totalHeight,
  leftPadding,
  rightAxisWidth,
  plotWidth,
  priceTop,
  priceHeight,
  priceBottom,
  volumeTop,
  volumeBottom,
  visibleCandles,
  priceTicks,
  xTickIndices,
  maxVolume,
  slotWidth,
  bodyWidth,
  effectiveMetric,
  isRelative,
  isFiltered,
  rankBands,
  showDanBg,
  isDark,
  showSMA,
  showVolume,
  showDanMarkers,
  showHighLow,
  smaShortPoints,
  smaLongPoints,
  highLowAnnotations,
  zeroY,
  latestCandle,
  latestColor,
  hoverIdxInView,
  hoverY,
  isDragging,
  idxToX,
  priceToY,
  yToPrice,
  volumeToY,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerLeave,
}: Props) {
  return (
    <svg
      width={chartWidth}
      height={totalHeight}
      className={`block ${isDragging ? 'cursor-grabbing' : 'cursor-crosshair'}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerLeave={onPointerLeave}
    >
      <defs>
        <clipPath id="candle-plot-clip">
          <rect x={leftPadding} y={priceTop} width={plotWidth} height={priceHeight} />
        </clipPath>
      </defs>

      {/* 段位ごとの背景エリア */}
      {showDanBg && rankBands.length > 0 && (
        <g style={{ pointerEvents: 'none' }}>
          {rankBands.map((band) => {
            const x1 = leftPadding + band.startIdx * slotWidth;
            const x2 = leftPadding + (band.endIdx + 1) * slotWidth;
            const bandWidth = Math.max(0, x2 - x1);
            const style = getRankBgStyle(band.rank, isDark);
            const estLabelW = band.rank.length * 10 + 14;
            const showBandLabel = bandWidth >= estLabelW + 10;

            return (
              <g key={`rank-band-${band.startIdx}-${band.rank}`}>
                <rect
                  x={x1}
                  y={priceTop}
                  width={bandWidth}
                  height={priceHeight}
                  fill={style.fill}
                  fillOpacity={style.fillOpacity}
                />
                {showVolume && (
                  <rect
                    x={x1}
                    y={volumeTop}
                    width={bandWidth}
                    height={Math.max(0, volumeBottom - volumeTop)}
                    fill={style.fill}
                    fillOpacity={style.volumeFillOpacity}
                  />
                )}
                {band.startIdx > 0 && (
                  <>
                    <line
                      x1={x1}
                      y1={priceTop}
                      x2={x1}
                      y2={priceBottom}
                      stroke={style.accent}
                      strokeWidth={1}
                      strokeOpacity={isDark ? 0.36 : 0.32}
                      strokeDasharray="3 3"
                    />
                    {showVolume && (
                      <line
                        x1={x1}
                        y1={volumeTop}
                        x2={x1}
                        y2={volumeBottom}
                        stroke={style.accent}
                        strokeWidth={1}
                        strokeOpacity={isDark ? 0.28 : 0.24}
                        strokeDasharray="3 3"
                      />
                    )}
                  </>
                )}
                {showBandLabel && (
                  <g>
                    <rect
                      x={x1 + 5}
                      y={priceTop + 4}
                      width={estLabelW}
                      height={16}
                      rx={4}
                      fill={style.badgeBg}
                      stroke={style.badgeBorder}
                      strokeWidth={0.75}
                    />
                    <text
                      x={x1 + 5 + estLabelW / 2}
                      y={priceTop + 15.2}
                      textAnchor="middle"
                      fontSize={9.5}
                      fontWeight="bold"
                      fill={style.accent}
                    >
                      {band.rank}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </g>
      )}

      {/* 水平グリッド & 右Y軸ラベル */}
      {priceTicks.map((tick) => {
        const y = priceToY(tick);
        if (y < priceTop - 2 || y > priceBottom + 2) return null;
        return (
          <g key={`tick-${tick}`}>
            <line
              x1={leftPadding}
              y1={y}
              x2={leftPadding + plotWidth}
              y2={y}
              className="stroke-slate-200/80 dark:stroke-slate-800/70"
              strokeWidth={1}
              strokeDasharray="3 3"
            />
            <text
              x={leftPadding + plotWidth + 8}
              y={y + 3.5}
              fontSize={10.5}
              className="fill-slate-500 dark:fill-slate-400 tabular-nums"
            >
              {formatCandleVal(tick, effectiveMetric, isRelative)}
            </text>
          </g>
        );
      })}

      {/* 0ライン（相対推移のみ） */}
      {zeroY !== null && (
        <line
          x1={leftPadding}
          y1={zeroY}
          x2={leftPadding + plotWidth}
          y2={zeroY}
          className="stroke-slate-400 dark:stroke-slate-500"
          strokeWidth={1.2}
          strokeDasharray="6 4"
        />
      )}

      {/* ペイン境界線 */}
      <line
        x1={leftPadding}
        y1={priceBottom}
        x2={leftPadding + plotWidth}
        y2={priceBottom}
        className="stroke-slate-200 dark:stroke-slate-800"
        strokeWidth={1}
      />
      <line
        x1={leftPadding + plotWidth}
        y1={priceTop}
        x2={leftPadding + plotWidth}
        y2={volumeBottom}
        className="stroke-slate-200 dark:stroke-slate-800"
        strokeWidth={1}
      />

      {/* 出来高サブペイン背景線とラベル */}
      {showVolume && (
        <g>
          <line
            x1={leftPadding}
            y1={volumeTop}
            x2={leftPadding + plotWidth}
            y2={volumeTop}
            className="stroke-slate-200 dark:stroke-slate-800"
            strokeWidth={1}
          />
          <text
            x={leftPadding + 4}
            y={volumeTop + 12}
            fontSize={10}
            className="fill-slate-400 dark:fill-slate-500 font-semibold"
          >
            対局数
          </text>
          <text
            x={leftPadding + plotWidth + 8}
            y={volumeTop + 12}
            fontSize={10}
            className="fill-slate-400 dark:fill-slate-500 tabular-nums"
          >
            {maxVolume}戦
          </text>
          <line
            x1={leftPadding}
            y1={volumeBottom}
            x2={leftPadding + plotWidth}
            y2={volumeBottom}
            className="stroke-slate-200 dark:stroke-slate-800"
            strokeWidth={1}
          />
        </g>
      )}

      {/* X軸ラベル */}
      {xTickIndices.map((idx) => {
        const c = visibleCandles[idx];
        if (!c) return null;
        const x = idxToX(idx);
        return (
          <g key={`xtick-${c.key}`}>
            <line
              x1={x}
              y1={priceTop}
              x2={x}
              y2={volumeBottom}
              className="stroke-slate-100 dark:stroke-slate-800/40"
              strokeWidth={1}
            />
            <text
              x={x}
              y={volumeBottom + 17}
              textAnchor="middle"
              fontSize={10.5}
              className="fill-slate-500 dark:fill-slate-400 tabular-nums"
            >
              {c.label}
            </text>
          </g>
        );
      })}

      {/* 最新終値の水平破線 */}
      {latestCandle && (
        <line
          x1={leftPadding}
          y1={priceToY(latestCandle.close)}
          x2={leftPadding + plotWidth}
          y2={priceToY(latestCandle.close)}
          stroke={latestColor}
          strokeWidth={1}
          strokeDasharray="4 3"
          strokeOpacity={0.75}
        />
      )}

      {/* 移動平均線 */}
      <g clipPath="url(#candle-plot-clip)">
        {showSMA && smaLongPoints && (
          <polyline
            fill="none"
            stroke={SMA_LONG_COLOR}
            strokeWidth={1.6}
            strokeOpacity={0.9}
            points={smaLongPoints}
          />
        )}
        {showSMA && smaShortPoints && (
          <polyline
            fill="none"
            stroke={SMA_SHORT_COLOR}
            strokeWidth={1.6}
            strokeOpacity={0.95}
            points={smaShortPoints}
          />
        )}
      </g>

      {/* ロウソク足本体 & ヒゲ & 段位マーカー */}
      <g clipPath="url(#candle-plot-clip)">
        {visibleCandles.map((c, i) => {
          const x = idxToX(i);
          const color = c.isUp ? UP_COLOR : c.isFlat ? FLAT_COLOR : DOWN_COLOR;
          const yHigh = priceToY(c.high);
          const yLow = priceToY(c.low);
          const yOpen = priceToY(c.open);
          const yClose = priceToY(c.close);
          const bodyTop = Math.min(yOpen, yClose);
          const bodyHeight = Math.max(c.isFlat ? 1.5 : 2, Math.abs(yClose - yOpen));
          const isHovered = hoverIdxInView === i;

          return (
            <g key={c.key}>
              {isHovered && (
                <rect
                  x={leftPadding + i * slotWidth}
                  y={priceTop}
                  width={slotWidth}
                  height={priceHeight}
                  fill={color}
                  fillOpacity={0.07}
                />
              )}
              <line
                x1={x}
                y1={yHigh}
                x2={x}
                y2={yLow}
                stroke={color}
                strokeWidth={isHovered ? 2 : 1.4}
              />
              <rect
                x={x - bodyWidth / 2}
                y={bodyTop}
                width={bodyWidth}
                height={bodyHeight}
                fill={color}
                stroke={isHovered ? '#ffffff' : color}
                strokeWidth={isHovered ? 1 : 0.5}
                rx={Math.min(1.5, bodyWidth / 4)}
              />
              {showDanMarkers && !isFiltered && c.promotions > 0 && (
                <polygon
                  points={`${x},${Math.max(priceTop + 4, yHigh - 12)} ${x - 4.5},${Math.max(
                    priceTop + 11,
                    yHigh - 5
                  )} ${x + 4.5},${Math.max(priceTop + 11, yHigh - 5)}`}
                  fill={UP_COLOR}
                  stroke="#ffffff"
                  strokeWidth={0.8}
                />
              )}
              {showDanMarkers && !isFiltered && c.demotions > 0 && (
                <polygon
                  points={`${x},${Math.min(priceBottom - 4, yLow + 12)} ${x - 4.5},${Math.min(
                    priceBottom - 11,
                    yLow + 5
                  )} ${x + 4.5},${Math.min(priceBottom - 11, yLow + 5)}`}
                  fill={DOWN_COLOR}
                  stroke="#ffffff"
                  strokeWidth={0.8}
                />
              )}
            </g>
          );
        })}
      </g>

      {/* 出来高バー（対局数） */}
      {showVolume &&
        visibleCandles.map((c, i) => {
          const x = idxToX(i);
          const color = c.isUp ? UP_COLOR : c.isFlat ? FLAT_COLOR : DOWN_COLOR;
          const yTop = volumeToY(c.count);
          const h = Math.max(2, volumeBottom - yTop);
          const isHovered = hoverIdxInView === i;
          return (
            <rect
              key={`vol-${c.key}`}
              x={x - bodyWidth / 2}
              y={yTop}
              width={bodyWidth}
              height={h}
              fill={color}
              fillOpacity={isHovered ? 0.85 : 0.42}
              rx={1}
            />
          );
        })}

      {/* 株価風: 期間高値・安値ライン & 吹き出し & スイング節目ラベル */}
      {showHighLow &&
        highLowAnnotations.maxIdx >= 0 &&
        highLowAnnotations.minIdx >= 0 &&
        (() => {
          const maxC = visibleCandles[highLowAnnotations.maxIdx];
          const minC = visibleCandles[highLowAnnotations.minIdx];
          if (!maxC || !minC) return null;

          const maxX = idxToX(highLowAnnotations.maxIdx);
          const maxY = priceToY(maxC.high);
          const minX = idxToX(highLowAnnotations.minIdx);
          const minY = priceToY(minC.low);

          const maxLabelText = `高値 ${formatCandleVal(maxC.high, effectiveMetric, isRelative)} (${maxC.label})`;
          const minLabelText = `安値 ${formatCandleVal(minC.low, effectiveMetric, isRelative)} (${minC.label})`;
          const estWidth = (text: string) => Math.max(76, text.length * 7.2 + 16);
          const maxW = estWidth(maxLabelText);
          const minW = estWidth(minLabelText);
          const boxH = 19;

          const clampX = (centerX: number, w: number) =>
            Math.max(leftPadding + 2, Math.min(leftPadding + plotWidth - w - 2, centerX - w / 2));

          const maxExtraStem = showDanMarkers && !isFiltered && maxC.promotions > 0 ? 13 : 0;
          const minExtraStem = showDanMarkers && !isFiltered && minC.demotions > 0 ? 13 : 0;

          const maxBoxX = clampX(maxX, maxW);
          const maxBoxY = Math.max(priceTop + 2, maxY - 11 - maxExtraStem - boxH);
          const minBoxX = clampX(minX, minW);
          const minBoxY = Math.min(priceBottom - boxH - 2, minY + 11 + minExtraStem);

          return (
            <g style={{ pointerEvents: 'none' }}>
              <line
                x1={leftPadding}
                y1={maxY}
                x2={leftPadding + plotWidth}
                y2={maxY}
                stroke={UP_COLOR}
                strokeWidth={1}
                strokeDasharray="3 4"
                strokeOpacity={0.45}
              />
              <line
                x1={leftPadding}
                y1={minY}
                x2={leftPadding + plotWidth}
                y2={minY}
                stroke={DOWN_COLOR}
                strokeWidth={1}
                strokeDasharray="3 4"
                strokeOpacity={0.45}
              />

              {highLowAnnotations.swingHighs.map((sIdx) => {
                const sc = visibleCandles[sIdx];
                if (!sc) return null;
                const sx = idxToX(sIdx);
                const sy = priceToY(sc.high);
                const txt = formatCandleVal(sc.high, effectiveMetric, isRelative);
                const sw = Math.max(38, txt.length * 6.8 + 10);
                const sbx = clampX(sx, sw);
                const extra = showDanMarkers && !isFiltered && sc.promotions > 0 ? 12 : 0;
                const sby = Math.max(priceTop + 2, sy - 22 - extra);
                return (
                  <g key={`sh-${sc.key}`}>
                    <line
                      x1={sx}
                      y1={sy - 1}
                      x2={sx}
                      y2={sby + 15}
                      stroke={UP_COLOR}
                      strokeWidth={1}
                      strokeOpacity={0.7}
                    />
                    <rect
                      x={sbx}
                      y={sby}
                      width={sw}
                      height={15}
                      rx={4}
                      className="fill-white/95 dark:fill-slate-900/95"
                      stroke={UP_COLOR}
                      strokeWidth={1}
                      strokeOpacity={0.75}
                    />
                    <text
                      x={sbx + sw / 2}
                      y={sby + 10.5}
                      textAnchor="middle"
                      fontSize={9.5}
                      fontWeight="bold"
                      fill={UP_COLOR}
                      className="tabular-nums"
                    >
                      {txt}
                    </text>
                  </g>
                );
              })}

              {highLowAnnotations.swingLows.map((sIdx) => {
                const sc = visibleCandles[sIdx];
                if (!sc) return null;
                const sx = idxToX(sIdx);
                const sy = priceToY(sc.low);
                const txt = formatCandleVal(sc.low, effectiveMetric, isRelative);
                const sw = Math.max(38, txt.length * 6.8 + 10);
                const sbx = clampX(sx, sw);
                const extra = showDanMarkers && !isFiltered && sc.demotions > 0 ? 12 : 0;
                const sby = Math.min(priceBottom - 17, sy + 7 + extra);
                return (
                  <g key={`sl-${sc.key}`}>
                    <line
                      x1={sx}
                      y1={sy + 1}
                      x2={sx}
                      y2={sby}
                      stroke={DOWN_COLOR}
                      strokeWidth={1}
                      strokeOpacity={0.7}
                    />
                    <rect
                      x={sbx}
                      y={sby}
                      width={sw}
                      height={15}
                      rx={4}
                      className="fill-white/95 dark:fill-slate-900/95"
                      stroke={DOWN_COLOR}
                      strokeWidth={1}
                      strokeOpacity={0.75}
                    />
                    <text
                      x={sbx + sw / 2}
                      y={sby + 10.5}
                      textAnchor="middle"
                      fontSize={9.5}
                      fontWeight="bold"
                      fill={DOWN_COLOR}
                      className="tabular-nums"
                    >
                      {txt}
                    </text>
                  </g>
                );
              })}

              {/* 最高値コールアウト */}
              <circle cx={maxX} cy={maxY} r={2.8} fill={UP_COLOR} stroke="#ffffff" strokeWidth={1} />
              <line
                x1={maxX}
                y1={maxY - 2.5}
                x2={maxX}
                y2={maxBoxY + boxH}
                stroke={UP_COLOR}
                strokeWidth={1.2}
              />
              <rect x={maxBoxX} y={maxBoxY} width={maxW} height={boxH} rx={5} fill={UP_COLOR} />
              <text
                x={maxBoxX + maxW / 2}
                y={maxBoxY + 12.8}
                textAnchor="middle"
                fontSize={10}
                fontWeight="bold"
                fill="#ffffff"
                className="tabular-nums"
              >
                {maxLabelText}
              </text>

              {/* 最安値コールアウト */}
              <circle cx={minX} cy={minY} r={2.8} fill={DOWN_COLOR} stroke="#ffffff" strokeWidth={1} />
              <line
                x1={minX}
                y1={minY + 2.5}
                x2={minX}
                y2={minBoxY}
                stroke={DOWN_COLOR}
                strokeWidth={1.2}
              />
              <rect x={minBoxX} y={minBoxY} width={minW} height={boxH} rx={5} fill={DOWN_COLOR} />
              <text
                x={minBoxX + minW / 2}
                y={minBoxY + 12.8}
                textAnchor="middle"
                fontSize={10}
                fontWeight="bold"
                fill="#ffffff"
                className="tabular-nums"
              >
                {minLabelText}
              </text>
            </g>
          );
        })()}

      {/* 最新終値の右軸バッジ */}
      {latestCandle && (
        <g>
          <rect
            x={leftPadding + plotWidth + 2}
            y={Math.max(priceTop, Math.min(priceBottom - 18, priceToY(latestCandle.close) - 9))}
            width={rightAxisWidth - 4}
            height={18}
            rx={4}
            fill={latestColor}
          />
          <text
            x={leftPadding + plotWidth + rightAxisWidth / 2}
            y={Math.max(
              priceTop + 12.5,
              Math.min(priceBottom - 5.5, priceToY(latestCandle.close) + 3.5)
            )}
            textAnchor="middle"
            fontSize={10}
            fontWeight="bold"
            fill="#ffffff"
            className="tabular-nums"
          >
            {formatCandleVal(latestCandle.close, effectiveMetric, isRelative)}
          </text>
        </g>
      )}

      {/* クロスヘア */}
      {hoverIdxInView !== null && visibleCandles[hoverIdxInView] && (
        <g style={{ pointerEvents: 'none' }}>
          <line
            x1={idxToX(hoverIdxInView)}
            y1={priceTop}
            x2={idxToX(hoverIdxInView)}
            y2={volumeBottom}
            className="stroke-slate-500 dark:stroke-slate-400"
            strokeWidth={1}
            strokeDasharray="3 3"
          />
          <rect
            x={Math.max(
              leftPadding,
              Math.min(leftPadding + plotWidth - 68, idxToX(hoverIdxInView) - 34)
            )}
            y={volumeBottom + 4}
            width={68}
            height={19}
            rx={4}
            className="fill-slate-700 dark:fill-slate-200"
          />
          <text
            x={Math.max(
              leftPadding + 34,
              Math.min(leftPadding + plotWidth - 34, idxToX(hoverIdxInView))
            )}
            y={volumeBottom + 17}
            textAnchor="middle"
            fontSize={10.5}
            fontWeight="bold"
            className="fill-white dark:fill-slate-900 tabular-nums"
          >
            {visibleCandles[hoverIdxInView].label}
          </text>

          {hoverY !== null && (
            <>
              <line
                x1={leftPadding}
                y1={hoverY}
                x2={leftPadding + plotWidth}
                y2={hoverY}
                className="stroke-slate-500 dark:stroke-slate-400"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
              <rect
                x={leftPadding + plotWidth + 2}
                y={Math.max(priceTop, Math.min(priceBottom - 18, hoverY - 9))}
                width={rightAxisWidth - 4}
                height={18}
                rx={4}
                className="fill-slate-700 dark:fill-slate-200"
              />
              <text
                x={leftPadding + plotWidth + rightAxisWidth / 2}
                y={Math.max(priceTop + 12.5, Math.min(priceBottom - 5.5, hoverY + 3.5))}
                textAnchor="middle"
                fontSize={10}
                fontWeight="bold"
                className="fill-white dark:fill-slate-900 tabular-nums"
              >
                {formatCandleVal(yToPrice(hoverY), effectiveMetric, isRelative)}
              </text>
            </>
          )}
        </g>
      )}
    </svg>
  );
});

export default CandlestickSvg;