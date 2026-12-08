'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { formatCurrencyLabel, translateApiText } from '../lib/i18n';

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
      <span className="tabular-nums">
        {displayVal.toLocaleString('en-US', {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        })}
      </span>
    );
  }
  return <span className="tabular-nums">{Math.round(displayVal).toLocaleString()}</span>;
};

/** Continuous kinetic up-and-down equalizer bars next to live KPI stats. */
export const AnimatedStatEqualizer = ({
  color = '#a3e635',
  bars = 5,
  height = 24,
  active = true,
}: {
  color?: string;
  bars?: number;
  height?: number;
  active?: boolean;
}) => {
  const presets = [0.55, 0.9, 0.65, 1, 0.72, 0.85];
  return (
    <div
      aria-hidden="true"
      style={{
        display: 'inline-flex',
        alignItems: 'flex-end',
        gap: 3,
        height,
        padding: '2px 0',
      }}
    >
      {Array.from({ length: bars }).map((_, idx) => {
        const barMaxH = Math.round(height * presets[idx % presets.length]);
        return (
          <span
            key={idx}
            className={active ? 'stat-eq-bar' : undefined}
            style={{
              width: 3.5,
              height: barMaxH,
              borderRadius: 999,
              background: idx % 2 === 0 ? color : `${color}aa`,
              animationDelay: `${idx * 170}ms`,
              animationDuration: `${1.35 + (idx % 3) * 0.25}s`,
            }}
          />
        );
      })}
    </div>
  );
};

/** Compact animated SVG sparkline with area fill and floating live indicator. */
export const MiniSparkline = ({
  values,
  color = '#a3e635',
  height = 36,
}: {
  values: number[];
  color?: string;
  height?: number;
}) => {
  const uid = React.useId().replace(/:/g, '');
  const safeVals = values.length >= 2 ? values : [0, 4, 3, 7, 5, 9];
  const min = Math.min(...safeVals);
  const max = Math.max(...safeVals);
  const span = max - min || 1;
  const W = 120;
  const H = height;
  const pad = 4;

  const coords = safeVals.map((v, i) => ({
    x: (i / (safeVals.length - 1)) * (W - pad * 2) + pad,
    y: H - pad - ((v - min) / span) * (H - pad * 2),
  }));

  const d = buildSmoothPath(coords);
  const area = `${d} L ${coords[coords.length - 1].x.toFixed(1)} ${H} L ${coords[0].x.toFixed(1)} ${H} Z`;
  const last = coords[coords.length - 1];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height, overflow: 'visible', display: 'block' }}>
      <defs>
        <linearGradient id={`spark-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#spark-${uid})`} className="chart-area-fade" />
      <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" className="chart-line-draw" />
      <circle cx={last.x} cy={last.y} r="5.5" fill={`${color}33`} className="chart-pulse-ring" />
      <circle cx={last.x} cy={last.y} r="2.8" fill={color} className="stat-float-y" />
    </svg>
  );
};

/** Circular animated ring gauge (for active retention / goal ratio). */
export const AnimatedRingGauge = ({
  pct,
  size = 92,
  strokeWidth = 8,
  color = '#a3e635',
  label,
}: {
  pct: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  label?: string;
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(pct)));
  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgba(255, 255, 255, 0.08)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{
            transition: 'stroke-dashoffset 1s cubic-bezier(0.22, 1, 0.36, 1)',
            filter: `drop-shadow(0 0 6px ${color}55)`,
          }}
        />
      </svg>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <span className="tabular-nums" style={{ fontSize: 17, fontWeight: 900, color: 'var(--text-heading)', lineHeight: 1 }}>
          {clamped}%
        </span>
        {label && (
          <span style={{ fontSize: 9.5, color: 'var(--text-muted)', marginTop: 3, fontWeight: 600 }}>{label}</span>
        )}
      </div>
    </div>
  );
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

