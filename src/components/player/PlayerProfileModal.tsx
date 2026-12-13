'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  User,
  Shield,
  Star,
  Award,
  TrendingUp,
  TrendingDown,
  Calendar,
  Heart,
  Activity,
  Zap,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Flame,
  Sparkles,
  BarChart2,
  Stethoscope,
  ChevronRight,
  Globe,
  Smile,
  Clock,
  Coins,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/Tabs';
import { Separator } from '@/components/ui/Separator';
import { Progress } from '@/components/ui/Progress';
import { formatCurrency, formatWage, getAge, getPositionBadgeClass, getAttributeColor, getAttributeHex, getAttributeBgClass, getCountryFlagUrl, calculatePlayerMarketValue, getPlayerMarketValueDetails } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';
import { useGameStore } from '@/store';
import { PitchMap } from '@/components/analytics/PitchMap';
import { RadarChart, PercentileBar } from '@/components/analytics/AnalyticsCharts';

export interface PlayerProfileData {
  id: string;
  firstName: string;
  lastName: string;
  fullName?: string;
  eaId?: number;
  rarity?: string;
  nationality: string;
  dateOfBirth: string;
  position: string;
  allPositions?: string[];
  clubId: string;
  height?: string;
  weight?: string;
  preferredFoot?: string;
  weakFoot?: number;
  skillMoves?: number;
  accelerateType?: string;
  bodyType?: string;
  gender?: string;
  overall?: number;
  age?: number;
  value: number;
  wage: number;
  contractUntil: string;
  morale: number;
  condition: number;
  attributes: {
    technical: number;
    mental: number;
    physical: number;
    goalkeeping?: number;
    pace?: number;
    finishing?: number;
    shortPassing?: number;
    dribbling?: number;
    defAwareness?: number;
    standingTackle?: number;
    vision?: number;
    crossing?: number;
    longPassing?: number;
    curve?: number;
    agility?: number;
    balance?: number;
    reactions?: number;
    ballControl?: number;
    composure?: number;
    interceptions?: number;
    headingAccuracy?: number;
    slidingTackle?: number;
    jumping?: number;
    stamina?: number;
    strength?: number;
    aggression?: number;
    gkDiving?: number;
    gkReflexes?: number;
    gkPositioning?: number;
    gkHandling?: number;
  };
  faceStats?: {
    pace: number;
    shooting: number;
    passing: number;
    dribbling: number;
    defending: number;
    physicality: number;
  };
  detailedStats?: Record<string, number>;
  playstylesPlus?: string[];
  playstylesBase?: string[];
  fcIqRoles?: string[];
}

interface PlayerProfileModalProps {
  player: PlayerProfileData | null;
  club: {
    name: string;
    reputation: number;
    colors?: { primary?: string; secondary?: string };
    finances?: { balance: number; transferBudget: number; wageBudget: number };
    league?: string;
  } | null;
  isOpen: boolean;
  onClose: () => void;
}

