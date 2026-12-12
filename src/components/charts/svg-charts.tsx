'use client';

import { useState } from 'react';
import { BarChart3, PieChart as PieIcon, TrendingUp } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';

export interface ChartDatum {
  label: string;
  value: number;
  displayValue: string;
  sublabel?: string;
}

export interface DonutSegment {
  label: string;
  count: number;
  tone: 'verified' | 'gold' | 'clay' | 'info' | 'muted';
}

const TONE_COLOR: Record<DonutSegment['tone'], string> = {
  verified: 'var(--verified)',
  gold: 'var(--seal-gold)',
  clay: 'var(--clay)',
  info: 'var(--info-text)',
  muted: 'var(--text-muted)',
};

export function BarChart({
  data,
  emptyTitle = 'No chart data in this period',
  emptyDescription = 'Adjust the date range or filters to view bar comparisons.',
}: {
  data: ChartDatum[];
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  if (!data.length || data.every((d) => d.value === 0)) {
    return (
      <EmptyState
        icon={<BarChart3 className="h-5 w-5" />}
        title={emptyTitle}
        description={emptyDescription}
      />
    );
  }

  const maxVal = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className="space-y-4">
      <div className="flex h-52 items-end gap-2 sm:gap-3 border-b border-[var(--border-subtle)] pb-2 pt-4">
        {data.map((item, idx) => {
          const pct = Math.max(4, Math.round((item.value / maxVal) * 100));
          const active = activeIdx === idx;
          return (
            <button
              key={item.label}
              type="button"
              onMouseEnter={() => setActiveIdx(idx)}
              onMouseLeave={() => setActiveIdx(null)}
              onFocus={() => setActiveIdx(idx)}
              onBlur={() => setActiveIdx(null)}
              className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5 focus-visible:outline-none cursor-pointer"
              aria-label={`${item.label}: ${item.displayValue}`}
            >
              <span
                className={`font-mono text-[10px] font-bold transition-opacity ${
                  active ? 'opacity-100 text-[var(--verified-text)]' : 'opacity-70 text-[var(--text-muted)]'
                }`}
              >
                {item.displayValue}
              </span>
              <div className="flex w-full max-w-[44px] flex-1 items-end">
                <div
                  style={{ height: `${pct}%` }}
                  className={`w-full rounded-t-xl transition-colors ${
                    active ? 'bg-[var(--seal-gold)]' : 'bg-[var(--verified)]'
                  }`}
                />
              </div>
              <span className="max-w-full truncate text-[11px] font-semibold text-[var(--text-secondary)]">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
      {activeIdx !== null && data[activeIdx] && (
        <div className="flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-2 text-xs">
          <span className="font-semibold text-[var(--text-primary)]">
            {data[activeIdx].label}
            {data[activeIdx].sublabel ? ` · ${data[activeIdx].sublabel}` : ''}
          </span>
          <span className="font-mono font-bold text-[var(--verified-text)]">
            {data[activeIdx].displayValue}
          </span>
        </div>
      )}
    </div>
  );
}

export function LineChart({
  data,
  emptyTitle = 'No trend points in this period',
  emptyDescription = 'Select a wider date range to inspect payment trends over time.',
}: {
  data: ChartDatum[];
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  if (!data.length) {
    return (
      <EmptyState
        icon={<TrendingUp className="h-5 w-5" />}
        title={emptyTitle}
        description={emptyDescription}
      />
    );
  }

  const width = 560;
  const height = 190;
  const padX = 24;
  const padY = 20;
  const maxVal = Math.max(...data.map((d) => d.value), 1);

  const coords = data.map((d, i) => {
    const x =
      data.length === 1
        ? width / 2
        : padX + (i / (data.length - 1)) * (width - padX * 2);
    const y =
      height - padY - (d.value / maxVal) * (height - padY * 2);
    return { x, y, ...d };
  });

  const polylinePoints = coords.map((c) => `${c.x},${c.y}`).join(' ');
  const areaPoints =
    coords.length > 0
      ? `${coords[0].x},${height - padY} ${polylinePoints} ${coords[coords.length - 1].x},${height - padY}`
      : '';

  return (
    <div className="space-y-3">
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-48 w-full min-w-[320px]"
          role="img"
          aria-label="Trend line chart"
        >
          {[0.25, 0.5, 0.75, 1].map((ratio) => {
            const gy = height - padY - ratio * (height - padY * 2);
            return (
              <line
                key={ratio}
                x1={padX}
                y1={gy}
                x2={width - padX}
                y2={gy}
                stroke="var(--border-subtle)"
                strokeDasharray="4 4"
              />
            );
          })}
          {coords.length > 1 && (
            <>
              <polygon
                points={areaPoints}
                fill="var(--mint-wash)"
                opacity="0.7"
              />
              <polyline
                fill="none"
                stroke="var(--verified)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={polylinePoints}
              />
            </>
          )}
          {coords.map((pt, idx) => (
            <g key={pt.label}>
              <circle
                cx={pt.x}
                cy={pt.y}
                r={activeIdx === idx ? 7 : 4.5}
                fill={activeIdx === idx ? 'var(--seal-gold)' : 'var(--verified)'}
                stroke="var(--bg-surface)"
                strokeWidth="2"
                className="cursor-pointer"
                onMouseEnter={() => setActiveIdx(idx)}
                onMouseLeave={() => setActiveIdx(null)}
              />
              <text
                x={pt.x}
                y={height - 4}
                textAnchor="middle"
                fontSize="10"
                fill="var(--text-muted)"
              >
                {pt.label}
              </text>
            </g>
          ))}
        </svg>
      </div>
      {activeIdx !== null && coords[activeIdx] ? (
        <div className="flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-2 text-xs">
          <span className="font-semibold">{coords[activeIdx].label}</span>
          <span className="font-mono font-bold text-[var(--verified-text)]">
            {coords[activeIdx].displayValue}
          </span>
        </div>
      ) : (
        <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
          <span>Points: {data.length}</span>
          <span>Hover a point to inspect value</span>
        </div>
      )}
    </div>
  );
}

export function DonutChart({
  segments,
  centerLabel = 'Total',
  emptyTitle = 'No status breakdown yet',
}: {
  segments: DonutSegment[];
  centerLabel?: string;
  emptyTitle?: string;
}) {
  const total = segments.reduce((sum, s) => sum + s.count, 0);
  if (total === 0) {
    return (
      <EmptyState
        icon={<PieIcon className="h-5 w-5" />}
        title={emptyTitle}
        description="Records matching your current filter will appear here."
      />
    );
  }

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row">
      <div className="relative flex h-40 w-40 shrink-0 items-center justify-center">
        <svg viewBox="0 0 140 140" className="h-40 w-40 -rotate-90" role="img" aria-label="Distribution chart">
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="var(--bg-subtle)"
            strokeWidth="18"
          />
          {segments
            .filter((s) => s.count > 0)
            .map((seg) => {
              const frac = seg.count / total;
              const dash = frac * circumference;
              const currentOffset = offset;
              offset += dash;
              return (
                <circle
                  key={seg.label}
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke={TONE_COLOR[seg.tone]}
                  strokeWidth="18"
                  strokeDasharray={`${dash} ${circumference - dash}`}
                  strokeDashoffset={-currentOffset}
                />
              );
            })}
        </svg>
        <div className="absolute text-center">
          <p className="font-mono text-2xl font-bold text-[var(--text-primary)]">{total}</p>
          <p className="text-[11px] font-semibold text-[var(--text-muted)]">{centerLabel}</p>
        </div>
      </div>

      <ul className="w-full space-y-2 text-xs">
        {segments.map((seg) => {
          const pct = Math.round((seg.count / total) * 100);
          return (
            <li
              key={seg.label}
              className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2"
            >
              <span className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: TONE_COLOR[seg.tone] }}
                />
                {seg.label}
              </span>
              <span className="font-mono font-bold tabular-nums text-[var(--text-secondary)]">
                {seg.count} ({pct}%)
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
