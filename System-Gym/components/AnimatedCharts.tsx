'use client';

import React, { useEffect, useMemo, useState } from 'react';

export interface CumulativePoint {
  day: number;
  label: string;
  currentCumulative: number;
  prevCumulative: number;
}

export interface WeeklyAttendancePoint {
  day: string;
  visits: number;
}

/** Smooth numeric count-up animation when value changes. */
export const AnimatedNumber = ({
  value,
  decimals = 0,
  durationMs = 650,
}: {
  value: number;
  decimals?: number;
  durationMs?: number;
}) => {
  const [displayVal, setDisplayVal] = useState(0);

  useEffect(() => {
    const target = Number.isFinite(value) ? value : 0;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayVal(target * eased);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDisplayVal(target);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, durationMs]);

  if (decimals > 0) {
    return (
      <>
        {displayVal.toLocaleString('en-US', {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        })}
      </>
    );
  }
  return <>{Math.round(displayVal).toLocaleString()}</>;
};

const formatAxisTick = (val: number) => {
  if (val >= 1000) {
    const k = val / 1000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return String(Math.round(val));
};

/** Builds a smooth Catmull-Rom cubic bezier SVG path through points. */
const buildSmoothPath = (coords: { x: number; y: number }[]) => {
  if (coords.length === 0) return '';
  if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;
  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(0, i - 1)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(coords.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
};

/** Interactive animated cumulative revenue comparison chart. */
export const CumulativeRevenueChart = ({
  data,
  currentLabel,
  prevLabel,
  height = 175,
  animKey,
}: {
  data: CumulativePoint[];
  currentLabel: string;
  prevLabel: string;
  height?: number;
  animKey?: string | number;
}) => {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const safeData = useMemo(() => {
    if (data && data.length > 0) return data;
    return [
      { day: 1, label: '01', currentCumulative: 0, prevCumulative: 0 },
      { day: 15, label: '15', currentCumulative: 0, prevCumulative: 0 },
    ];
  }, [data]);

  const rawMax = Math.max(
    ...safeData.map((d) => Math.max(d.currentCumulative || 0, d.prevCumulative || 0)),
    100
  );
  // Round ceiling nicely
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawMax)));
  const maxVal = Math.ceil(rawMax / magnitude) * magnitude || 1000;

  const W = 580;
  const H = 165;
  const padTop = 10;
  const padBottom = 10;
  const usableH = H - padTop - padBottom;

  const toCoords = (vals: number[]) =>
    vals.map((v, i) => ({
      x: safeData.length === 1 ? W / 2 : (i / (safeData.length - 1)) * W,
      y: padTop + usableH - (Math.min(maxVal, Math.max(0, v)) / maxVal) * usableH,
    }));

  const currCoords = toCoords(safeData.map((d) => d.currentCumulative || 0));
  const prevCoords = toCoords(safeData.map((d) => d.prevCumulative || 0));

  const currPath = buildSmoothPath(currCoords);
  const prevPath = buildSmoothPath(prevCoords);
  const currAreaPath =
    currCoords.length > 0
      ? `${currPath} L ${currCoords[currCoords.length - 1].x.toFixed(1)} ${H - padBottom} L ${currCoords[0].x.toFixed(1)} ${H - padBottom} Z`
      : '';

  const lastCoord = currCoords[currCoords.length - 1] || { x: W, y: H - padBottom };

  const xAxisIndices = useMemo(() => {
    const n = safeData.length;
    if (n <= 5) return safeData.map((_, i) => i);
    return [0, Math.floor(n * 0.25), Math.floor(n * 0.5), Math.floor(n * 0.75), n - 1];
  }, [safeData]);

  const activePoint = hoverIndex !== null ? safeData[hoverIndex] : null;
  const activeCurrCoord = hoverIndex !== null ? currCoords[hoverIndex] : null;
  const activePrevCoord = hoverIndex !== null ? prevCoords[hoverIndex] : null;

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * W;
    let closest = 0;
    let minDist = Infinity;
    currCoords.forEach((c, idx) => {
      const dist = Math.abs(c.x - relX);
      if (dist < minDist) {
        minDist = dist;
        closest = idx;
      }
    });
    setHoverIndex(closest);
  };

  return (
    <div style={{ position: 'relative', width: '100%', height: height + 34 }}>
      {/* Y Axis Labels (Left side in RTL layout) */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          bottom: 26,
          left: 0,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          fontSize: 11,
          color: '#55586d',
          fontFamily: 'Inter, sans-serif',
          userSelect: 'none',
        }}
      >
        <span>{formatAxisTick(maxVal)}</span>
        <span>{formatAxisTick(maxVal * 0.66)}</span>
        <span>{formatAxisTick(maxVal * 0.33)}</span>
        <span>0</span>
      </div>

      {/* Hover Tooltip */}
      {activePoint && activeCurrCoord && (
        <div
          style={{
            position: 'absolute',
            top: 4,
            right: 12,
            zIndex: 10,
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: 10,
            padding: '8px 12px',
            fontSize: 11,
            boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
            pointerEvents: 'none',
            minWidth: 155,
          }}
        >
          <div style={{ fontWeight: 800, color: 'var(--text-heading)', marginBottom: 4 }}>{activePoint.label}</div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, color: 'var(--accent-purple)', fontWeight: 700 }}>
            <span>{currentLabel}:</span>
            <span>{activePoint.currentCumulative.toLocaleString()} ج.م</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, color: '#94a3b8', fontWeight: 700, marginTop: 2 }}>
            <span>{prevLabel}:</span>
            <span>{activePoint.prevCumulative.toLocaleString()} ج.م</span>
          </div>
        </div>
      )}

      {/* SVG Canvas */}
      <div style={{ marginLeft: 42, height: '100%' }}>
        <svg
          key={animKey}
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverIndex(null)}
          style={{ width: '100%', height, overflow: 'visible', cursor: 'crosshair' }}
        >
          <defs>
            <linearGradient id="gymproAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#a3e635" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#a3e635" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid Lines */}
          {[0, 0.33, 0.66, 1].map((t, idx) => (
            <line
              key={idx}
              x1="0"
              y1={padTop + t * usableH}
              x2={W}
              y2={padTop + t * usableH}
              stroke="rgba(255,255,255,0.05)"
              strokeWidth="1"
            />
          ))}

          {/* Shaded Area */}
          {currAreaPath && (
            <path d={currAreaPath} fill="url(#gymproAreaGrad)" className="chart-area-fade" />
          )}

          {/* Previous Month Dashed Slate Line */}
          {prevPath && (
            <path
              d={prevPath}
              fill="none"
              stroke="#64748b"
              strokeWidth="2"
              strokeDasharray="5 5"
              opacity="0.8"
              className="chart-area-fade"
            />
          )}

          {/* Current Month Solid Animated Lime Line */}
          {currPath && (
            <path
              d={currPath}
              fill="none"
              stroke="#a3e635"
              strokeWidth="3"
              strokeLinecap="round"
              className="chart-line-draw"
            />
          )}

          {/* Hover Vertical Crosshair + Points */}
          {activeCurrCoord && activePrevCoord && (
            <>
              <line
                x1={activeCurrCoord.x}
                y1={padTop}
                x2={activeCurrCoord.x}
                y2={H - padBottom}
                stroke="rgba(163, 230, 53, 0.28)"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <circle cx={activePrevCoord.x} cy={activePrevCoord.y} r="4" fill="#64748b" stroke="var(--bg-card)" strokeWidth="2" />
              <circle cx={activeCurrCoord.x} cy={activeCurrCoord.y} r="5.5" fill="#a3e635" stroke="var(--bg-card)" strokeWidth="2" />
            </>
          )}

          {/* Pulsing End Point */}
          <circle
            cx={lastCoord.x}
            cy={lastCoord.y}
            r="9"
            fill="rgba(163, 230, 53, 0.28)"
            className="chart-pulse-ring"
          />
          <circle
            cx={lastCoord.x}
            cy={lastCoord.y}
            r="4.5"
            fill="#a3e635"
            stroke="var(--bg-card)"
            strokeWidth="2"
          />
        </svg>

        {/* X Axis Date Labels */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            marginTop: 8,
            fontSize: 11,
            color: '#55586d',
          }}
        >
          {xAxisIndices.map((idx) => (
            <span key={idx}>{safeData[idx]?.label}</span>
          ))}
        </div>
      </div>
    </div>
  );
};