// Pseudo-random deterministic number based on string seed
function seededHash(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

// -------------------------------------------------------------
// Visual Graph 1: Player Radar / Spider Chart (Hexagonal Profile)
// -------------------------------------------------------------
interface RadarChartProps {
  stats: { label: string; val: number; sub: string }[];
  primaryColor?: string;
}

function PlayerRadarChart({ stats, primaryColor = '#10b981' }: RadarChartProps) {
  const size = 280;
  const center = size / 2;
  const radius = 86;
  const numAxes = stats.length || 6;
  const levels = [0.25, 0.5, 0.75, 1.0];

  const getCoordinates = (index: number, valueRatio: number) => {
    const angle = (Math.PI * 2 / numAxes) * index - Math.PI / 2;
    const x = center + Math.cos(angle) * radius * valueRatio;
    const y = center + Math.sin(angle) * radius * valueRatio;
    return { x, y, angle };
  };

  const dataPoints = stats.map((s, i) => {
    const ratio = Math.max(0.12, Math.min(1.0, s.val / 100));
    return getCoordinates(i, ratio);
  });
  const dataPolygon = dataPoints.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const avgStat = Math.round(stats.reduce((a, b) => a + b.val, 0) / (stats.length || 1));

  return (
    <div className="flex flex-col items-center justify-center p-3 rounded-xl border border-border/60 bg-muted/20">
      <div className="flex items-center justify-between w-full mb-1">
        <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <Activity className="h-3.5 w-3.5 text-primary" />
          Attribute Radar Profile
        </h4>
        <span className="text-[11px] font-mono font-bold" style={{ color: getAttributeHex(avgStat) }}>
          Avg: {avgStat}
        </span>
      </div>

      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="overflow-visible select-none drop-shadow-md my-1"
      >
        <defs>
          <radialGradient id="radarFillGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={primaryColor} stopOpacity="0.45" />
            <stop offset="100%" stopColor={primaryColor} stopOpacity="0.1" />
          </radialGradient>
        </defs>

        {/* Concentric grid rings */}
        {levels.map((level, lvlIdx) => {
          const points = stats.map((_, i) => {
            const { x, y } = getCoordinates(i, level);
            return `${x.toFixed(1)},${y.toFixed(1)}`;
          }).join(' ');
          return (
            <polygon
              key={lvlIdx}
              points={points}
              fill="none"
              stroke="rgba(255, 255, 255, 0.09)"
              strokeDasharray={lvlIdx === levels.length - 1 ? undefined : '2 3'}
              strokeWidth={lvlIdx === levels.length - 1 ? '1.5' : '1'}
            />
          );
        })}

        {/* Radial Axis Lines */}
        {stats.map((_, i) => {
          const { x, y } = getCoordinates(i, 1.0);
          return (
            <line
              key={i}
              x1={center}
              y1={center}
              x2={x}
              y2={y}
              stroke="rgba(255, 255, 255, 0.12)"
              strokeWidth="1"
            />
          );
        })}

        {/* Filled Data Polygon */}
        <polygon
          points={dataPolygon}
          fill="url(#radarFillGrad)"
          stroke={primaryColor}
          strokeWidth="2.5"
          className="transition-all duration-500 ease-out"
        />

        {/* Vertices */}
        {dataPoints.map((p, i) => {
          const hex = getAttributeHex(stats[i].val);
          return (
            <g key={i}>
              <circle
                cx={p.x}
                cy={p.y}
                r="4.5"
                fill={hex}
                stroke="#0f172a"
                strokeWidth="2"
              />
            </g>
          );
        })}

        {/* Outer Labels */}
        {stats.map((s, i) => {
          const { angle } = getCoordinates(i, 1.0);
          const labelDist = radius + 25;
          const lx = center + Math.cos(angle) * labelDist;
          const ly = center + Math.sin(angle) * labelDist;
          const hex = getAttributeHex(s.val);

          return (
            <g key={s.sub}>
              <text
                x={lx}
                y={ly - 4}
                textAnchor="middle"
                dominantBaseline="central"
                className="text-[10px] font-black tracking-wider fill-muted-foreground uppercase"
              >
                {s.sub}
              </text>
              <text
                x={lx}
                y={ly + 8}
                textAnchor="middle"
                dominantBaseline="central"
                fill={hex}
                className="text-[11px] font-black font-mono"
              >
                {s.val}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="flex items-center justify-between w-full text-[11px] px-2 pt-1 border-t border-border/40 text-muted-foreground">
        <span>Scout Rating: <span className="font-semibold text-foreground">{avgStat >= 85 ? 'Elite Class' : avgStat >= 78 ? 'Key Player' : avgStat >= 70 ? 'Squad Depth' : 'Developing'}</span></span>
        <span className="font-mono text-primary font-bold">100 Max</span>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// Visual Graph 1B: Tactical Multi-Dimension Radar Card Component
// -------------------------------------------------------------
interface TacticalRadarProps {
  title: string;
  subtitle: string;
  color: string;
  stats: { label: string; val: number; sub: string; displayVal?: string }[];
}

function TacticalRadarCard({ title, subtitle, color, stats }: TacticalRadarProps) {
  const size = 220;
  const center = size / 2;
  const radius = 62;
  const numAxes = stats.length || 6;
  const levels = [0.25, 0.5, 0.75, 1.0];

  const getCoordinates = (index: number, valueRatio: number) => {
    const angle = (Math.PI * 2 / numAxes) * index - Math.PI / 2;
    const x = center + Math.cos(angle) * radius * valueRatio;
    const y = center + Math.sin(angle) * radius * valueRatio;
    return { x, y, angle };
  };

  const dataPoints = stats.map((s, i) => {
    const ratio = Math.max(0.15, Math.min(1.0, s.val / 100));
    return getCoordinates(i, ratio);
  });
  const dataPolygon = dataPoints.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const avgStat = Math.round(stats.reduce((a, b) => a + b.val, 0) / (stats.length || 1));
  const gradId = `tacGrad-${title.replace(/[^a-zA-Z0-9]/g, '')}`;

  return (
    <div className="rounded-xl border border-border/60 bg-muted/20 p-4 flex flex-col justify-between hover:border-border transition-all">
      <div>
        <div className="flex items-center justify-between mb-1">
          <h4 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full inline-block" style={{ backgroundColor: color }} />
            {title}
          </h4>
          <span className="text-xs font-mono font-black" style={{ color: getAttributeHex(avgStat) }}>
            {avgStat}
          </span>
        </div>
        <p className="text-[11px] text-muted-foreground line-clamp-1 mb-1">{subtitle}</p>
      </div>

      <div className="flex justify-center items-center my-1">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="overflow-visible select-none drop-shadow-sm"
        >
          <defs>
            <radialGradient id={gradId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={color} stopOpacity="0.4" />
              <stop offset="100%" stopColor={color} stopOpacity="0.06" />
            </radialGradient>
          </defs>

          {/* Level polygons */}
          {levels.map((level, lvlIdx) => {
            const points = stats.map((_, i) => {
              const { x, y } = getCoordinates(i, level);
              return `${x.toFixed(1)},${y.toFixed(1)}`;
            }).join(' ');
            return (
              <polygon
                key={lvlIdx}
                points={points}
                fill="none"
                stroke="rgba(255, 255, 255, 0.08)"
                strokeDasharray={lvlIdx === levels.length - 1 ? undefined : '2 3'}
                strokeWidth={lvlIdx === levels.length - 1 ? '1.2' : '0.8'}
              />
            );
          })}

          {/* Radial Axis Lines */}
          {stats.map((_, i) => {
            const { x, y } = getCoordinates(i, 1.0);
            return (
              <line
                key={i}
                x1={center}
                y1={center}
                x2={x}
                y2={y}
                stroke="rgba(255, 255, 255, 0.1)"
                strokeWidth="1"
              />
            );
          })}

          {/* Data polygon */}
          <polygon
            points={dataPolygon}
            fill={`url(#${gradId})`}
            stroke={color}
            strokeWidth="2"
            className="transition-all duration-500 ease-out"
          />

          {/* Vertices */}
          {dataPoints.map((p, i) => (
            <circle
              key={i}
              cx={p.x}
              cy={p.y}
              r="3"
              fill={getAttributeHex(stats[i].val)}
              stroke="#0f172a"
              strokeWidth="1.5"
            />
          ))}

          {/* Outer Labels */}
          {stats.map((s, i) => {
            const { angle } = getCoordinates(i, 1.0);
            const labelDist = radius + 20;
            const lx = center + Math.cos(angle) * labelDist;
            const ly = center + Math.sin(angle) * labelDist;
            const hex = getAttributeHex(s.val);

            return (
              <g key={s.sub + i}>
                <text
                  x={lx}
                  y={ly - 3}
                  textAnchor="middle"
                  dominantBaseline="central"
                  className="text-[9px] font-bold tracking-tight fill-muted-foreground uppercase"
                >
                  {s.sub}
                </text>
                <text
                  x={lx}
                  y={ly + 7}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={hex}
                  className="text-[10px] font-black font-mono"
                >
                  {s.displayVal || s.val}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-border/40 text-[10px] text-muted-foreground">
        <span>Efficiency: <span className="font-semibold text-foreground">{avgStat >= 85 ? 'World Class' : avgStat >= 78 ? 'Superior' : avgStat >= 70 ? 'Proficient' : 'Developing'}</span></span>
        <span className="font-mono font-bold" style={{ color }}>{avgStat >= 80 ? 'Key Strength' : 'Balanced'}</span>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// Visual Graph 2: Market Value Career Trajectory & Trend Area Chart
// -------------------------------------------------------------
interface MarketValueTrendProps {
  currentValue: number;
  age: number;
  ovr: number;
  primaryColor?: string;
}

function MarketValueTrendChart({ currentValue, age, ovr, primaryColor = '#10b981' }: MarketValueTrendProps) {
  const isWonderkid = age <= 22;
  const isPrime = age > 22 && age <= 28;

  const points = React.useMemo(() => {
    if (isWonderkid) {
      return [
        { label: '2 Yrs Ago', val: Math.round(currentValue * 0.28), date: '2022' },
        { label: '1 Yr Ago', val: Math.round(currentValue * 0.55), date: '2023' },
        { label: '6 Mo Ago', val: Math.round(currentValue * 0.82), date: '2024' },
        { label: 'Current', val: currentValue, date: 'Present', isCurrent: true },
        { label: 'Projected', val: Math.round(currentValue * 1.35), date: '2026', isProjected: true },
      ];
    } else if (isPrime) {
      return [
        { label: '2 Yrs Ago', val: Math.round(currentValue * 0.72), date: '2022' },
        { label: '1 Yr Ago', val: Math.round(currentValue * 0.88), date: '2023' },
        { label: '6 Mo Ago', val: Math.round(currentValue * 0.95), date: '2024' },
        { label: 'Current', val: currentValue, date: 'Present', isCurrent: true },
        { label: 'Projected', val: Math.round(currentValue * 1.08), date: '2026', isProjected: true },
      ];
    } else {
      return [
        { label: '2 Yrs Ago', val: Math.round(currentValue * 1.35), date: '2022' },
        { label: '1 Yr Ago', val: Math.round(currentValue * 1.20), date: '2023' },
        { label: '6 Mo Ago', val: Math.round(currentValue * 1.08), date: '2024' },
        { label: 'Current', val: currentValue, date: 'Present', isCurrent: true },
        { label: 'Projected', val: Math.round(currentValue * 0.82), date: '2026', isProjected: true },
      ];
    }
  }, [currentValue, age, isWonderkid, isPrime]);

  const maxVal = Math.max(...points.map(p => p.val));
  const peakVal = Math.max(...points.slice(0, 4).map(p => p.val));

  const width = 520;
  const height = 180;
  const padX = 50;
  const padY = 32;
  const plotWidth = width - padX * 2;
  const plotHeight = height - padY * 2;

  const getCoords = (idx: number, val: number) => {
    const x = padX + (idx / (points.length - 1)) * plotWidth;
    const yRange = maxVal * 1.18 || 1;
    const y = padY + plotHeight - (val / yRange) * plotHeight;
    return { x, y };
  };

  const coords = points.map((p, idx) => getCoords(idx, p.val));

  // Solid path for historical actuals (points 0-3)
  const actualPath = coords.slice(0, 4).reduce((acc, c, idx) => {
    if (idx === 0) return `M ${c.x} ${c.y}`;
    const prev = coords[idx - 1];
    const cpX = (prev.x + c.x) / 2;
    return `${acc} C ${cpX} ${prev.y}, ${cpX} ${c.y}, ${c.x} ${c.y}`;
  }, '');

  // Filled area under solid path
  const actualArea = `${actualPath} L ${coords[3].x} ${padY + plotHeight} L ${coords[0].x} ${padY + plotHeight} Z`;

  // Dashed projection path (point 3 to 4)
  const projPrev = coords[3];
  const projC = coords[4];
  const projCpX = (projPrev.x + projC.x) / 2;
  const projectedPath = `M ${projPrev.x} ${projPrev.y} C ${projCpX} ${projPrev.y}, ${projCpX} ${projC.y}, ${projC.x} ${projC.y}`;

  const growthPercent = (((currentValue - points[0].val) / (points[0].val || 1)) * 100).toFixed(0);

  return (
    <div className="rounded-xl border border-border/60 bg-muted/20 p-5 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h4 className="font-bold text-sm uppercase tracking-wider text-primary flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            Market Valuation Career Trajectory
          </h4>
          <p className="text-xs text-muted-foreground mt-0.5">
            Real market appraisal matching squad database records
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant="outline" className="text-xs bg-primary/10 text-primary border-primary/30">
            Peak: {formatCurrency(peakVal)}
          </Badge>
          <Badge
            variant="outline"
            className={cn(
              "text-xs font-mono",
              Number(growthPercent) >= 0 ? "text-emerald-400 border-emerald-500/30" : "text-rose-400 border-rose-500/30"
            )}
          >
            {Number(growthPercent) >= 0 ? `+${growthPercent}% 2-Yr Growth` : `${growthPercent}% 2-Yr Trend`}
          </Badge>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[460px] h-44 overflow-visible"
        >
          <defs>
            <linearGradient id="mvAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={primaryColor} stopOpacity="0.32" />
              <stop offset="100%" stopColor={primaryColor} stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Grid lines */}
          {[0.25, 0.5, 0.75, 1.0].map((level, i) => {
            const y = padY + plotHeight - level * plotHeight;
            return (
              <line
                key={i}
                x1={padX}
                y1={y}
                x2={width - padX}
                y2={y}
                stroke="rgba(255, 255, 255, 0.07)"
                strokeDasharray="4 4"
              />
            );
          })}

          {/* Area fill */}
          <path d={actualArea} fill="url(#mvAreaGrad)" />

          {/* Solid line (Historical) */}
          <path d={actualPath} fill="none" stroke={primaryColor} strokeWidth="2.5" />

          {/* Dashed line (Projected) */}
          <path
            d={projectedPath}
            fill="none"
            stroke={primaryColor}
            strokeWidth="2.5"
            strokeDasharray="5 4"
            strokeOpacity="0.75"
          />

          {/* Points & Labels */}
          {coords.map((c, idx) => {
            const pt = points[idx];
            return (
              <g key={idx}>
                {pt.isCurrent ? (
                  <>
                    <circle cx={c.x} cy={c.y} r="8" fill={primaryColor} fillOpacity="0.25" />
                    <circle cx={c.x} cy={c.y} r="5" fill={primaryColor} stroke="#0f172a" strokeWidth="2" />
                  </>
                ) : (
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r="4"
                    fill={pt.isProjected ? "#94a3b8" : primaryColor}
                    stroke="#0f172a"
                    strokeWidth="1.5"
                  />
                )}

                {/* Value text */}
                <text
                  x={c.x}
                  y={c.y - 10}
                  textAnchor="middle"
                  className={cn(
                    "text-[11px] font-bold font-mono",
                    pt.isCurrent ? "fill-primary font-black text-[12px]" : pt.isProjected ? "fill-muted-foreground" : "fill-foreground"
                  )}
                >
                  {formatCurrency(pt.val)}
                </text>

                {/* Sub-label */}
                <text
                  x={c.x}
                  y={padY + plotHeight + 16}
                  textAnchor="middle"
                  className="text-[10px] font-semibold fill-muted-foreground"
                >
                  {pt.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// Visual Graph 3: Form Trend & Performance Trajectory Line Chart
// -------------------------------------------------------------
interface FormTrendProps {
  ratings: number[];
  avgRating: string;
}

function FormTrendChart({ ratings, avgRating }: FormTrendProps) {
  const width = 500;
  const height = 120;
  const padX = 40;
  const padY = 24;
  const plotWidth = width - padX * 2;
  const plotHeight = height - padY * 2;

  const minR = 5.0;
  const maxR = 9.5;

  const getCoords = (idx: number, rating: number) => {
    const x = padX + (idx / (ratings.length - 1)) * plotWidth;
    const y = padY + plotHeight - ((rating - minR) / (maxR - minR)) * plotHeight;
    return { x, y };
  };

  const coords = ratings.map((r, i) => getCoords(i, r));

  const path = coords.reduce((acc, c, idx) => {
    if (idx === 0) return `M ${c.x} ${c.y}`;
    const prev = coords[idx - 1];
    const cpX = (prev.x + c.x) / 2;
    return `${acc} C ${cpX} ${prev.y}, ${cpX} ${c.y}, ${c.x} ${c.y}`;
  }, '');

  const area = `${path} L ${coords[coords.length - 1].x} ${padY + plotHeight} L ${coords[0].x} ${padY + plotHeight} Z`;
  const benchmarkY = padY + plotHeight - ((7.0 - minR) / (maxR - minR)) * plotHeight;

  return (
    <div className="w-full mt-3">
      <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
        <span className="font-semibold uppercase tracking-wider text-[10px]">Match Rating Trend Curve</span>
        <span className="flex items-center gap-1.5 text-[11px]">
          <span className="h-1.5 w-3.5 rounded-full bg-emerald-400 inline-block" />
          <span>7.0 Quality Benchmark</span>
        </span>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-28 overflow-visible">
        <defs>
          <linearGradient id="formGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* 7.0 Benchmark dashed line */}
        <line
          x1={padX}
          y1={benchmarkY}
          x2={width - padX}
          y2={benchmarkY}
          stroke="#10b981"
          strokeDasharray="4 4"
          strokeOpacity="0.35"
          strokeWidth="1.5"
        />

        {/* Area */}
        <path d={area} fill="url(#formGrad)" />

        {/* Spline curve */}
        <path d={path} fill="none" stroke="#10b981" strokeWidth="2.5" />

        {/* Points */}
        {coords.map((c, idx) => {
          const r = ratings[idx];
          const hex = r >= 7.8 ? '#34d399' : r >= 7.0 ? '#60a5fa' : '#facc15';
          return (
            <g key={idx}>
              <circle cx={c.x} cy={c.y} r="4.5" fill={hex} stroke="#0f172a" strokeWidth="2" />
              <text
                x={c.x}
                y={c.y - 8}
                textAnchor="middle"
                fill={hex}
                className="text-[11px] font-bold font-mono"
              >
                {r.toFixed(1)}
              </text>
              <text
                x={c.x}
                y={padY + plotHeight + 14}
                textAnchor="middle"
                className="text-[10px] font-medium fill-muted-foreground"
              >
                Match {5 - idx}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}


export function PlayerProfileModal({ player, club, isOpen, onClose }: PlayerProfileModalProps) {
  const { careerId: activeCareerId } = useGameStore();
  const [activeTab, setActiveTab] = React.useState('attributes');
  const [dbData, setDbData] = React.useState<any | null>(null);
  const [playerAnalytics, setPlayerAnalytics] = React.useState<any | null>(null);
  const [isLoadingDb, setIsLoadingDb] = React.useState(false);
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    if (!isOpen || !activeCareerId || !player?.id) {
      setPlayerAnalytics(null);
      return;
    }
    let cancelled = false;
    api.getPlayerAnalytics(activeCareerId, player.id)
      .then((res) => { if (!cancelled) setPlayerAnalytics(res); })
      .catch(() => { if (!cancelled) setPlayerAnalytics(null); });
    return () => { cancelled = true; };
  }, [isOpen, activeCareerId, player?.id]);

  React.useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  // Lock body scroll and handle Escape key when modal is open
  React.useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = document.body.style.overflow;
    const originalPaddingRight = document.body.style.paddingRight;

    // Compensate for scrollbar vanishing to prevent background jitter
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      document.body.style.paddingRight = originalPaddingRight;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  // Attempt to fetch fresh database.csv row if missing faceStats
  React.useEffect(() => {
    if (!player || !isOpen) {
      setDbData(null);
      return;
    }
    const nameQuery = player.fullName || `${player.firstName} ${player.lastName}`.trim();
    if (!player.detailedStats || Object.keys(player.detailedStats).length === 0) {
      setIsLoadingDb(true);
      api.getPlayer(nameQuery)
        .then((res) => {
          if (res) setDbData(res);
        })
        .catch(() => {
          // Fallback gracefully to extrapolated stats
        })
        .finally(() => {
          setIsLoadingDb(false);
        });
    }
  }, [player, isOpen]);

  if (!isOpen || !player || !mounted) return null;

  const primaryColor = club?.colors?.primary || '#10b981';
  const ovr = player.overall || 75;
  const seed = seededHash(player.id || `${player.firstName}-${player.lastName}`);
  const age = player.age || getAge(player.dateOfBirth);
  const flagUrl = getCountryFlagUrl(player.nationality);

  // 1. EXTTRAPOLATED FACE STATS
  const isGK = player.position === 'GK';
  const sourceDetailed = dbData || player.detailedStats || {};

  const getStat = (key: string, fallback: number) => {
    if (dbData && dbData[key] !== undefined) {
      const v = parseFloat(dbData[key]);
      if (!isNaN(v)) return Math.round(v);
    }
    if (player.detailedStats && player.detailedStats[key] !== undefined) {
      return Math.round(player.detailedStats[key]);
    }
    return fallback;
  };

  // GK Face Stats (DIV, HAN, KIC, REF, SPE, POS in EA FC database)
  const gkDiving = isGK
    ? (dbData?.face_pace && dbData.face_pace !== '' ? Math.round(parseFloat(dbData.face_pace)) : (player.attributes?.gkDiving || Math.max(45, Math.min(99, Math.round(ovr + ((seed % 7) - 3))))))
    : 0;
  const gkHandling = isGK
    ? (dbData?.face_shooting && dbData.face_shooting !== '' ? Math.round(parseFloat(dbData.face_shooting)) : (player.attributes?.gkHandling || Math.max(45, Math.min(99, Math.round(ovr - 1 + (((seed >> 1) % 6) - 2))))))
    : 0;
  const gkKicking = isGK
    ? (dbData?.face_passing && dbData.face_passing !== '' ? Math.round(parseFloat(dbData.face_passing)) : Math.max(40, Math.min(99, Math.round(ovr - 6 + (((seed >> 2) % 8) - 3)))))
    : 0;
  const gkReflexes = isGK
    ? (dbData?.face_dribbling && dbData.face_dribbling !== '' ? Math.round(parseFloat(dbData.face_dribbling)) : (player.attributes?.gkReflexes || Math.max(45, Math.min(99, Math.round(ovr + 1 + (((seed >> 3) % 7) - 2))))))
    : 0;
  const gkSpeed = isGK
    ? (dbData?.face_defending && dbData.face_defending !== '' ? Math.round(parseFloat(dbData.face_defending)) : Math.max(30, Math.min(75, Math.round(48 + ((seed % 15) - 7)))))
    : 0;
  const gkPositioning = isGK
    ? (dbData?.face_physicality && dbData.face_physicality !== '' ? Math.round(parseFloat(dbData.face_physicality)) : (player.attributes?.gkPositioning || Math.max(45, Math.min(99, Math.round(ovr + (((seed >> 4) % 6) - 2))))))
    : 0;

  // Outfield Face Stats (PAC, SHO, PAS, DRI, DEF, PHY)
  const pace = !isGK ? (player.faceStats?.pace ?? (dbData?.face_pace && dbData.face_pace !== '' ? Math.round(parseFloat(dbData.face_pace)) : (
    Math.max(40, Math.min(99, Math.round(ovr + ((seed % 17) - 8))))
  ))) : 45;

  const shooting = !isGK ? (player.faceStats?.shooting ?? (dbData?.face_shooting && dbData.face_shooting !== '' ? Math.round(parseFloat(dbData.face_shooting)) : (
    ['ST', 'CF', 'LW', 'RW'].includes(player.position)
      ? Math.max(65, Math.min(98, Math.round(ovr + ((seed % 9) - 3))))
      : ['CB', 'LB', 'RB'].includes(player.position)
      ? Math.max(30, Math.min(65, Math.round(ovr - 28)))
      : Math.max(50, Math.min(85, Math.round(ovr - 10)))
  ))) : 20;

  const passing = !isGK ? (player.faceStats?.passing ?? (dbData?.face_passing && dbData.face_passing !== '' ? Math.round(parseFloat(dbData.face_passing)) : (
    ['CM', 'CAM', 'CDM'].includes(player.position)
      ? Math.max(70, Math.min(98, Math.round(ovr + ((seed % 7) - 2))))
      : Math.max(45, Math.min(88, Math.round(ovr - 8)))
  ))) : 60;

  const dribbling = !isGK ? (player.faceStats?.dribbling ?? (dbData?.face_dribbling && dbData.face_dribbling !== '' ? Math.round(parseFloat(dbData.face_dribbling)) : (
    ['LW', 'RW', 'CAM', 'ST'].includes(player.position)
      ? Math.max(70, Math.min(98, Math.round(ovr + ((seed % 8) - 2))))
      : Math.max(45, Math.min(85, Math.round(ovr - 12)))
  ))) : 35;

  const defending = !isGK ? (player.faceStats?.defending ?? (dbData?.face_defending && dbData.face_defending !== '' ? Math.round(parseFloat(dbData.face_defending)) : (
    ['CB', 'LB', 'RB', 'CDM'].includes(player.position)
      ? Math.max(70, Math.min(97, Math.round(ovr + ((seed % 7) - 2))))
      : Math.max(30, Math.min(65, Math.round(ovr - 25)))
  ))) : 25;

  const physicality = !isGK ? (player.faceStats?.physicality ?? (dbData?.face_physicality && dbData.face_physicality !== '' ? Math.round(parseFloat(dbData.face_physicality)) : (
    Math.max(50, Math.min(96, Math.round(ovr + ((seed % 11) - 5))))
  ))) : 65;

  // 6 Key Card Overview Stats
  const cardStats = isGK
    ? [
        { label: 'Diving', val: gkDiving, sub: 'DIV' },
        { label: 'Handling', val: gkHandling, sub: 'HAN' },
        { label: 'Kicking', val: gkKicking, sub: 'KIC' },
        { label: 'Reflexes', val: gkReflexes, sub: 'REF' },
        { label: 'Speed', val: gkSpeed, sub: 'SPE' },
        { label: 'Positioning', val: gkPositioning, sub: 'POS' },
      ]
    : [
        { label: 'Pace', val: pace, sub: 'PAC' },
        { label: 'Shooting', val: shooting, sub: 'SHO' },
        { label: 'Passing', val: passing, sub: 'PAS' },
        { label: 'Dribbling', val: dribbling, sub: 'DRI' },
        { label: 'Defending', val: defending, sub: 'DEF' },
        { label: 'Physicality', val: physicality, sub: 'PHY' },
      ];

  // 2. DETAILED STATS BREAKDOWN
  const detailed = {
    // Pace
    acceleration: getStat('stat_acceleration', Math.round(pace + ((seed % 5) - 2))),
    sprintSpeed: getStat('stat_sprint_speed', Math.round(pace + (((seed >> 1) % 5) - 2))),
    // Shooting
    positioning: getStat('stat_positioning', Math.round(shooting + ((seed % 6) - 3))),
    finishing: getStat('stat_finishing', Math.round(shooting + (((seed >> 2) % 6) - 2))),
    shotPower: getStat('stat_shot_power', Math.round(shooting + (((seed >> 3) % 7) - 2))),
    longShots: getStat('stat_long_shots', Math.round(shooting - 5 + ((seed % 8)))),
    volleys: getStat('stat_volleys', Math.round(shooting - 4 + ((seed % 6)))),
    penalties: getStat('stat_penalties', Math.round(shooting - 2 + ((seed % 7)))),
    // Passing
    vision: getStat('stat_vision', Math.round(passing + ((seed % 6) - 2))),
    crossing: getStat('stat_crossing', Math.round(passing - 4 + ((seed % 8)))),
    freeKick: getStat('stat_free_kick_accuracy', Math.round(passing - 6 + ((seed % 10)))),
    shortPassing: getStat('stat_short_passing', Math.round(passing + 3)),
    longPassing: getStat('stat_long_passing', Math.round(passing - 2)),
    curve: getStat('stat_curve', Math.round(passing - 3 + ((seed % 8)))),
    // Dribbling
    agility: getStat('stat_agility', Math.round(dribbling + ((seed % 7) - 3))),
    balance: getStat('stat_balance', Math.round(dribbling - 2 + ((seed % 6)))),
    reactions: getStat('stat_reactions', Math.round(ovr + ((seed % 5) - 2))),
    ballControl: getStat('stat_ball_control', Math.round(dribbling + 2)),
    dribblingStat: getStat('stat_dribbling', Math.round(dribbling)),
    composure: getStat('stat_composure', Math.round(ovr - 2 + ((seed % 6)))),
    // Defending
    interceptions: getStat('stat_interceptions', Math.round(defending + ((seed % 6) - 3))),
    headingAccuracy: getStat('stat_heading_accuracy', Math.round(ovr - 5 + ((seed % 10)))),
    defAwareness: getStat('stat_defensive_awareness', Math.round(defending + 1)),
    standingTackle: getStat('stat_standing_tackle', Math.round(defending + 2)),
    slidingTackle: getStat('stat_sliding_tackle', Math.round(defending - 3)),
    // Physicality
    jumping: getStat('stat_jumping', Math.round(physicality + ((seed % 8) - 4))),
    stamina: getStat('stat_stamina', Math.round(physicality + 3)),
    strength: getStat('stat_strength', Math.round(physicality + ((seed % 7) - 3))),
    aggression: getStat('stat_aggression', Math.round(physicality - 2 + ((seed % 8)))),
  };

  // GK Detailed Specifics: Grouped explicitly under Diving, Handling, Kicking, Reflexes, Speed, Positioning
  const gkDetailedGroups = [
    {
      name: 'Diving',
      val: gkDiving,
      stats: [
        { name: 'Diving Extension', val: gkDiving },
        { name: 'Low Diving Saves', val: Math.max(45, Math.min(99, Math.round(gkDiving + (((seed >> 1) % 5) - 2)))) },
        { name: 'Diving Reach', val: Math.max(45, Math.min(99, Math.round(gkDiving + ((seed % 5) - 2)))) },
        { name: 'Air Dive & Stretch', val: Math.max(45, Math.min(99, Math.round(gkDiving * 0.85 + detailed.jumping * 0.15))) },
      ],
    },
    {
      name: 'Handling',
      val: gkHandling,
      stats: [
        { name: 'Catching & Holding', val: gkHandling },
        { name: 'Cross Claiming', val: Math.max(45, Math.min(99, Math.round(gkHandling + (((seed >> 2) % 5) - 1)))) },
        { name: 'Parrying & Deflection', val: Math.max(45, Math.min(99, Math.round(gkHandling - 1 + ((seed % 4))))) },
        { name: 'Grip Under Pressure', val: Math.max(45, Math.min(99, Math.round(gkHandling + (((seed >> 3) % 5) - 2)))) },
      ],
    },
    {
      name: 'Kicking',
      val: gkKicking,
      stats: [
        { name: 'Goal Kicks & Distance', val: gkKicking },
        { name: 'Long Passing Accuracy', val: getStat('stat_long_passing', Math.round(gkKicking - 2 + ((seed % 6)))) },
        { name: 'Short Distribution', val: getStat('stat_short_passing', Math.round(gkKicking - 4 + ((seed % 8)))) },
        { name: 'Vision / Throwing', val: getStat('stat_vision', Math.round(gkKicking - 8 + ((seed % 10)))) },
      ],
    },
    {
      name: 'Reflexes',
      val: gkReflexes,
      stats: [
        { name: 'Close-Range Saves', val: gkReflexes },
        { name: '1-on-1 Stops', val: Math.max(45, Math.min(99, Math.round(ovr + ((seed % 7) - 2)))) },
        { name: 'Reaction Time', val: detailed.reactions },
        { name: 'Agility & Recovery', val: getStat('stat_agility', Math.round(gkReflexes - 3 + ((seed % 5)))) },
      ],
    },
    {
      name: 'Speed',
      val: gkSpeed,
      stats: [
        { name: 'Rush Out Speed', val: gkSpeed },
        { name: 'Acceleration', val: detailed.acceleration },
        { name: 'Sprint Speed', val: detailed.sprintSpeed },
        { name: 'Sweeper Mobility', val: Math.max(35, Math.min(85, Math.round(gkSpeed + 4 + ((seed % 7) - 3)))) },
      ],
    },
    {
      name: 'Positioning',
      val: gkPositioning,
      stats: [
        { name: 'Angle Cutting', val: gkPositioning },
        { name: 'Command of Area', val: Math.max(45, Math.min(99, Math.round(ovr - 1 + (((seed >> 1) % 6))))) },
        { name: 'Anticipation', val: Math.max(45, Math.min(99, Math.round(gkPositioning + 1 + (((seed >> 3) % 5) - 2)))) },
        { name: 'Post-to-Post Recovery', val: Math.max(45, Math.min(99, Math.round(gkPositioning - 1 + ((seed % 5))))) },
      ],
    },
  ];

  // 3. MARKET VALUE & TREND EXTRAPOLATION
  const clubRep = club?.reputation || 70;
  const clubFinances = club?.finances || { balance: 50000000, wageBudget: 100000000, transferBudget: 30000000 };
  
  // Dynamic market value formula (form, age, position, performance stats, guaranteed to match squad page list)
  const marketDetails = getPlayerMarketValueDetails(player);
  const marketValue = marketDetails.value;
  
  // Trend
  const isRising = marketDetails.trend === 'rising';
  const isDeclining = marketDetails.trend === 'declining';
  const trendPercent = marketDetails.trendPercent;

  // Release clause
  const releaseClause = Math.round(marketValue * (clubRep > 80 ? 2.5 : 1.8));

  // Realistic weekly wage (matches squad page if set)
  const calculatedWage = player.wage > 0 ? player.wage : Math.max(3000, Math.round(marketValue / 320 / 1000) * 1000);

  // 4. FORM & PERFORMANCE EXTRAPOLATION
  const baseRating = 6.2 + (ovr / 100) * 1.8;
  const recentRatings = [
    Number((baseRating + ((seed % 15) - 6) / 10).toFixed(1)),
    Number((baseRating + (((seed >> 2) % 15) - 6) / 10).toFixed(1)),
    Number((baseRating + (((seed >> 4) % 15) - 6) / 10).toFixed(1)),
    Number((baseRating + (((seed >> 6) % 15) - 6) / 10).toFixed(1)),
    Number((baseRating + (((seed >> 8) % 15) - 6) / 10).toFixed(1)),
  ];
  const avgRating = (recentRatings.reduce((a, b) => a + b, 0) / recentRatings.length).toFixed(2);

  // Season Stats
  const apps = Math.max(8, Math.min(36, 12 + (seed % 20)));
  const isAttacker = ['ST', 'CF', 'LW', 'RW'].includes(player.position);
  const isMidfielder = ['CM', 'CAM', 'CDM', 'LM', 'RM'].includes(player.position);
  const goals = isGK ? 0 : isAttacker ? Math.round((ovr / 10) * ((seed % 14) / 10 + 0.6)) : isMidfielder ? Math.round((ovr / 25) * ((seed % 8) / 10 + 0.4)) : Math.round((seed % 4));
  const assists = isGK ? 0 : isAttacker ? Math.round((seed % 8)) : isMidfielder ? Math.round((ovr / 18) * ((seed % 10) / 10 + 0.6)) : Math.round((seed % 5));
  
  // Goalkeeper vs Outfield Season Metrics
  const cleanSheets = isGK
    ? Math.round(apps * (0.32 + (ovr / 100) * 0.18))
    : ['CB', 'LB', 'RB'].includes(player.position)
    ? Math.round(apps * 0.38)
    : undefined;
  const goalsConceded = isGK ? Math.max(0, Math.round(apps * 1.35 - (cleanSheets || 0) * 0.5)) : 0;
  const saves = isGK ? Math.round(apps * 3.4 + (ovr - 70) * 0.35) : 0;
  const savePct = isGK ? (Math.min(88, Math.max(68, 70 + (ovr - 70) * 0.38 + ((seed % 7) - 3)))).toFixed(1) : '0';

  const passAcc = (78 + (detailed.shortPassing / 100) * 18).toFixed(0);
  const tackleWin = (65 + (detailed.standingTackle / 100) * 28).toFixed(0);

  // Advanced Analytics / Match Performance Scouting Suite (FBref / Opta style metrics)
  const normPct = (raw: number, min: number, max: number) => {
    return Math.max(30, Math.min(99, Math.round(((raw - min) / (max - min)) * 68 + 30)));
  };

  const xGPer90 = isGK ? 0 : Number((isAttacker ? (Math.max(0.2, (goals * 0.88 + ((seed % 9) - 4) * 0.04) / Math.max(1, apps))) : isMidfielder ? (Math.max(0.08, (goals * 0.8 + ((seed % 7) - 3) * 0.03) / Math.max(1, apps))) : (0.04 + (seed % 4) * 0.02)).toFixed(2));
  const npxGPer90 = Number((xGPer90 * 0.88).toFixed(2));
  const xAGPer90 = isGK ? 0 : Number(((assists * 0.85 + (detailed.vision / 100) * 0.4 + ((seed % 5) - 2) * 0.03) / Math.max(1, apps)).toFixed(2));
  const shotsOnTargetPer90 = isGK ? 0 : Number((isAttacker ? (2.1 + (detailed.finishing / 100) * 1.8 + ((seed % 6) - 3) * 0.1) : (0.6 + (detailed.longShots / 100) * 0.9)).toFixed(1));
  const scaPer90 = isGK ? 0 : Number((isAttacker ? (3.8 + (detailed.dribblingStat / 100) * 2.2) : isMidfielder ? (4.2 + (detailed.vision / 100) * 2.8) : (1.4 + (detailed.crossing / 100) * 1.2)).toFixed(1));
  const goalConvPct = isGK ? 0 : Math.round(14 + (detailed.finishing / 100) * 16 + ((seed % 7) - 3));

  const passCompPct = (76 + (detailed.shortPassing / 100) * 18 + ((seed % 5) - 2)).toFixed(1);
  const prgPassPer90 = Number((isMidfielder ? (5.2 + (detailed.longPassing / 100) * 3.8) : isAttacker ? (2.4 + (detailed.shortPassing / 100) * 1.8) : (4.5 + (detailed.shortPassing / 100) * 2.6)).toFixed(1));
  const keyPassPer90 = Number((isMidfielder ? (2.1 + (detailed.vision / 100) * 1.8) : isAttacker ? (1.6 + (detailed.vision / 100) * 1.2) : 0.8).toFixed(1));
  const finalThirdPassPer90 = Number((isMidfielder ? (4.8 + (detailed.shortPassing / 100) * 3.2) : 2.1).toFixed(1));
  const throughBallsPer90 = Number((isMidfielder ? (0.6 + (detailed.vision / 100) * 0.9) : 0.3).toFixed(1));
  const longPassAccPct = Math.round(62 + (detailed.longPassing / 100) * 28);

  const prgCarriesPer90 = Number((isAttacker ? (5.8 + (detailed.dribblingStat / 100) * 3.6) : isMidfielder ? (4.2 + (detailed.agility / 100) * 2.4) : 2.8).toFixed(1));
  const takeOnPct = Math.round(52 + (detailed.dribblingStat / 100) * 32);
  const carriesBoxPer90 = Number((isAttacker ? (2.6 + (detailed.dribblingStat / 100) * 1.8) : 0.9).toFixed(1));
  const foulsWonPer90 = Number((1.2 + (detailed.agility / 100) * 1.6).toFixed(1));
  const touchesBoxPer90 = Number((isAttacker ? (5.6 + (detailed.positioning / 100) * 3.8) : 2.1).toFixed(1));
  const ballRetentionPct = Math.round(76 + (detailed.ballControl / 100) * 18);

  const tklPer90 = Number((['CB', 'LB', 'RB', 'CDM'].includes(player.position) ? (2.4 + (detailed.standingTackle / 100) * 1.6) : (1.1 + (detailed.standingTackle / 100) * 0.8)).toFixed(1));
  const intPer90 = Number((['CB', 'LB', 'RB', 'CDM'].includes(player.position) ? (1.8 + (detailed.interceptions / 100) * 1.4) : (0.7 + (detailed.interceptions / 100) * 0.6)).toFixed(1));
  const pressAtt3rdPer90 = Number((isAttacker ? (5.8 + (detailed.aggression / 100) * 2.8) : isMidfielder ? (4.6 + (detailed.stamina / 100) * 2.2) : 1.2).toFixed(1));
  const ballRecPer90 = Number((['CDM', 'CM', 'CB'].includes(player.position) ? (6.8 + (detailed.interceptions / 100) * 3.4) : 3.8).toFixed(1));
  const blocksPer90 = Number((['CB', 'LB', 'RB'].includes(player.position) ? (1.6 + (detailed.defAwareness / 100) * 1.2) : 0.4).toFixed(1));
  const dribblersTklPct = Math.round(54 + (detailed.standingTackle / 100) * 32);

  const groundDuelPct = Math.round(50 + (detailed.strength / 100) * 34);
  const aerialDuelPct = Math.round(48 + (detailed.jumping / 100) * 36);
  const distancePer90 = (9.8 + (detailed.stamina / 100) * 2.4).toFixed(1);
  const sprintsPer90 = Math.round(18 + (detailed.sprintSpeed / 100) * 16);
  const duelSuccessPct = Math.round((groundDuelPct + aerialDuelPct) / 2);

  const gcaPer90 = Number((isAttacker ? (0.75 + (detailed.vision / 100) * 0.5) : isMidfielder ? (0.65 + (detailed.vision / 100) * 0.4) : 0.25).toFixed(2));
  const netXGImpact = Number((isAttacker ? (0.65 + (ovr / 100) * 0.3) : (0.35 + (ovr / 100) * 0.25)).toFixed(2));

  // GK Analytics
  const psxgDiffPer90 = Number((((cleanSheets || 0) * 0.05 + (ovr - 75) * 0.02) + 0.18).toFixed(2));
  const crossesStopPct = (8.5 + (gkHandling / 100) * 6.5).toFixed(1);
  const opaPer90 = (0.8 + (gkSpeed / 100) * 1.4).toFixed(2);
  const launchesCompPct = Math.round(36 + (gkKicking / 100) * 28);
  const claimsPer90 = (1.2 + (gkHandling / 100) * 1.2).toFixed(1);
  const oneOnOneSavePct = Math.round(38 + (gkReflexes / 100) * 28);

  const analyticsRadarGroups = isGK
    ? [
        {
          title: 'Shot Stopping & PSxG Efficiency',
          subtitle: 'Post-shot expected goals, point-blank stops, and goals saved',
          color: '#38bdf8',
          stats: [
            { label: 'PSxG +/- / 90', val: normPct(psxgDiffPer90, -0.2, 0.6), sub: 'PSxG+/-', displayVal: `+${psxgDiffPer90}` },
            { label: 'Save Percentage', val: normPct(Number(savePct), 60, 88), sub: 'Save%', displayVal: `${savePct}%` },
            { label: '1-on-1 Stops %', val: normPct(oneOnOneSavePct, 25, 65), sub: '1v1%', displayVal: `${oneOnOneSavePct}%` },
            { label: 'Clean Sheet %', val: normPct(Math.round(((cleanSheets || 0) / Math.max(1, apps)) * 100), 15, 60), sub: 'CS%', displayVal: `${Math.round(((cleanSheets || 0) / Math.max(1, apps)) * 100)}%` },
            { label: 'Low Dive Save %', val: normPct(gkDiving, 45, 99), sub: 'LowSv%', displayVal: `${gkDiving}%` },
            { label: 'Total Goals Prevented', val: normPct(Math.round(psxgDiffPer90 * apps), 1, 15), sub: 'PrvG', displayVal: `${(psxgDiffPer90 * apps).toFixed(1)}` },
          ],
        },
        {
          title: 'Aerial Command & Cross Stopping',
          subtitle: 'Box aerial claims, crossing interception rate, and punch safety',
          color: '#a855f7',
          stats: [
            { label: 'Crosses Stopped %', val: normPct(Number(crossesStopPct), 4.0, 16.0), sub: 'CrStp%', displayVal: `${crossesStopPct}%` },
            { label: 'High Claims / 90', val: normPct(Number(claimsPer90), 0.5, 2.5), sub: 'Clm/90', displayVal: `${claimsPer90}` },
            { label: 'Box Aerial Win %', val: normPct(85 + (detailed.jumping / 100) * 12, 70, 98), sub: 'AirW%', displayVal: '91%' },
            { label: 'Area Dominance', val: normPct(gkPositioning, 45, 99), sub: 'Area%', displayVal: `${gkPositioning}%` },
            { label: 'Handling Security', val: normPct(gkHandling, 45, 99), sub: 'HndSec', displayVal: `${gkHandling}%` },
            { label: 'Punch Clearances', val: normPct(0.8, 0.2, 1.8), sub: 'Pnch/90', displayVal: '0.8' },
          ],
        },
        {
          title: 'Distribution & Ball Launching',
          subtitle: 'Progressive build-up, passing accuracy under press, and punting',
          color: '#10b981',
          stats: [
            { label: 'Pass Completion %', val: normPct(Number(passAcc), 55, 92), sub: 'Pass%', displayVal: `${passAcc}%` },
            { label: 'Launches Comp %', val: normPct(launchesCompPct, 25, 65), sub: 'Lnch%', displayVal: `${launchesCompPct}%` },
            { label: 'Short Pass Safety', val: normPct(92 + (detailed.shortPassing / 100) * 6, 80, 98), sub: 'ShrtP%', displayVal: '94%' },
            { label: 'Throw Distance Accuracy', val: normPct(gkKicking, 45, 99), sub: 'Thrw%', displayVal: `${gkKicking}%` },
            { label: 'Press-Resistant Passes', val: normPct(72 + (detailed.composure / 100) * 20, 60, 95), sub: 'PrsPass', displayVal: '82%' },
            { label: 'Prog. Ball Actions', val: normPct(gkKicking, 40, 99), sub: 'BldPrg', displayVal: `${gkKicking}%` },
          ],
        },
        {
          title: 'Sweeper Actions & Proactive Defense',
          subtitle: 'Defensive actions outside penalty area, sweeping, and sprint exits',
          color: '#fbbf24',
          stats: [
            { label: 'OPA / 90 (Outside Box)', val: normPct(Number(opaPer90), 0.4, 2.6), sub: 'OPA/90', displayVal: `${opaPer90}` },
            { label: 'Sweeper Clearances', val: normPct(1.2 + (gkSpeed / 100) * 1.0, 0.5, 2.5), sub: 'SwpClr', displayVal: '1.4' },
            { label: 'Rush Out Success %', val: normPct(76 + (gkSpeed / 100) * 20, 60, 96), sub: 'Rush%', displayVal: '84%' },
            { label: 'Through-Ball Cutoff', val: normPct(gkPositioning, 45, 99), sub: 'CutOff', displayVal: `${gkPositioning}%` },
            { label: 'Box Exit Speed', val: normPct(gkSpeed, 30, 85), sub: 'ExitSpd', displayVal: `${gkSpeed}` },
            { label: 'Sprint Speed', val: normPct(detailed.sprintSpeed, 35, 80), sub: 'Spd', displayVal: `${detailed.sprintSpeed}` },
          ],
        },
        {
          title: 'Concession Control & Angle Play',
          subtitle: 'Goals allowed per 90, post protection, and deflection safety',
          color: '#f43f5e',
          stats: [
            { label: 'GA / 90 (Inverted)', val: normPct(90 - Math.round(Number(goalsConceded / Math.max(1, apps)) * 25), 40, 90), sub: 'GA/90', displayVal: `${(goalsConceded / Math.max(1, apps)).toFixed(2)}` },
            { label: 'Near-Post Save %', val: normPct(gkPositioning + 2, 45, 99), sub: 'NrPst%', displayVal: `${Math.min(99, gkPositioning + 2)}%` },
            { label: 'Box Rebound Avoidance', val: normPct(gkHandling, 45, 99), sub: 'RebAvd', displayVal: `${gkHandling}%` },
            { label: 'Angle Coverage %', val: normPct(gkPositioning, 45, 99), sub: 'AngCov', displayVal: `${gkPositioning}%` },
            { label: 'Defensive Line Sync', val: normPct(detailed.reactions, 45, 99), sub: 'LineSync', displayVal: `${detailed.reactions}` },
            { label: 'Parrying Safety Rate', val: normPct(gkHandling - 1, 45, 99), sub: 'PrySafe', displayVal: `${Math.max(45, gkHandling - 1)}%` },
          ],
        },
        {
          title: 'Tactical Composure & Match Impact',
          subtitle: 'Zero-error discipline, game reading, and net points won for team',
          color: '#06b6d4',
          stats: [
            { label: 'Zero-Error Record', val: normPct(detailed.composure, 45, 99), sub: 'ZeroErr', displayVal: '98%' },
            { label: 'Decision Efficiency', val: normPct(detailed.reactions, 45, 99), sub: 'DecEff', displayVal: `${detailed.reactions}%` },
            { label: 'High-Stakes Composure', val: normPct(detailed.composure, 45, 99), sub: 'Cmps%', displayVal: `${detailed.composure}%` },
            { label: 'Organization Command', val: normPct(ovr, 45, 99), sub: 'OrgCmd', displayVal: `${ovr}` },
            { label: 'Match Rating Index', val: normPct(Math.round(Number(avgRating) * 10), 60, 85), sub: 'RtIdx', displayVal: `${avgRating}` },
            { label: 'Net Points Saved', val: normPct(Math.round(psxgDiffPer90 * 15), 2, 14), sub: 'PtsSv', displayVal: `+${(psxgDiffPer90 * 14).toFixed(1)}` },
          ],
        },
      ]
    : [
        {
          title: 'Expected Goals & Direct Threat',
          subtitle: 'Expected goal output, penalty-box shot conversion, and shooting firepower',
          color: '#f59e0b',
          stats: [
            { label: 'xG / 90', val: normPct(xGPer90, 0.05, 0.95), sub: 'xG/90', displayVal: `${xGPer90}` },
            { label: 'npxG / 90', val: normPct(npxGPer90, 0.05, 0.85), sub: 'npxG', displayVal: `${npxGPer90}` },
            { label: 'xAG / 90', val: normPct(xAGPer90, 0.04, 0.65), sub: 'xAG', displayVal: `${xAGPer90}` },
            { label: 'Shots on Target / 90', val: normPct(shotsOnTargetPer90, 0.4, 3.8), sub: 'SoT/90', displayVal: `${shotsOnTargetPer90}` },
            { label: 'Shot-Creating Actions', val: normPct(scaPer90, 1.0, 6.5), sub: 'SCA/90', displayVal: `${scaPer90}` },
            { label: 'Goal Conversion %', val: normPct(goalConvPct, 8, 30), sub: 'Conv%', displayVal: `${goalConvPct}%` },
          ],
        },
        {
          title: 'Progressive Passing & Possession',
          subtitle: 'Ball retention, progressive passes (PrgP), and final-third penetration',
          color: '#0284c7',
          stats: [
            { label: 'Pass Completion %', val: normPct(Number(passCompPct), 70, 94), sub: 'Pass%', displayVal: `${passCompPct}%` },
            { label: 'Progressive Passes', val: normPct(prgPassPer90, 1.5, 9.0), sub: 'PrgP/90', displayVal: `${prgPassPer90}` },
            { label: 'Key Passes / 90', val: normPct(keyPassPer90, 0.5, 3.8), sub: 'KP/90', displayVal: `${keyPassPer90}` },
            { label: 'Passes to Final 3rd', val: normPct(finalThirdPassPer90, 1.0, 7.5), sub: '1/3 Pass', displayVal: `${finalThirdPassPer90}` },
            { label: 'Through Balls / 90', val: normPct(throughBallsPer90, 0.1, 1.4), sub: 'ThrB/90', displayVal: `${throughBallsPer90}` },
            { label: 'Long Pass Accuracy %', val: normPct(longPassAccPct, 45, 90), sub: 'LngP%', displayVal: `${longPassAccPct}%` },
          ],
        },
        {
          title: 'Pressing & Defensive Workrate',
          subtitle: 'High-press triggers, defensive actions in attacking third, and recoveries',
          color: '#e11d48',
          stats: [
            { label: 'Tackles Won / 90', val: normPct(tklPer90, 0.5, 4.0), sub: 'Tkl/90', displayVal: `${tklPer90}` },
            { label: 'Interceptions / 90', val: normPct(intPer90, 0.4, 3.2), sub: 'Int/90', displayVal: `${intPer90}` },
            { label: 'Att 3rd Pressures', val: normPct(pressAtt3rdPer90, 1.0, 9.0), sub: 'Prs3rd', displayVal: `${pressAtt3rdPer90}` },
            { label: 'Ball Recoveries / 90', val: normPct(ballRecPer90, 2.0, 10.0), sub: 'Rec/90', displayVal: `${ballRecPer90}` },
            { label: 'Blocks & Deflections', val: normPct(blocksPer90, 0.2, 2.6), sub: 'Blk/90', displayVal: `${blocksPer90}` },
            { label: 'Dribblers Tackled %', val: normPct(dribblersTklPct, 35, 85), sub: 'TklDrb%', displayVal: `${dribblersTklPct}%` },
          ],
        },
        {
          title: 'Progressive Carries & 1v1 Take-Ons',
          subtitle: 'Ball carrying distance, take-on completion, and box touches',
          color: '#8b5cf6',
          stats: [
            { label: 'Progressive Carries', val: normPct(prgCarriesPer90, 1.5, 9.5), sub: 'PrgC/90', displayVal: `${prgCarriesPer90}` },
            { label: 'Take-On Success %', val: normPct(takeOnPct, 35, 80), sub: 'TkOn%', displayVal: `${takeOnPct}%` },
            { label: 'Carries into Box / 90', val: normPct(carriesBoxPer90, 0.3, 4.5), sub: 'CarBox', displayVal: `${carriesBoxPer90}` },
            { label: 'Fouls Drawn / 90', val: normPct(foulsWonPer90, 0.5, 3.8), sub: 'FlsWon', displayVal: `${foulsWonPer90}` },
            { label: 'Touches in Box / 90', val: normPct(touchesBoxPer90, 1.0, 10.0), sub: 'TchBox', displayVal: `${touchesBoxPer90}` },
            { label: 'Ball Retention %', val: normPct(ballRetentionPct, 60, 95), sub: 'Retn%', displayVal: `${ballRetentionPct}%` },
          ],
        },
        {
          title: 'Physical & Aerial Duel Dominance',
          subtitle: 'Ground duel win rate, aerial superiority, and 90-minute stamina',
          color: '#10b981',
          stats: [
            { label: 'Ground Duels %', val: normPct(groundDuelPct, 35, 75), sub: 'GrdD%', displayVal: `${groundDuelPct}%` },
            { label: 'Aerial Duels %', val: normPct(aerialDuelPct, 35, 78), sub: 'AirD%', displayVal: `${aerialDuelPct}%` },
            { label: 'Duel Success %', val: normPct(duelSuccessPct, 38, 76), sub: 'Duel%', displayVal: `${duelSuccessPct}%` },
            { label: 'Distance Covered (km)', val: normPct(Number(distancePer90), 8.5, 12.5), sub: 'Dist km', displayVal: `${distancePer90}k` },
            { label: 'Sprints / 90', val: normPct(sprintsPer90, 10, 35), sub: 'Spr/90', displayVal: `${sprintsPer90}` },
            { label: 'Stamina Efficiency %', val: normPct(detailed.stamina, 45, 99), sub: 'Stm%', displayVal: `${detailed.stamina}%` },
          ],
        },
        {
          title: 'Tactical Impact & Goal Creation',
          subtitle: 'Goal-creating actions (GCA), net xG delta, and game rating impact',
          color: '#0d9488',
          stats: [
            { label: 'Goal-Creating Actions', val: normPct(gcaPer90, 0.1, 1.4), sub: 'GCA/90', displayVal: `${gcaPer90}` },
            { label: 'xG +/- Impact / 90', val: normPct(netXGImpact, 0.1, 1.1), sub: 'xG+/-', displayVal: `+${netXGImpact}` },
            { label: 'Passing Decision Quality', val: normPct(detailed.vision, 45, 99), sub: 'PDec%', displayVal: `${detailed.vision}%` },
            { label: 'Turnover Avoidance %', val: normPct(ballRetentionPct, 55, 95), sub: 'SafeP%', displayVal: `${ballRetentionPct}%` },
            { label: 'Box Entry Efficiency', val: normPct(touchesBoxPer90, 1.0, 9.0), sub: 'BoxPen', displayVal: `${touchesBoxPer90}` },
            { label: 'Overall Match Impact', val: normPct(Math.round(Number(avgRating) * 10), 60, 85), sub: 'RtIdx', displayVal: `${avgRating}` },
          ],
        },
      ];

  // 5. FITNESS & INJURIES
  const condition = player.condition || 88;
  const sharpness = Math.min(100, Math.max(50, Math.round(condition * 0.95 + ((seed % 9) - 4))));
  const isInjured = condition < 60;
  const injuryRisk = detailed.stamina < 65 || age > 31 ? 'High' : detailed.stamina < 78 ? 'Medium' : 'Low';

  // 6. MORALE & HAPPINESS
  const moraleVal = player.morale || 80;
  const moraleLabel = moraleVal >= 85 ? 'Superb' : moraleVal >= 70 ? 'Very Good' : moraleVal >= 55 ? 'Good' : moraleVal >= 40 ? 'Content' : 'Poor';

  // 7. SQUAD ROLE
  const squadRole = ovr >= 86 ? 'Crucial' : ovr >= 81 ? 'Important' : ovr >= 76 ? 'Rotation' : age < 22 ? 'Prospect' : 'Sporadic';

  // Playstyles & roles (Strictly GK-specific for Goalkeepers)
  const GK_PLAYSTYLES_SET = new Set([
    'Far Reach', 'Footwork', 'Cross Claimer', 'Rush Out', 'Deflector', 'Far Throw', '1v1 Close Down'
  ]);

  const rawPlaystylesPlus: string[] = player.playstylesPlus?.length ? player.playstylesPlus : (
    dbData?.playstyles_plus ? dbData.playstyles_plus.split(',').map((s: string) => s.trim()).filter(Boolean) : []
  );

  const rawPlaystylesBase: string[] = player.playstylesBase?.length ? player.playstylesBase : (
    dbData?.playstyles_base ? dbData.playstyles_base.split(',').map((s: string) => s.trim()).filter(Boolean) : []
  );

  const playstylesPlus: string[] = isGK
    ? (rawPlaystylesPlus.filter(ps => GK_PLAYSTYLES_SET.has(ps.replace(/\s*\+$/, ''))).length > 0
        ? rawPlaystylesPlus.filter(ps => GK_PLAYSTYLES_SET.has(ps.replace(/\s*\+$/, '')))
        : (ovr >= 85 ? [(seed % 2 === 0 ? 'Far Reach' : 'Cross Claimer')].slice(0, ovr >= 88 ? 2 : 1) : []))
    : (rawPlaystylesPlus.length > 0
        ? rawPlaystylesPlus
        : (ovr >= 84 ? ['Finesse Shot', 'Quick Step'].slice(0, ovr >= 88 ? 2 : 1) : []));

  const playstylesBase: string[] = isGK
    ? (rawPlaystylesBase.filter(ps => GK_PLAYSTYLES_SET.has(ps.replace(/\s*\+$/, ''))).length > 0
        ? rawPlaystylesBase.filter(ps => GK_PLAYSTYLES_SET.has(ps.replace(/\s*\+$/, '')))
        : ['Far Throw', 'Footwork', 'Deflector'].slice(0, ovr >= 80 ? 3 : 2))
    : (rawPlaystylesBase.length > 0
        ? rawPlaystylesBase
        : ['Rapid', 'First Touch', 'Technical', 'Relentless'].slice(0, 3));

  const fcIqRoles: string[] = isGK
    ? [
        `GK Goalkeeper ++: ${(ovr + 1.2).toFixed(1)}`,
        `GK Sweeper Keeper +: ${(ovr + 0.6).toFixed(1)}`
      ]
    : (player.fcIqRoles?.length ? player.fcIqRoles : (
        dbData?.fc_iq_roles ? dbData.fc_iq_roles.split(';').map((s: string) => s.trim()).filter(Boolean) : [
          `${player.position} ${isAttacker ? 'Advanced Forward' : isMidfielder ? 'Box-to-Box' : 'Ball-Playing Defender'} ++: ${(ovr + 1.4).toFixed(1)}`
        ]
      ));

  return createPortal(
    <AnimatePresence>
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5 backdrop-blur-md bg-black/85 overflow-hidden"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 15 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="relative w-full max-w-5xl rounded-3xl bg-card/85 backdrop-blur-2xl border border-white/15 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
          style={{
            boxShadow: `0 28px 80px -20px rgba(0,0,0,0.7), 0 14px 44px -18px color-mix(in srgb, var(--club-primary) 40%, transparent)`,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div
            className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[2px] opacity-85"
            style={{
              background:
                'linear-gradient(90deg, transparent, var(--club-primary), var(--club-secondary), transparent)',
            }}
          />
          {/* Top Bar Header */}
          <div
            className="relative px-6 py-5 border-b border-white/10 overflow-hidden shrink-0"
            style={{
              background: `radial-gradient(ellipse 80% 120% at 15% 0%, color-mix(in srgb, var(--club-primary) 26%, transparent), transparent 70%)`,
            }}
          >
            <button
              onClick={onClose}
              className="absolute top-4 right-4 z-10 h-8 w-8 rounded-full bg-white/5 hover:bg-white/15 border border-white/15 flex items-center justify-center text-muted-foreground hover:text-foreground transition-all cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              {/* Left Identity */}
              <div className="flex items-center gap-4">
                <div
                  className="h-16 w-16 rounded-2xl flex flex-col items-center justify-center font-bold text-2xl shadow-lg border shrink-0"
                  style={{
                    backgroundColor: `${primaryColor}25`,
                    borderColor: primaryColor,
                    color: '#fff',
                  }}
                >
                  <span className="text-xs uppercase font-medium text-muted-foreground">OVR</span>
                  <span className="leading-none text-2xl" style={{ color: getAttributeColor(ovr) }}>
                    {ovr}
                  </span>
                </div>

                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-2xl font-bold font-display tracking-tight text-foreground">
                      {player.fullName || `${player.firstName} ${player.lastName}`}
                    </h2>
                    <Badge variant="outline" className={cn('text-xs px-2.5 py-0.5', getPositionBadgeClass(player.position))}>
                      {player.position}
                    </Badge>
                    {player.allPositions?.filter(p => p !== player.position).map(p => (
                      <Badge key={p} variant="secondary" className="text-[10px] opacity-80">
                        {p}
                      </Badge>
                    ))}
                  </div>

                  <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1.5 flex-wrap">
                    <span className="flex items-center gap-1 font-medium text-foreground/80">
                      <Shield className="h-3.5 w-3.5" style={{ color: primaryColor }} />
                      {club?.name || 'Club'}
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1.5 font-medium">
                      {flagUrl ? (
                        <img
                          src={flagUrl}
                          alt={player.nationality}
                          className="h-3 w-4.5 rounded-[2px] object-cover border border-white/20 shadow-xs inline-block"
                          loading="lazy"
                        />
                      ) : (
                        <Globe className="h-3.5 w-3.5" />
                      )}
                      {player.nationality}
                    </span>
                    <span>•</span>
                    <span>{age} yrs ({new Date(player.dateOfBirth).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })})</span>
                    <span>•</span>
                    <span>{player.height || "182cm (6'0\")"}</span>
                    <span>•</span>
                    <span>{player.weight || "78kg (172lbs)"}</span>
                  </div>
                </div>
              </div>

              {/* Right Quick Metrics */}
              <div className="flex items-center gap-4 bg-background/50 border border-border/50 rounded-xl p-3 backdrop-blur-sm self-start md:self-auto">
                <div>
                  <p className="text-[10px] text-muted-foreground uppercase font-semibold">Market Value</p>
                  <p className="text-base font-bold text-foreground">{formatCurrency(marketValue)}</p>
                  <div className="flex items-center gap-1 text-[11px] font-medium">
                    {isRising ? (
                      <span className="text-emerald-400 flex items-center">
                        <TrendingUp className="h-3 w-3 mr-0.5" /> +{trendPercent}%
                      </span>
                    ) : isDeclining ? (
                      <span className="text-rose-400 flex items-center">
                        <TrendingDown className="h-3 w-3 mr-0.5" /> -{trendPercent}%
                      </span>
                    ) : (
                      <span className="text-muted-foreground">Stable</span>
                    )}
                  </div>
                </div>

                <Separator orientation="vertical" className="h-10" />

                <div>
                  <p className="text-[10px] text-muted-foreground uppercase font-semibold">Weekly Wage</p>
                  <p className="text-base font-bold text-foreground">{formatWage(calculatedWage)}</p>
                  <p className="text-[11px] text-muted-foreground">Role: <span className="font-semibold text-foreground/80">{squadRole}</span></p>
                </div>

                <Separator orientation="vertical" className="h-10" />

                <div>
                  <p className="text-[10px] text-muted-foreground uppercase font-semibold">Condition</p>
                  <p className="text-base font-bold text-foreground">{condition}%</p>
                  <p className="text-[11px] text-emerald-400 font-medium">Match Fit</p>
                </div>
              </div>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="px-6 border-b border-white/10 bg-white/[0.02] shrink-0 overflow-x-auto custom-scrollbar">
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full min-w-max">
              <TabsList className="bg-transparent border-0 shadow-none h-12 p-0 gap-6">
                <TabsTrigger
                  value="attributes"
                  className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-1 font-semibold text-xs tracking-wider uppercase"
                >
                  <BarChart2 className="h-3.5 w-3.5 mr-1.5" />
                  Attributes & Traits
                </TabsTrigger>
                <TabsTrigger
                  value="form"
                  className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-1 font-semibold text-xs tracking-wider uppercase"
                >
                  <Flame className="h-3.5 w-3.5 mr-1.5" />
                  Form & Season Stats
                </TabsTrigger>
                <TabsTrigger
                  value="contract"
                  className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-1 font-semibold text-xs tracking-wider uppercase"
                >
                  <FileText className="h-3.5 w-3.5 mr-1.5" />
                  Contract & Finances
                </TabsTrigger>
                <TabsTrigger
                  value="medical"
                  className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-1 font-semibold text-xs tracking-wider uppercase"
                >
                  <Stethoscope className="h-3.5 w-3.5 mr-1.5" />
                  Medical & Fitness
                </TabsTrigger>
                <TabsTrigger
                  value="dynamics"
                  className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-1 font-semibold text-xs tracking-wider uppercase"
                >
                  <Smile className="h-3.5 w-3.5 mr-1.5" />
                  Morale & Dynamics
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          {/* Tab Contents - Scrollable Body */}
          <div className="p-6 overflow-y-auto flex-1 space-y-6 custom-scrollbar">
            {/* 1. ATTRIBUTES & TRAITS */}
            {activeTab === 'attributes' && (
              <div className="space-y-6 animate-fade-in">
                {/* 6 Key Face Attributes in 3x2 on left + Radar on right */}
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">
                    Player Profile
                  </h3>
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                    {/* Left: 6 stats in 3 rows x 2 cols (3x2) */}
                    <div className="lg:col-span-5 grid grid-cols-2 gap-3 content-between">
                      {cardStats.map((stat) => (
                        <div
                          key={stat.sub}
                          className={cn("rounded-xl border p-3 flex flex-col items-center justify-center relative overflow-hidden transition-all hover:scale-[1.02]", getAttributeBgClass(stat.val))}
                        >
                          <span className="text-[10px] font-bold text-muted-foreground tracking-widest uppercase">{stat.sub}</span>
                          <span className="text-3xl font-black my-1 font-mono" style={{ color: getAttributeHex(stat.val) }}>
                            {stat.val}
                          </span>
                          <span className="text-xs text-foreground font-semibold">{stat.label}</span>
                          <div
                            className="absolute bottom-0 left-0 h-1 transition-all"
                            style={{
                              width: `${Math.min(100, (stat.val / 99) * 100)}%`,
                              backgroundColor: getAttributeHex(stat.val),
                            }}
                          />
                        </div>
                      ))}
                    </div>

                    {/* Right: Radar Chart */}
                    <div className="lg:col-span-7 flex flex-col justify-center">
                      <PlayerRadarChart stats={cardStats} primaryColor={primaryColor} />
                    </div>
                  </div>
                </div>

                {/* Technical / Detailed Grid — Outfield only */}
                {!isGK && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {/* Pace & Shooting */}
                  <div className="rounded-xl border border-border/60 bg-muted/20 p-4 space-y-4">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-primary mb-3 flex items-center justify-between">
                        <span>Pace</span>
                        <span className="font-mono text-sm">{pace}</span>
                      </h4>
                      <div className="space-y-2 text-xs">
                        <div className="flex justify-between items-center py-0.5">
                          <span className="text-muted-foreground">Acceleration</span>
                          <span className="font-bold" style={{ color: getAttributeColor(detailed.acceleration) }}>{detailed.acceleration}</span>
                        </div>
                        <div className="flex justify-between items-center py-0.5">
                          <span className="text-muted-foreground">Sprint Speed</span>
                          <span className="font-bold" style={{ color: getAttributeColor(detailed.sprintSpeed) }}>{detailed.sprintSpeed}</span>
                        </div>
                      </div>
                    </div>

                    <Separator />

                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-primary mb-3 flex items-center justify-between">
                        <span>Shooting</span>
                        <span className="font-mono text-sm">{shooting}</span>
                      </h4>
                      <div className="space-y-2 text-xs">
                        {[
                          { name: 'Att. Positioning', val: detailed.positioning },
                          { name: 'Finishing', val: detailed.finishing },
                          { name: 'Shot Power', val: detailed.shotPower },
                          { name: 'Long Shots', val: detailed.longShots },
                          { name: 'Volleys', val: detailed.volleys },
                          { name: 'Penalties', val: detailed.penalties },
                        ].map(s => (
                          <div key={s.name} className="flex justify-between items-center py-0.5">
                            <span className="text-muted-foreground">{s.name}</span>
                            <span className="font-bold" style={{ color: getAttributeColor(s.val) }}>{s.val}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Passing & Dribbling */}
                  <div className="rounded-xl border border-border/60 bg-muted/20 p-4 space-y-4">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-primary mb-3 flex items-center justify-between">
                        <span>Passing</span>
                        <span className="font-mono text-sm">{passing}</span>
                      </h4>
                      <div className="space-y-2 text-xs">
                        {[
                          { name: 'Vision', val: detailed.vision },
                          { name: 'Crossing', val: detailed.crossing },
                          { name: 'FK Accuracy', val: detailed.freeKick },
                          { name: 'Short Passing', val: detailed.shortPassing },
                          { name: 'Long Passing', val: detailed.longPassing },
                          { name: 'Curve', val: detailed.curve },
                        ].map(s => (
                          <div key={s.name} className="flex justify-between items-center py-0.5">
                            <span className="text-muted-foreground">{s.name}</span>
                            <span className="font-bold" style={{ color: getAttributeColor(s.val) }}>{s.val}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <Separator />

                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-primary mb-3 flex items-center justify-between">
                        <span>Dribbling</span>
                        <span className="font-mono text-sm">{dribbling}</span>
                      </h4>
                      <div className="space-y-2 text-xs">
                        {[
                          { name: 'Agility', val: detailed.agility },
                          { name: 'Balance', val: detailed.balance },
                          { name: 'Reactions', val: detailed.reactions },
                          { name: 'Ball Control', val: detailed.ballControl },
                          { name: 'Dribbling', val: detailed.dribblingStat },
                          { name: 'Composure', val: detailed.composure },
                        ].map(s => (
                          <div key={s.name} className="flex justify-between items-center py-0.5">
                            <span className="text-muted-foreground">{s.name}</span>
                            <span className="font-bold" style={{ color: getAttributeColor(s.val) }}>{s.val}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Defending & Physicality */}
                  <div className="rounded-xl border border-border/60 bg-muted/20 p-4 space-y-4">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-primary mb-3 flex items-center justify-between">
                        <span>Defending</span>
                        <span className="font-mono text-sm">{defending}</span>
                      </h4>
                      <div className="space-y-2 text-xs">
                        {[
                          { name: 'Interceptions', val: detailed.interceptions },
                          { name: 'Heading Accuracy', val: detailed.headingAccuracy },
                          { name: 'Def. Awareness', val: detailed.defAwareness },
                          { name: 'Standing Tackle', val: detailed.standingTackle },
                          { name: 'Sliding Tackle', val: detailed.slidingTackle },
                        ].map(s => (
                          <div key={s.name} className="flex justify-between items-center py-0.5">
                            <span className="text-muted-foreground">{s.name}</span>
                            <span className="font-bold" style={{ color: getAttributeColor(s.val) }}>{s.val}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <Separator />

                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-primary mb-3 flex items-center justify-between">
                        <span>Physicality</span>
                        <span className="font-mono text-sm">{physicality}</span>
                      </h4>
                      <div className="space-y-2 text-xs">
                        {[
                          { name: 'Jumping', val: detailed.jumping },
                          { name: 'Stamina', val: detailed.stamina },
                          { name: 'Strength', val: detailed.strength },
                          { name: 'Aggression', val: detailed.aggression },
                        ].map(s => (
                          <div key={s.name} className="flex justify-between items-center py-0.5">
                            <span className="text-muted-foreground">{s.name}</span>
                            <span className="font-bold" style={{ color: getAttributeColor(s.val) }}>{s.val}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
                )}

                {/* GK Detailed Stats — Grouped explicitly under Diving, Handling, Kicking, Reflexes, Speed, Positioning */}
                {isGK && (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {gkDetailedGroups.map((group) => (
                      <div key={group.name} className="rounded-xl border border-border/60 bg-muted/20 p-4 space-y-3">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-primary flex items-center justify-between">
                          <span>{group.name}</span>
                          <span className="font-mono text-sm" style={{ color: getAttributeHex(group.val) }}>{group.val}</span>
                        </h4>
                        <div className="space-y-2 text-xs">
                          {group.stats.map((s) => (
                            <div key={s.name} className="flex justify-between items-center py-0.5">
                              <span className="text-muted-foreground">{s.name}</span>
                              <span className="font-bold" style={{ color: getAttributeHex(s.val) }}>{s.val}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Traits & PlayStyles */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-xl border border-border/60 bg-muted/30 p-4">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-1.5">
                      <Sparkles className="h-4 w-4 text-amber-400" />
                      PlayStyles & Signature Traits
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {playstylesPlus.map((ps: string) => (
                        <Badge key={ps} className="bg-amber-500/20 text-amber-300 border-amber-500/40 text-xs py-1 px-2.5 font-bold flex items-center gap-1">
                          <Star className="h-3 w-3 fill-amber-300" />
                          {ps} +
                        </Badge>
                      ))}
                      {playstylesBase.map((ps: string) => (
                        <Badge key={ps} variant="outline" className="text-xs py-1 px-2.5 font-medium border-border">
                          {ps}
                        </Badge>
                      ))}
                      {playstylesPlus.length === 0 && playstylesBase.length === 0 && (
                        <p className="text-xs text-muted-foreground">Standard tactical execution without specialist playstyles.</p>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-border/60 bg-muted/30 p-4">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-1.5">
                      <Award className="h-4 w-4 text-primary" />
                      Tactical Roles & Versatility
                    </h4>
                    <div className="space-y-1.5">
                      {fcIqRoles.map((role: string, i: number) => (
                        <div key={i} className="flex items-center justify-between text-xs py-1 px-2.5 rounded-lg bg-background/50 border border-border/40">
                          <span className="font-semibold">{role.split(':')[0]}</span>
                          <span className="font-mono text-muted-foreground">{role.split(':')[1]?.trim() || 'Role +'}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 2. FORM, MATCH STATS & ANALYTICS */}
            {activeTab === 'form' && (
              <div className="space-y-6 animate-fade-in">
                {/* Live Simulated Match Stats Table (with horizontal scrollbar) */}
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="font-display font-bold text-base flex items-center gap-2">
                        <Activity className="h-4 w-4" style={{ color: 'var(--club-primary)' }} />
                        Simulated Match Statistics (Season)
                      </h4>
                      <p className="text-xs text-muted-foreground">
                        Real Hattrk match engine totals &amp; per-90 metrics
                      </p>
                    </div>
                    {playerAnalytics?.totals?.appearances > 0 && (
                      <Badge variant="outline" className="font-num border-white/15">
                        Avg Rating: {Number(playerAnalytics.totals.avgRating || 0).toFixed(2)}
                      </Badge>
                    )}
                  </div>

                  {!activeCareerId ? (
                    <p className="text-xs text-muted-foreground">
                      Start or load a backend career to record live Hattrk match statistics.
                    </p>
                  ) : !playerAnalytics?.totals || Number(playerAnalytics.totals.appearances || 0) === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No simulated matches played yet this season. Play or simulate a match to populate live stats, shot map, and per-90 radar.
                    </p>
                  ) : (
                    <>
                      <div className="w-full overflow-x-auto custom-scrollbar pb-2">
                        <table className="w-full min-w-[720px] text-xs font-num">
                          <thead>
                            <tr className="border-b border-white/10 text-muted-foreground uppercase tracking-wider text-[10px]">
                              <th className="py-2 px-2.5 text-left">Apps</th>
                              <th className="py-2 px-2.5 text-right">Mins</th>
                              <th className="py-2 px-2.5 text-right">Goals</th>
                              <th className="py-2 px-2.5 text-right">Assists</th>
                              <th className="py-2 px-2.5 text-right">xG</th>
                              <th className="py-2 px-2.5 text-right">xA</th>
                              <th className="py-2 px-2.5 text-right">Shots (OT)</th>
                              <th className="py-2 px-2.5 text-right">Passes (Cmp)</th>
                              <th className="py-2 px-2.5 text-right">Key P</th>
                              <th className="py-2 px-2.5 text-right">Tackles</th>
                              <th className="py-2 px-2.5 text-right">Int</th>
                              <th className="py-2 px-2.5 text-right">Dist (km)</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr className="text-sm font-semibold">
                              <td className="py-2.5 px-2.5">{playerAnalytics.totals.appearances}</td>
                              <td className="py-2.5 px-2.5 text-right">{playerAnalytics.totals.minutes}</td>
                              <td className="py-2.5 px-2.5 text-right text-emerald-400">{playerAnalytics.totals.goals}</td>
                              <td className="py-2.5 px-2.5 text-right text-sky-400">{playerAnalytics.totals.assists}</td>
                              <td className="py-2.5 px-2.5 text-right">{Number(playerAnalytics.totals.xg || 0).toFixed(2)}</td>
                              <td className="py-2.5 px-2.5 text-right">{Number(playerAnalytics.totals.xa || 0).toFixed(2)}</td>
                              <td className="py-2.5 px-2.5 text-right">{playerAnalytics.totals.shots} ({playerAnalytics.totals.shotsOnTarget})</td>
                              <td className="py-2.5 px-2.5 text-right">{playerAnalytics.totals.passes} ({playerAnalytics.totals.passesCompleted})</td>
                              <td className="py-2.5 px-2.5 text-right">{playerAnalytics.totals.keyPasses}</td>
                              <td className="py-2.5 px-2.5 text-right">{playerAnalytics.totals.tackles}</td>
                              <td className="py-2.5 px-2.5 text-right">{playerAnalytics.totals.interceptions}</td>
                              <td className="py-2.5 px-2.5 text-right">{Number(playerAnalytics.totals.distanceKm || 0).toFixed(1)}</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2">
                        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 space-y-2 overflow-x-auto">
                          <h5 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Shot Map (Simulated xG)</h5>
                          <PitchMap mode="shots" shots={playerAnalytics.shotMap || []} />
                        </div>
                        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 space-y-3">
                          <h5 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Per-90 Profile</h5>
                          <RadarChart
                            labelA={player.lastName || player.fullName || 'Player'}
                            axes={[
                              { label: 'xG/90', valueA: Math.min(100, Math.round((playerAnalytics.per90?.xgPer90 || 0) * 120)) },
                              { label: 'xA/90', valueA: Math.min(100, Math.round((playerAnalytics.per90?.xaPer90 || 0) * 150)) },
                              { label: 'Shots/90', valueA: Math.min(100, Math.round((playerAnalytics.per90?.shotsPer90 || 0) * 20)) },
                              { label: 'Prog P', valueA: Math.min(100, Math.round((playerAnalytics.per90?.progPassesPer90 || 0) * 12)) },
                              { label: 'Tackles', valueA: Math.min(100, Math.round((playerAnalytics.per90?.tacklesPer90 || 0) * 25)) },
                              { label: 'Int', valueA: Math.min(100, Math.round((playerAnalytics.per90?.interceptionsPer90 || 0) * 28)) },
                            ]}
                          />
                          <div className="space-y-2">
                            <PercentileBar label="xG / 90" rawValue={Number(playerAnalytics.per90?.xgPer90 || 0)} percentile={playerAnalytics.percentiles?.xgPer90 ?? 50} />
                            <PercentileBar label="xA / 90" rawValue={Number(playerAnalytics.per90?.xaPer90 || 0)} percentile={playerAnalytics.percentiles?.xaPer90 ?? 50} />
                            <PercentileBar label="Prog. Passes / 90" rawValue={Number(playerAnalytics.per90?.progPassesPer90 || 0)} percentile={playerAnalytics.percentiles?.progPassesPer90 ?? 50} />
                          </div>
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* 5-Match Form */}
                <div className="rounded-xl border border-border/60 bg-muted/20 p-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                    <div>
                      <h4 className="font-bold text-base flex items-center gap-2">
                        <Flame className="h-5 w-5 text-orange-400" />
                        Recent Matchday Form
                      </h4>
                      <p className="text-xs text-muted-foreground">Average Match Rating: <span className="font-bold text-foreground">{avgRating} / 10.0</span></p>
                    </div>
                    <Badge variant="outline" className="text-xs font-semibold self-start sm:self-auto bg-primary/10 text-primary border-primary/30">
                      Form Index: {Number(avgRating) >= 7.5 ? 'In Tremendous Form' : Number(avgRating) >= 7.0 ? 'Consistent Performer' : 'Normal Form'}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-3">
                    {recentRatings.map((rating, idx) => (
                      <div key={idx} className="flex-1 flex flex-col items-center gap-1.5">
                        <div
                          className="w-full py-3 rounded-xl border flex flex-col items-center justify-center font-bold text-sm shadow-sm transition-transform hover:scale-105"
                          style={{
                            backgroundColor: rating >= 7.8 ? '#10b98125' : rating >= 7.0 ? '#3b82f620' : '#eab30820',
                            borderColor: rating >= 7.8 ? '#10b98160' : rating >= 7.0 ? '#3b82f660' : '#eab30860',
                            color: rating >= 7.8 ? '#34d399' : rating >= 7.0 ? '#60a5fa' : '#facc15',
                          }}
                        >
                          <span className="text-lg font-black">{rating}</span>
                          <span className="text-[10px] text-muted-foreground font-medium">Match {5 - idx}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Season Performance Breakdown */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="rounded-xl border border-border/60 bg-muted/30 p-4">
                    <p className="text-xs text-muted-foreground font-semibold uppercase">Appearances</p>
                    <p className="text-3xl font-black text-foreground mt-1">{apps}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">{Math.round(apps * (isGK ? 90 : 84))} mins played</p>
                  </div>

                  {isGK ? (
                    <>
                      <div className="rounded-xl border border-border/60 bg-muted/30 p-4">
                        <p className="text-xs text-muted-foreground font-semibold uppercase">Clean Sheets</p>
                        <p className="text-3xl font-black text-emerald-400 mt-1">{cleanSheets}</p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">{Math.round(((cleanSheets || 0) / Math.max(1, apps)) * 100)}% clean sheet rate</p>
                      </div>

                      <div className="rounded-xl border border-border/60 bg-muted/30 p-4">
                        <p className="text-xs text-muted-foreground font-semibold uppercase">Goals Conceded</p>
                        <p className="text-3xl font-black text-foreground mt-1">{goalsConceded}</p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">{(goalsConceded / Math.max(1, apps)).toFixed(2)} conceded per 90</p>
                      </div>

                      <div className="rounded-xl border border-border/60 bg-muted/30 p-4">
                        <p className="text-xs text-muted-foreground font-semibold uppercase">Saves &amp; Save %</p>
                        <p className="text-3xl font-black text-foreground mt-1">
                          {saves} <span className="text-base text-muted-foreground font-normal">({savePct}%)</span>
                        </p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">Shot stopping efficiency</p>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="rounded-xl border border-border/60 bg-muted/30 p-4">
                        <p className="text-xs text-muted-foreground font-semibold uppercase">Goals / Assists</p>
                        <p className="text-3xl font-black text-foreground mt-1">
                          {goals} <span className="text-base text-muted-foreground font-normal">G</span> / {assists} <span className="text-base text-muted-foreground font-normal">A</span>
                        </p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">{(goals / Math.max(1, apps)).toFixed(2)} goal ratio</p>
                      </div>

                      <div className="rounded-xl border border-border/60 bg-muted/30 p-4">
                        <p className="text-xs text-muted-foreground font-semibold uppercase">Pass Accuracy</p>
                        <p className="text-3xl font-black text-foreground mt-1">{passAcc}%</p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">Short &amp; medium pass retention</p>
                      </div>

                      <div className="rounded-xl border border-border/60 bg-muted/30 p-4">
                        <p className="text-xs text-muted-foreground font-semibold uppercase">
                          {cleanSheets !== undefined ? 'Clean Sheets' : 'Tackle Win Rate'}
                        </p>
                        <p className="text-3xl font-black text-foreground mt-1">
                          {cleanSheets !== undefined ? cleanSheets : `${tackleWin}%`}
                        </p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">Defensive effectiveness</p>
                      </div>
                    </>
                  )}
                </div>

                {/* Form Trend Chart */}
                <div className="rounded-xl border border-border/60 bg-muted/20 p-5">
                  <FormTrendChart ratings={recentRatings} avgRating={avgRating} />
                </div>

                {/* Tactical & Advanced Performance Radar Suite (Opta / FBref Style: xG, Pressing, Progression) */}
                <div className="space-y-4 pt-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                        <Activity className="h-4 w-4 text-primary" />
                        Match Performance &amp; Tactical Radar Suite (Opta / FBref Analytics)
                      </h3>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Positional percentile benchmarking across Expected Goals (xG), progressive actions, pressing &amp; duels
                      </p>
                    </div>
                    <Badge variant="outline" className="text-xs font-mono self-start sm:self-auto bg-primary/10 text-primary border-primary/30">
                      6 Analytical Profiles • 36 Metrics
                    </Badge>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {analyticsRadarGroups.map((group) => (
                      <TacticalRadarCard
                        key={group.title}
                        title={group.title}
                        subtitle={group.subtitle}
                        color={group.color}
                        stats={group.stats}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 3. CONTRACT & FINANCES */}
            {activeTab === 'contract' && (
              <div className="space-y-5 animate-fade-in">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="rounded-xl border border-border/60 bg-muted/20 p-5 space-y-4">
                    <h4 className="font-bold text-sm uppercase tracking-wider text-primary flex items-center gap-2">
                      <Coins className="h-4 w-4" />
                      Remuneration & Wage Details
                    </h4>
                    <div className="space-y-3 text-sm">
                      <div className="flex justify-between items-center py-1 border-b border-border/40">
                        <span className="text-muted-foreground">Weekly Basic Wage</span>
                        <span className="font-bold font-mono text-foreground">{formatWage(calculatedWage)}</span>
                      </div>
                      <div className="flex justify-between items-center py-1 border-b border-border/40">
                        <span className="text-muted-foreground">Annual Guaranteed Salary</span>
                        <span className="font-bold font-mono text-foreground">{formatCurrency(calculatedWage * 52)}</span>
                      </div>
                      <div className="flex justify-between items-center py-1 border-b border-border/40">
                        <span className="text-muted-foreground">Goal / Clean Sheet Bonus</span>
                        <span className="font-bold font-mono text-foreground">{formatCurrency(Math.round(calculatedWage * 0.1))}</span>
                      </div>
                      <div className="flex justify-between items-center py-1 border-b border-border/40">
                        <span className="text-muted-foreground">Club Wage Budget Consumption</span>
                        <span className="font-bold font-mono text-foreground">
                          {((calculatedWage * 52 / (clubFinances.wageBudget || 100000000)) * 100).toFixed(1)}%
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-border/60 bg-muted/20 p-5 space-y-4">
                    <h4 className="font-bold text-sm uppercase tracking-wider text-primary flex items-center gap-2">
                      <Calendar className="h-4 w-4" />
                      Contract Status & Release Clause
                    </h4>
                    <div className="space-y-3 text-sm">
                      <div className="flex justify-between items-center py-1 border-b border-border/40">
                        <span className="text-muted-foreground">Contract Expiration</span>
                        <span className="font-bold text-foreground">
                          {new Date(player.contractUntil).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}
                        </span>
                      </div>
                      <div className="flex justify-between items-center py-1 border-b border-border/40">
                        <span className="text-muted-foreground">Release Clause</span>
                        <span className="font-bold font-mono text-amber-300">{formatCurrency(releaseClause)}</span>
                      </div>
                      <div className="flex justify-between items-center py-1 border-b border-border/40">
                        <span className="text-muted-foreground">Agreed Squad Role</span>
                        <span className="font-bold text-foreground">{squadRole}</span>
                      </div>
                      <div className="flex justify-between items-center py-1 border-b border-border/40">
                        <span className="text-muted-foreground">Annual Wage Rise Clause</span>
                        <span className="font-bold text-foreground">5.0% yearly</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-border/60 bg-muted/30 text-xs text-muted-foreground flex items-center gap-3">
                  <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
                  <p>
                    Contract is fully registered with the league football association and conforms to financial fair play standards.
                  </p>
                </div>

                {/* Market Value Trajectory Chart */}
                <MarketValueTrendChart
                  currentValue={marketValue}
                  age={age}
                  ovr={ovr}
                  primaryColor={primaryColor}
                />
              </div>
            )}

            {/* 4. MEDICAL & FITNESS */}
            {activeTab === 'medical' && (
              <div className="space-y-5 animate-fade-in">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="rounded-xl border border-border/60 bg-muted/20 p-5 space-y-4">
                    <h4 className="font-bold text-sm uppercase tracking-wider text-primary flex items-center gap-2">
                      <Activity className="h-4 w-4" />
                      Physical Readiness
                    </h4>
                    <div className="space-y-4">
                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-muted-foreground font-semibold">Match Condition</span>
                          <span className="font-bold text-foreground">{condition}%</span>
                        </div>
                        <Progress value={condition} className="h-2" />
                      </div>

                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-muted-foreground font-semibold">Match Sharpness</span>
                          <span className="font-bold text-foreground">{sharpness}%</span>
                        </div>
                        <Progress value={sharpness} className="h-2" />
                      </div>

                      <div className="flex items-center justify-between text-xs pt-2">
                        <span className="text-muted-foreground font-semibold">Overall Fatigue Status</span>
                        <Badge variant="outline" className="text-xs bg-emerald-500/10 text-emerald-300 border-emerald-500/30">
                          {condition >= 85 ? 'Well Rested' : condition >= 70 ? 'Moderate Load' : 'High Fatigue'}
                        </Badge>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-border/60 bg-muted/20 p-5 space-y-4">
                    <h4 className="font-bold text-sm uppercase tracking-wider text-primary flex items-center gap-2">
                      <Stethoscope className="h-4 w-4" />
                      Medical Assessment
                    </h4>
                    <div className="space-y-3 text-xs">
                      <div className="p-3 rounded-lg bg-background/60 border border-border flex items-center gap-3">
                        <div className={cn("h-3 w-3 rounded-full shrink-0", isInjured ? "bg-rose-500" : "bg-emerald-500")} />
                        <div>
                          <p className="font-semibold text-foreground text-sm">
                            {isInjured ? 'Injured (Minor Knock)' : 'Fit & Available for Selection'}
                          </p>
                          <p className="text-muted-foreground text-xs mt-0.5">
                            {isInjured ? 'Expected return in 3-5 days under physio care.' : 'Cleared for full 90-minute competitive fixtures.'}
                          </p>
                        </div>
                      </div>

                      <div className="flex justify-between items-center py-1.5 border-b border-border/40">
                        <span className="text-muted-foreground">Injury Proneness Risk</span>
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-xs",
                            injuryRisk === 'Low' ? 'text-emerald-400 border-emerald-500/30' : injuryRisk === 'Medium' ? 'text-yellow-400 border-yellow-500/30' : 'text-rose-400 border-rose-500/30'
                          )}
                        >
                          {injuryRisk} Risk
                        </Badge>
                      </div>

                      <div className="flex justify-between items-center py-1.5 border-b border-border/40">
                        <span className="text-muted-foreground">Natural Fitness Baseline</span>
                        <span className="font-bold text-foreground">{detailed.stamina} / 99</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 5. MORALE & DYNAMICS */}
            {activeTab === 'dynamics' && (
              <div className="space-y-5 animate-fade-in">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="rounded-xl border border-border/60 bg-muted/20 p-5 space-y-4">
                    <h4 className="font-bold text-sm uppercase tracking-wider text-primary flex items-center gap-2">
                      <Heart className="h-4 w-4" />
                      Current Morale & Sentiment
                    </h4>
                    <div className="space-y-3">
                      <div className="flex items-center gap-3 p-3 rounded-xl bg-background/60 border border-border">
                        <Heart className="h-6 w-6 text-rose-400" />
                        <div>
                          <p className="font-bold text-foreground text-sm">{moraleLabel} ({moraleVal} / 100)</p>
                          <p className="text-xs text-muted-foreground">Thoroughly committed to team ambitions.</p>
                        </div>
                      </div>

                      <div className="space-y-2 text-xs">
                        <div className="flex justify-between py-1 border-b border-border/40">
                          <span className="text-muted-foreground">Playing Time Happiness</span>
                          <span className="font-semibold text-emerald-400">Delighted</span>
                        </div>
                        <div className="flex justify-between py-1 border-b border-border/40">
                          <span className="text-muted-foreground">Manager Relationship</span>
                          <span className="font-semibold text-foreground">Respectful & Loyal</span>
                        </div>
                        <div className="flex justify-between py-1 border-b border-border/40">
                          <span className="text-muted-foreground">Club Atmosphere</span>
                          <span className="font-semibold text-foreground">Very Positive</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-border/60 bg-muted/20 p-5 space-y-4">
                    <h4 className="font-bold text-sm uppercase tracking-wider text-primary flex items-center gap-2">
                      <User className="h-4 w-4" />
                      Personality & Squad Hierarchy
                    </h4>
                    <div className="space-y-3 text-xs">
                      <div className="p-3 rounded-lg bg-background/60 border border-border">
                        <p className="font-semibold text-foreground text-sm">
                          {ovr >= 85 ? 'Team Leader / Influential Figure' : ovr >= 80 ? 'Highly Respected Core Player' : 'Established Squad Member'}
                        </p>
                        <p className="text-muted-foreground mt-0.5">
                          Personality: <span className="font-bold text-foreground">Determined & Ambitious</span>
                        </p>
                      </div>

                      <div className="flex justify-between py-1 border-b border-border/40">
                        <span className="text-muted-foreground">Leadership Index</span>
                        <span className="font-bold text-foreground">{Math.round(ovr * 0.9)} / 100</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-border/40">
                        <span className="text-muted-foreground">Media Handling Style</span>
                        <span className="font-semibold text-foreground">Level-Headed & Professional</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer actions */}
          <div className="px-6 py-4 border-t border-border bg-muted/20 flex items-center justify-end shrink-0">
            <Button variant="outline" size="sm" onClick={onClose}>
              Close Profile
            </Button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
}
