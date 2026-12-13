'use client';

import * as React from 'react';
import { Progress } from '@/components/ui/Progress';

interface RadarAxis {
  label: string;
  valueA: number;
  valueB?: number;
}

export function RadarChart({
  axes,
  labelA = 'Player A',
  labelB,
}: {
  axes: RadarAxis[];
  labelA?: string;
  labelB?: string;
}) {
  const cx = 120;
  const cy = 120;
  const radius = 82;
  const n = axes.length;

  const pointAt = (idx: number, val: number) => {
    const angle = (Math.PI * 2 * idx) / n - Math.PI / 2;
    const r = (Math.max(0, Math.min(100, val)) / 100) * radius;
    return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r];
  };

  const polyA = axes.map((a, i) => pointAt(i, a.valueA).join(',')).join(' ');
  const polyB = labelB ? axes.map((a, i) => pointAt(i, a.valueB || 0).join(',')).join(' ') : '';

  return (
    <div className="flex flex-col items-center gap-2">
      <svg viewBox="0 0 240 240" className="w-full max-w-[260px]">
        {[25, 50, 75, 100].map((ring) => (
          <circle
            key={ring}
            cx={cx}
            cy={cy}
            r={(ring / 100) * radius}
            fill="none"
            stroke="hsl(var(--border))"
            strokeWidth="0.7"
          />
        ))}
        {axes.map((a, i) => {
          const [lx, ly] = pointAt(i, 114);
          const [ex, ey] = pointAt(i, 100);
          return (
            <g key={a.label}>
              <line x1={cx} y1={cy} x2={ex} y2={ey} stroke="hsl(var(--border))" strokeWidth="0.7" />
              <text x={lx} y={ly} textAnchor="middle" dominantBaseline="middle" fill="hsl(var(--muted-foreground))" fontSize="8.5">
                {a.label}
              </text>
            </g>
          );
        })}
        <polygon points={polyA} fill="hsl(var(--primary) / 0.28)" stroke="hsl(var(--primary))" strokeWidth="1.8" />
        {polyB && (
          <polygon points={polyB} fill="rgba(56, 189, 248, 0.22)" stroke="#38bdf8" strokeWidth="1.8" />
        )}
      </svg>
      <div className="flex items-center gap-4 text-xs">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-primary" /> {labelA}
        </span>
        {labelB && (
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-400" /> {labelB}
          </span>
        )}
      </div>
    </div>
  );
}

export function TrendLineChart({
  data,
}: {
  data: Array<{ date: string; xg: number; goalsFor: number }>;
}) {
  if (!data || data.length === 0) {
    return <div className="py-10 text-center text-sm text-muted-foreground">No match trend data recorded yet.</div>;
  }
  const w = 480;
  const h = 160;
  const pad = 20;
  const maxVal = Math.max(2.5, ...data.flatMap((d) => [d.xg, d.goalsFor]));

  const pts = (key: 'xg' | 'goalsFor') =>
    data
      .map((d, i) => {
        const x = pad + (i / Math.max(1, data.length - 1)) * (w - pad * 2);
        const y = h - pad - (d[key] / maxVal) * (h - pad * 2);
        return `${x},${y}`;
      })
      .join(' ');

  return (
    <div className="space-y-2">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full">
        <line x1={pad} y1={h - pad} x2={w - pad} y2={h - pad} stroke="hsl(var(--border))" strokeWidth="1" />
        <polyline fill="none" stroke="hsl(var(--primary))" strokeWidth="2.2" points={pts('xg')} />
        <polyline fill="none" stroke="#38bdf8" strokeWidth="2.2" strokeDasharray="4 3" points={pts('goalsFor')} />
      </svg>
      <div className="flex items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><span className="h-2 w-4 bg-primary inline-block" /> Expected Goals (xG)</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-4 bg-sky-400 inline-block" /> Actual Goals</span>
      </div>
    </div>
  );
}

export function PercentileBar({ label, percentile, rawValue }: { label: string; percentile: number | null; rawValue: number }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span>{label}</span>
        <span className="font-num font-semibold">
          {rawValue.toFixed(2)}/90 · {percentile !== null ? `${percentile}th pct` : 'Low sample'}
        </span>
      </div>
      <Progress value={percentile ?? 0} />
    </div>
  );
}