/** Animated staggered bar chart for weekly attendance. */
export const AnimatedBarChart = ({
  data,
  animKey,
}: {
  data: WeeklyAttendancePoint[];
  animKey?: string | number;
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxVisits = Math.max(...data.map((d) => d.visits), 1);

  return (
    <div
      key={animKey}
      style={{
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        gap: 10,
        height: 165,
        paddingTop: 22,
        position: 'relative',
      }}
    >
      {data.map((item, idx) => {
        const isPeak = item.visits > 0 && item.visits === maxVisits;
        const hPct = item.visits === 0 ? 8 : Math.max(16, Math.round((item.visits / maxVisits) * 100));
        const isHovered = hoveredIdx === idx;

        return (
          <div
            key={item.day}
            onMouseEnter={() => setHoveredIdx(idx)}
            onMouseLeave={() => setHoveredIdx(null)}
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 8,
              height: '100%',
              justifyContent: 'flex-end',
              position: 'relative',
              cursor: 'pointer',
            }}
          >
            {/* Hover value badge */}
            {isHovered && (
              <div
                style={{
                  position: 'absolute',
                  top: -6,
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-heading)',
                  fontSize: 10,
                  fontWeight: 800,
                  padding: '2px 7px',
                  borderRadius: 6,
                  whiteSpace: 'nowrap',
                  zIndex: 5,
                }}
              >
                {item.visits} زيارة
              </div>
            )}

            <div
              className="chart-bar-grow"
              style={{
                width: '56%',
                maxWidth: 28,
                height: `${hPct}%`,
                borderRadius: '6px 6px 2px 2px',
                background: isPeak
                  ? 'linear-gradient(180deg, #bef264 0%, #84cc16 100%)'
                  : isHovered
                  ? '#d9f99d'
                  : 'linear-gradient(180deg, rgba(163, 230, 53, 0.72) 0%, rgba(101, 163, 13, 0.42) 100%)',
                boxShadow: isPeak
                  ? '0 0 16px rgba(163, 230, 53, 0.35)'
                  : isHovered
                  ? '0 0 12px rgba(163, 230, 53, 0.4)'
                  : 'none',
                opacity: item.visits === 0 ? 0.28 : 1,
                animationDelay: `${idx * 70}ms`,
                transition: 'background 0.2s ease, box-shadow 0.2s ease',
              }}
            />
            <span style={{ fontSize: 11, color: isHovered ? '#fff' : 'var(--text-muted)', transition: 'color 0.2s' }}>
              {item.day}
            </span>
          </div>
        );
      })}
    </div>
  );
};

