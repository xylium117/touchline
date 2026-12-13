'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface PitchShot {
  id: string;
  x: number;
  y: number;
  xg: number;
  outcome: string;
  player_name?: string;
  minute?: number;
}

export interface PassingNode {
  playerId: string;
  name: string;
  x: number;
  y: number;
  passes: number;
}

export interface PassingEdge {
  source: string;
  target: string;
  count: number;
}

interface PitchMapProps {
  mode: 'shots' | 'network' | 'defensive' | 'heatmap';
  shots?: PitchShot[];
  network?: { nodes: PassingNode[]; edges: PassingEdge[] };
  defensiveActions?: Array<{ id: string; x: number; y: number; event_type: string; outcome: string; player_name?: string; minute?: number }>;
  className?: string;
}

export function PitchMap({ mode, shots = [], network, defensiveActions = [], className }: PitchMapProps) {
  const [hovered, setHovered] = React.useState<string | null>(null);

  const nodeMap = React.useMemo(() => {
    const m = new Map<string, PassingNode>();
    (network?.nodes || []).forEach((n) => m.set(n.playerId, n));
    return m;
  }, [network]);

  // 10x7 density grid for heatmap mode
  const heatCells = React.useMemo(() => {
    if (mode !== 'heatmap') return [];
    const pts = [
      ...shots.map((s) => ({ x: s.x, y: s.y })),
      ...defensiveActions.map((d) => ({ x: d.x, y: d.y })),
      ...(network?.nodes || []).map((n) => ({ x: n.x, y: n.y })),
    ];
    const cols = 10;
    const rows = 7;
    const grid = Array.from({ length: rows }, () => Array(cols).fill(0));
    pts.forEach((p) => {
      const c = Math.max(0, Math.min(cols - 1, Math.floor((p.x / 105) * cols)));
      const r = Math.max(0, Math.min(rows - 1, Math.floor((p.y / 68) * rows)));
      grid[r][c] += 1;
    });
    const maxVal = Math.max(1, ...grid.flat());
    const cells: Array<{ x: number; y: number; w: number; h: number; opacity: number }> = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (grid[r][c] > 0) {
          cells.push({
            x: (c * 105) / cols,
            y: (r * 68) / rows,
            w: 105 / cols,
            h: 68 / rows,
            opacity: 0.15 + (grid[r][c] / maxVal) * 0.65,
          });
        }
      }
    }
    return cells;
  }, [mode, shots, defensiveActions, network]);

  return (
    <div className={cn('relative w-full', className)}>
      <svg viewBox="0 0 105 68" className="w-full rounded-xl border border-border/50 bg-emerald-950/80 shadow-inner">
        {/* Pitch markings (105x68m Hattrk coordinate system) */}
        <rect x="0" y="0" width="105" height="68" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="0.4" />
        <line x1="52.5" y1="0" x2="52.5" y2="68" stroke="rgba(255,255,255,0.2)" strokeWidth="0.35" />
        <circle cx="52.5" cy="34" r="9.15" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="0.35" />
        {/* Left penalty box */}
        <rect x="0" y="13.84" width="16.5" height="40.32" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="0.35" />
        <rect x="0" y="24.84" width="5.5" height="18.32" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="0.35" />
        {/* Right penalty box */}
        <rect x="88.5" y="13.84" width="16.5" height="40.32" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="0.35" />
        <rect x="99.5" y="24.84" width="5.5" height="18.32" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="0.35" />

        {mode === 'heatmap' &&
          heatCells.map((cell, i) => (
            <rect
              key={i}
              x={cell.x}
              y={cell.y}
              width={cell.w}
              height={cell.h}
              fill={`rgba(34, 197, 94, ${cell.opacity})`}
            />
          ))}

        {mode === 'shots' &&
          shots.map((s) => {
            const radius = Math.max(1.0, Math.min(3.4, 0.9 + (s.xg || 0.05) * 3.2));
            const fill =
              s.outcome === 'goal' ? '#22c55e' : s.outcome === 'saved' ? '#f59e0b' : '#ef4444';
            return (
              <circle
                key={s.id}
                cx={s.x}
                cy={s.y}
                r={radius}
                fill={fill}
                fillOpacity={0.85}
                stroke="#ffffff"
                strokeWidth="0.3"
                className="cursor-pointer transition-transform"
                onMouseEnter={() =>
                  setHovered(`${s.player_name || 'Shot'} (${s.minute || 0}') · ${s.outcome} · xG ${(s.xg || 0).toFixed(2)}`)
                }
                onMouseLeave={() => setHovered(null)}
              />
            );
          })}

        {mode === 'defensive' &&
          defensiveActions.map((d) => {
            const fill =
              d.event_type === 'tackle' ? '#38bdf8' : d.event_type === 'interception' ? '#a855f7' : '#fb923c';
            return (
              <circle
                key={d.id}
                cx={d.x}
                cy={d.y}
                r={1.15}
                fill={fill}
                fillOpacity={0.85}
                stroke="#ffffff"
                strokeWidth="0.2"
                className="cursor-pointer"
                onMouseEnter={() =>
                  setHovered(`${d.player_name || 'Player'} (${d.minute || 0}') · ${d.event_type} (${d.outcome})`)
                }
                onMouseLeave={() => setHovered(null)}
              />
            );
          })}

        {mode === 'network' && network && (
          <>
            {network.edges.map((e, i) => {
              const s = nodeMap.get(e.source);
              const t = nodeMap.get(e.target);
              if (!s || !t) return null;
              return (
                <line
                  key={i}
                  x1={s.x}
                  y1={s.y}
                  x2={t.x}
                  y2={t.y}
                  stroke="rgba(52, 211, 153, 0.55)"
                  strokeWidth={Math.max(0.35, Math.min(1.8, e.count * 0.25))}
                />
              );
            })}
            {network.nodes.map((n) => (
              <g
                key={n.playerId}
                className="cursor-pointer"
                onMouseEnter={() => setHovered(`${n.name} · ${n.passes} passes`)}
                onMouseLeave={() => setHovered(null)}
              >
                <circle
                  cx={n.x}
                  cy={n.y}
                  r={Math.max(1.5, Math.min(3.2, 1.3 + n.passes * 0.12))}
                  fill="#10b981"
                  stroke="#ffffff"
                  strokeWidth="0.35"
                />
                <text
                  x={n.x}
                  y={n.y - 2.6}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="2.2"
                  fontWeight="600"
                >
                  {n.name.split(' ').slice(-1)[0]}
                </text>
              </g>
            ))}
          </>
        )}
      </svg>

      {hovered && (
        <div className="mt-2 rounded-lg border border-border/50 bg-card/90 px-3 py-1.5 text-xs font-medium">
          {hovered}
        </div>
      )}
    </div>
  );
}