/** Interactive animated cumulative revenue comparison chart (supports smooth curve or vertical bars). */
export const CumulativeRevenueChart = ({
  data,
  currentLabel,
  prevLabel,
  height = 175,
  animKey,
  mode = 'curve',
}: {
  data: CumulativePoint[];
  currentLabel: string;
  prevLabel: string;
  height?: number;
  animKey?: string | number;
  mode?: 'curve' | 'bars';
}) => {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const { lang } = useLanguage();
  const currency = formatCurrencyLabel(lang);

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

  const localizedCurrLabel = translateApiText(currentLabel, lang);
  const localizedPrevLabel = translateApiText(prevLabel, lang);

  return (
    <div style={{ position: 'relative', width: '100%', height: height + 34, direction: 'ltr' }}>
      {/* Y Axis Labels */}
      <div
        className="tabular-nums"
        style={{
          position: 'absolute',
          top: 0,
          bottom: 26,
          left: 0,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          fontSize: 11,
          color: '#64748b',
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
            border: '1px solid rgba(163, 230, 53, 0.28)',
            borderRadius: 10,
            padding: '8px 12px',
            fontSize: 11,
            boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
            pointerEvents: 'none',
            minWidth: 165,
            direction: lang === 'ar' ? 'rtl' : 'ltr',
          }}
        >
          <div style={{ fontWeight: 800, color: 'var(--text-heading)', marginBottom: 4 }}>
            {translateApiText(activePoint.label, lang)}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, color: '#a3e635', fontWeight: 700 }}>
            <span>{localizedCurrLabel}:</span>
            <span className="tabular-nums">{activePoint.currentCumulative.toLocaleString()} {currency}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, color: '#94a3b8', fontWeight: 700, marginTop: 2 }}>
            <span>{localizedPrevLabel}:</span>
            <span className="tabular-nums">{activePoint.prevCumulative.toLocaleString()} {currency}</span>
          </div>
        </div>
      )}

      {/* SVG Canvas */}
      <div style={{ marginLeft: 42, height: '100%' }}>
        <svg
          key={`${animKey}-${mode}`}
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
            <linearGradient id="gymproBarGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#bef264" />
              <stop offset="100%" stopColor="#65a30d" stopOpacity="0.7" />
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

          {mode === 'bars' ? (
            <>
              {safeData.map((d, idx) => {
                const slotW = W / Math.max(safeData.length, 1);
                const barW = Math.min(18, Math.max(4, slotW * 0.52));
                const barH = Math.max(3, ((d.currentCumulative || 0) / maxVal) * usableH);
                const x = currCoords[idx].x - barW / 2;
                const y = H - padBottom - barH;
                const isHovered = hoverIndex === idx;
                return (
                  <rect
                    key={d.day}
                    x={x}
                    y={y}
                    width={barW}
                    height={barH}
                    rx={3}
                    fill={isHovered ? '#d9f99d' : 'url(#gymproBarGrad)'}
                    opacity={isHovered ? 1 : 0.88}
                    className="chart-bar-grow"
                    style={{ animationDelay: `${idx * 25}ms` }}
                  />
                );
              })}
            </>
          ) : (
            <>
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
            </>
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
              {mode === 'curve' && (
                <circle cx={activePrevCoord.x} cy={activePrevCoord.y} r="4" fill="#64748b" stroke="var(--bg-card)" strokeWidth="2" />
              )}
              <circle cx={activeCurrCoord.x} cy={activeCurrCoord.y} r="5.5" fill="#a3e635" stroke="var(--bg-card)" strokeWidth="2" />
            </>
          )}

          {/* Pulsing End Point */}
          {mode === 'curve' && (
            <>
              <circle
                cx={lastCoord.x}
                cy={lastCoord.y}
                r="10"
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
                className="stat-float-y"
              />
            </>
          )}
        </svg>

        {/* X Axis Date Labels */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            marginTop: 8,
            fontSize: 11,
            color: '#64748b',
          }}
        >
          {xAxisIndices.map((idx) => (
            <span key={idx}>{translateApiText(safeData[idx]?.label, lang)}</span>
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
  const { pick } = useLanguage();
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
            {isHovered && (
              <div
                className="tabular-nums"
                style={{
                  position: 'absolute',
                  top: -6,
                  background: 'var(--bg-card)',
                  border: '1px solid rgba(163, 230, 53, 0.3)',
                  color: 'var(--text-heading)',
                  fontSize: 10,
                  fontWeight: 800,
                  padding: '2px 7px',
                  borderRadius: 6,
                  whiteSpace: 'nowrap',
                  zIndex: 5,
                }}
              >
                {item.visits} {pick('زيارة', 'visits')}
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
  const { lang, pick } = useLanguage();
  const currency = formatCurrencyLabel(lang);
  const safeData = data.length > 0 ? data : [{ label: '01-05', income: 0, expense: 0 }];
  const rawMax = Math.max(...safeData.map((d) => Math.max(d.income, d.expense)), 1000);
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawMax)));
  const maxVal = Math.ceil(rawMax / magnitude) * magnitude || 1000;

  return (
    <div style={{ position: 'relative', width: '100%', height: 215, direction: 'ltr' }}>
      {/* Y Axis Labels */}
      <div
        className="tabular-nums"
        style={{
          position: 'absolute',
          top: 0,
          bottom: 26,
          left: 0,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          fontSize: 11,
          color: '#64748b',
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
                      border: '1px solid rgba(163, 230, 53, 0.28)',
                      borderRadius: 8,
                      padding: '6px 10px',
                      fontSize: 10,
                      whiteSpace: 'nowrap',
                      zIndex: 10,
                      boxShadow: '0 6px 18px rgba(0,0,0,0.45)',
                      direction: lang === 'ar' ? 'rtl' : 'ltr',
                    }}
                  >
                    <div style={{ color: 'var(--text-heading)', fontWeight: 800, marginBottom: 2 }}>{item.label}</div>
                    <div style={{ color: '#a3e635', fontWeight: 700 }}>
                      {pick('إيراد', 'Revenue')}: {item.income.toLocaleString()} {currency}
                    </div>
                    <div style={{ color: '#94a3b8', fontWeight: 700 }}>
                      {pick('مصروف', 'Expense')}: {item.expense.toLocaleString()} {currency}
                    </div>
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
            color: '#64748b',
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