/** Animated horizontal progress bar for subscription plan performance. */
export const AnimatedProgressBar = ({
  pct,
  color,
  delayMs = 0,
  animKey,
}: {
  pct: number;
  color: string;
  delayMs?: number;
  animKey?: string | number;
}) => (
  <div style={{ height: 6, borderRadius: 6, background: '#16202a', overflow: 'hidden' }}>
    <div
      key={animKey}
      className="chart-progress-fill"
      style={{
        width: `${Math.min(100, Math.max(4, pct))}%`,
        height: '100%',
        background: color,
        borderRadius: 6,
        animationDelay: `${delayMs}ms`,
        boxShadow: `0 0 10px ${color}55`,
      }}
    />
  </div>
);


export interface GroupedPeriodPoint {
  label: string;
  income: number;
  expense: number;
}

/** Animated grouped bar chart comparing income vs expenses across month periods. */
export const AnimatedGroupedBarChart = ({
  data,
  animKey,
}: {
  data: GroupedPeriodPoint[];
  animKey?: string | number;
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const safeData = data.length > 0 ? data : [{ label: '01-05', income: 0, expense: 0 }];
  const rawMax = Math.max(...safeData.map((d) => Math.max(d.income, d.expense)), 1000);
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawMax)));
  const maxVal = Math.ceil(rawMax / magnitude) * magnitude || 1000;

  return (
    <div style={{ position: 'relative', width: '100%', height: 215 }}>
      {/* Y Axis Labels */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          bottom: 26,
          left: 0,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          fontSize: 11,
          color: '#55586d',
          fontFamily: 'Inter, sans-serif',
        }}
      >
        <span>{formatAxisTick(maxVal)}</span>
        <span>{formatAxisTick(maxVal * 0.66)}</span>
        <span>{formatAxisTick(maxVal * 0.33)}</span>
        <span>0</span>
      </div>

      {/* Grouped Bars */}
      <div
        key={animKey}
        style={{
          marginLeft: 44,
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
        }}
      >
        <div
          style={{
            position: 'relative',
            height: 170,
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-around',
            borderBottom: '1px solid var(--border-color)',
            padding: '0 8px',
          }}
        >
          {/* Guide lines */}
          {[0.25, 0.5, 0.75].map((t, i) => (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: `${t * 100}%`,
                height: 1,
                background: 'rgba(255,255,255,0.04)',
                pointerEvents: 'none',
              }}
            />
          ))}

          {safeData.map((item, idx) => {
            const incPct = item.income > 0 ? Math.max(8, Math.round((item.income / maxVal) * 100)) : 4;
            const expPct = item.expense > 0 ? Math.max(8, Math.round((item.expense / maxVal) * 100)) : 4;
            const isHovered = hoveredIdx === idx;

            return (
              <div
                key={item.label}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                style={{
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'flex-end',
                  gap: 5,
                  height: '100%',
                  padding: '0 8px',
                  cursor: 'pointer',
                }}
              >
                {isHovered && (
                  <div
                    style={{
                      position: 'absolute',
                      top: -10,
                      left: '50%',
                      transform: 'translateX(-50%)',
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-color)',
                      borderRadius: 8,
                      padding: '6px 10px',
                      fontSize: 10,
                      whiteSpace: 'nowrap',
                      zIndex: 10,
                      boxShadow: '0 6px 18px rgba(0,0,0,0.45)',
                    }}
                  >
                    <div style={{ color: 'var(--text-heading)', fontWeight: 800, marginBottom: 2 }}>{item.label}</div>
                    <div style={{ color: '#a3e635', fontWeight: 700 }}>إيراد: {item.income.toLocaleString()} ج.م</div>
                    <div style={{ color: '#94a3b8', fontWeight: 700 }}>مصروف: {item.expense.toLocaleString()} ج.م</div>
                  </div>
                )}

                <div
                  className="chart-bar-grow"
                  style={{
                    width: 18,
                    height: `${incPct}%`,
                    background: 'linear-gradient(180deg, #bef264 0%, #84cc16 100%)',
                    borderRadius: '4px 4px 1px 1px',
                    opacity: item.income > 0 ? 1 : 0.25,
                    animationDelay: `${idx * 75}ms`,
                    boxShadow: isHovered ? '0 0 12px rgba(163, 230, 53, 0.45)' : 'none',
                  }}
                />
                <div
                  className="chart-bar-grow"
                  style={{
                    width: 16,
                    height: `${expPct}%`,
                    background: '#475569',
                    borderRadius: '4px 4px 1px 1px',
                    opacity: item.expense > 0 ? 1 : 0.25,
                    animationDelay: `${idx * 75 + 40}ms`,
                    boxShadow: isHovered ? '0 0 12px rgba(148, 163, 184, 0.4)' : 'none',
                  }}
                />
              </div>
            );
          })}
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-around',
            marginTop: 10,
            fontSize: 11,
            color: '#55586d',
          }}
        >
          {safeData.map((d) => (
            <span key={d.label}>{d.label}</span>
          ))}
        </div>
      </div>
    </div>
  );
};
