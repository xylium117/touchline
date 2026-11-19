'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { Settings, ChevronDown, Save, Download, Upload, Plus, Minus, RotateCcw, Trash2, Target, Users, Zap, Shield, Brain, MousePointer } from 'lucide-react';
import { useGameStore } from '@/store';
import { getPositionColor, getAge } from '@/lib/formatters';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuLabel } from '@/components/ui/DropdownMenu';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/Tabs';
import { ScrollArea } from '@/components/ui/ScrollArea';
import { Separator } from '@/components/ui/Separator';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import { Slider } from '@/components/ui/Slider';
import { Label } from '@/components/ui/Label';
import { cn } from '@/lib/utils';

const FORMATIONS = [
  { name: '4-4-2', value: '4-4-2', slots: ['GK', 'RB', 'CB', 'CB', 'LB', 'RM', 'CM', 'CM', 'LM', 'ST', 'ST'] },
  { name: '4-3-3', value: '4-3-3', slots: ['GK', 'RB', 'CB', 'CB', 'LB', 'CM', 'CM', 'CM', 'RW', 'ST', 'LW'] },
  { name: '4-2-3-1', value: '4-2-3-1', slots: ['GK', 'RB', 'CB', 'CB', 'LB', 'CDM', 'CDM', 'CAM', 'RW', 'ST', 'LW'] },
  { name: '3-5-2', value: '3-5-2', slots: ['GK', 'CB', 'CB', 'CB', 'RWB', 'CM', 'CM', 'CM', 'LWB', 'ST', 'ST'] },
  { name: '5-3-2', value: '5-3-2', slots: ['GK', 'RWB', 'CB', 'CB', 'CB', 'LWB', 'CM', 'CM', 'CM', 'ST', 'ST'] },
  { name: '4-5-1', value: '4-5-1', slots: ['GK', 'RB', 'CB', 'CB', 'LB', 'RM', 'CM', 'CM', 'CM', 'LM', 'ST'] },
  { name: '3-4-3', value: '3-4-3', slots: ['GK', 'CB', 'CB', 'CB', 'RM', 'CM', 'CM', 'LM', 'RW', 'ST', 'LW'] },
  { name: '4-1-4-1', value: '4-1-4-1', slots: ['GK', 'RB', 'CB', 'CB', 'LB', 'CDM', 'CM', 'CM', 'LM', 'RM', 'ST'] },
];

const MENTALITIES = [
  { name: 'Defensive', value: 'defensive', icon: Shield, desc: 'Deep block, counter attacks', color: 'text-blue-400' },
  { name: 'Cautious', value: 'cautious', icon: Shield, desc: 'Control game, low risk', color: 'text-cyan-400' },
  { name: 'Balanced', value: 'balanced', icon: Settings, desc: 'Adapt to match flow', color: 'text-green-400' },
  { name: 'Attacking', value: 'attacking', icon: Zap, desc: 'High press, create chances', color: 'text-orange-400' },
  { name: 'Overload', value: 'overload', icon: Zap, desc: 'All-out attack', color: 'text-red-400' },
];

const TEAM_INSTRUCTIONS = [
  { key: 'tempo', name: 'Tempo', min: 1, max: 20, default: 10 },
  { key: 'width', name: 'Width', min: 1, max: 20, default: 10 },
  { key: 'pressing', name: 'Pressing Intensity', min: 1, max: 20, default: 10 },
  { key: 'defensiveLine', name: 'Defensive Line', min: 1, max: 20, default: 10 },
  { key: 'directness', name: 'Directness', min: 1, max: 20, default: 10 },
  { key: 'creativity', name: 'Creative Freedom', min: 1, max: 20, default: 10 },
  { key: 'timeWasting', name: 'Time Wasting', min: 1, max: 20, default: 5 },
  { key: 'offsideTrap', name: 'Offside Trap', min: 1, max: 20, default: 10 },
];

const PLAYER_ROLES: Record<string, { name: string; desc: string; keyAttributes: string[] }[]> = {
  GK: [
    { name: 'Goalkeeper', desc: 'Standard shot stopper', keyAttributes: ['goalkeeping', 'reflexes', 'handling'] },
    { name: 'Sweeper Keeper', desc: 'Acts as extra defender', keyAttributes: ['goalkeeping', 'rushingOut', 'kicking'] },
  ],
  CB: [
    { name: 'Central Defender', desc: 'Standard defender', keyAttributes: ['marking', 'tackling', 'heading'] },
    { name: 'Ball Playing Defender', desc: 'Starts attacks from back', keyAttributes: ['passing', 'vision', 'composure'] },
    { name: 'No-Nonsense CB', desc: 'Clear danger first', keyAttributes: ['marking', 'tackling', 'bravery'] },
  ],
  LB: [
    { name: 'Full Back', desc: 'Balanced defender', keyAttributes: ['marking', 'tackling', 'pace'] },
    { name: 'Wing Back', desc: 'Attacking wide option', keyAttributes: ['crossing', 'stamina', 'pace'] },
    { name: 'Inverted Full Back', desc: 'Moves into midfield', keyAttributes: ['passing', 'vision', 'positioning'] },
  ],
  RB: [
    { name: 'Full Back', desc: 'Balanced defender', keyAttributes: ['marking', 'tackling', 'pace'] },
    { name: 'Wing Back', desc: 'Attacking wide option', keyAttributes: ['crossing', 'stamina', 'pace'] },
    { name: 'Inverted Full Back', desc: 'Moves into midfield', keyAttributes: ['passing', 'vision', 'positioning'] },
  ],
  CDM: [
    { name: 'Defensive Midfielder', desc: 'Protects defence', keyAttributes: ['marking', 'tackling', 'positioning'] },
    { name: 'Deep Lying Playmaker', desc: 'Dictates play from deep', keyAttributes: ['passing', 'vision', 'technique'] },
    { name: 'Anchor Man', desc: 'Stays deep, wins ball', keyAttributes: ['marking', 'tackling', 'interceptions'] },
  ],
  CM: [
    { name: 'Box-to-Box', desc: 'Covers entire pitch', keyAttributes: ['stamina', 'workRate', 'passing'] },
    { name: 'Advanced Playmaker', desc: 'Creates chances', keyAttributes: ['passing', 'vision', 'technique'] },
    { name: 'Mezzala', desc: 'Attacking half-space', keyAttributes: ['offTheBall', 'dribbling', 'finishing'] },
  ],
  CAM: [
    { name: 'Advanced Playmaker', desc: 'Creative hub', keyAttributes: ['passing', 'vision', 'technique'] },
    { name: 'Trequartista', desc: 'Roams free, minimal defensive', keyAttributes: ['flair', 'dribbling', 'vision'] },
    { name: 'Shadow Striker', desc: 'Second striker', keyAttributes: ['offTheBall', 'finishing', 'anticipation'] },
  ],
  LM: [
    { name: 'Winger', desc: 'Wide attacker', keyAttributes: ['pace', 'dribbling', 'crossing'] },
    { name: 'Inside Forward', desc: 'Cuts inside to shoot', keyAttributes: ['finishing', 'dribbling', 'pace'] },
    { name: 'Wide Playmaker', desc: 'Creates from wide', keyAttributes: ['passing', 'vision', 'crossing'] },
  ],
  RM: [
    { name: 'Winger', desc: 'Wide attacker', keyAttributes: ['pace', 'dribbling', 'crossing'] },
    { name: 'Inside Forward', desc: 'Cuts inside to shoot', keyAttributes: ['finishing', 'dribbling', 'pace'] },
    { name: 'Wide Playmaker', desc: 'Creates from wide', keyAttributes: ['passing', 'vision', 'crossing'] },
  ],
  LW: [
    { name: 'Winger', desc: 'Wide attacker', keyAttributes: ['pace', 'dribbling', 'crossing'] },
    { name: 'Inside Forward', desc: 'Cuts inside to shoot', keyAttributes: ['finishing', 'dribbling', 'pace'] },
    { name: 'Inverted Winger', desc: 'Cuts onto strong foot', keyAttributes: ['dribbling', 'finishing', 'flair'] },
  ],
  RW: [
    { name: 'Winger', desc: 'Wide attacker', keyAttributes: ['pace', 'dribbling', 'crossing'] },
    { name: 'Inside Forward', desc: 'Cuts inside to shoot', keyAttributes: ['finishing', 'dribbling', 'pace'] },
    { name: 'Inverted Winger', desc: 'Cuts onto strong foot', keyAttributes: ['dribbling', 'finishing', 'flair'] },
  ],
  ST: [
    { name: 'Advanced Forward', desc: 'Runs in behind', keyAttributes: ['pace', 'finishing', 'offTheBall'] },
    { name: 'Poacher', desc: 'Finishes in box', keyAttributes: ['finishing', 'composure', 'anticipation'] },
    { name: 'Target Man', desc: 'Holds up play', keyAttributes: ['heading', 'strength', 'firstTouch'] },
    { name: 'False Nine', desc: 'Drops deep to create', keyAttributes: ['passing', 'vision', 'dribbling'] },
  ],
  CF: [
    { name: 'Advanced Forward', desc: 'Runs in behind', keyAttributes: ['pace', 'finishing', 'offTheBall'] },
    { name: 'Poacher', desc: 'Finishes in box', keyAttributes: ['finishing', 'composure', 'anticipation'] },
    { name: 'Target Man', desc: 'Holds up play', keyAttributes: ['heading', 'strength', 'firstTouch'] },
    { name: 'False Nine', desc: 'Drops deep to create', keyAttributes: ['passing', 'vision', 'dribbling'] },
  ],
};

const POSITION_COORDS: Record<string, { x: number; y: number }> = {
  GK: { x: 50, y: 92 },
  RB: { x: 85, y: 70 }, CB: { x: 50, y: 70 }, LB: { x: 15, y: 70 },
  RWB: { x: 90, y: 55 }, LWB: { x: 10, y: 55 },
  CDM: { x: 50, y: 55 }, CM: { x: 50, y: 45 }, CAM: { x: 50, y: 35 },
  RM: { x: 85, y: 45 }, LM: { x: 15, y: 45 },
  RW: { x: 85, y: 30 }, LW: { x: 15, y: 30 },
  ST: { x: 50, y: 15 }, CF: { x: 50, y: 20 },
};

export default function TacticsPage() {
  const { players, club, _hasHydrated, isLoadingDatabase } = useGameStore();
  const [mounted, setMounted] = React.useState(false);
  const [formation, setFormation] = React.useState('4-4-2');
  const [mentality, setMentality] = React.useState('balanced');
  const [teamInstructions, setTeamInstructions] = React.useState<Record<string, number>>(
    TEAM_INSTRUCTIONS.reduce((acc, i) => ({ ...acc, [i.key]: i.default }), {})
  );
  const [playerRoles, setPlayerRoles] = React.useState<Record<string, string>>({});
  const [selectedSlot, setSelectedSlot] = React.useState<string | null>(null);
  const [showRolePicker, setShowRolePicker] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || !_hasHydrated || isLoadingDatabase || !club) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <motion.div className="h-12 w-12 rounded-full border-4 border-primary border-t-transparent" animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }} />
          <p className="text-muted-foreground">Loading tactics...</p>
        </div>
      </div>
    );
  }

  const formationData = FORMATIONS.find(f => f.value === formation)!;
  const mentalityData = MENTALITIES.find(m => m.value === mentality)!;

  const handleRoleSelect = (slot: string, role: string) => {
    setPlayerRoles(prev => ({ ...prev, [slot]: role }));
    setSelectedSlot(null);
    setShowRolePicker(false);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Tactics</h1>
          <p className="text-muted-foreground mt-1">{club.name} - Match Preparation</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm">
            <Download className="h-4 w-4 mr-2" />
            Export Tactic
          </Button>
          <Button variant="outline" size="sm">
            <Upload className="h-4 w-4 mr-2" />
            Import Tactic
          </Button>
          <Button variant="default" size="sm">
            <Save className="h-4 w-4 mr-2" />
            Save Tactic
          </Button>
        </div>
      </motion.div>

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        {/* Left Panel - Formation & Mentality */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5 }}
          className="space-y-6"
        >
          {/* Formation Selector */}
          <Card className="glass-card">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Target className="h-5 w-5" />
                Formation
              </CardTitle>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm">
                    <ChevronDown className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>Save/Load Presets</DropdownMenuLabel>
                  <DropdownMenuItem>Save as Preset</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem>Load Preset 1</DropdownMenuItem>
                  <DropdownMenuItem>Load Preset 2</DropdownMenuItem>
                  <DropdownMenuItem>Load Preset 3</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-4 gap-2">
                {FORMATIONS.map(f => (
                  <Button
                    key={f.value}
                    variant={formation === f.value ? 'default' : 'outline'}
                    className="h-20 flex flex-col items-center justify-center gap-1 text-xs p-2"
                    onClick={() => setFormation(f.value)}
                  >
                    <span className="font-medium">{f.name}</span>
                    <span className="text-muted-foreground text-[10px]">
                      {f.slots.filter(s => s === 'GK').length}-{f.slots.filter(s => ['CB','LB','RB','LWB','RWB'].includes(s)).length}-{f.slots.filter(s => ['CDM','CM','CAM','LM','RM'].includes(s)).length}-{f.slots.filter(s => ['ST','CF','LW','RW'].includes(s)).length}
                    </span>
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Mentality Selector */}
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5" />
                Team Mentality
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {MENTALITIES.map(m => {
                  const Icon = m.icon;
                  return (
                    <Button
                      key={m.value}
                      variant={mentality === m.value ? 'default' : 'outline'}
                      className="w-full justify-start gap-3 p-3"
                      onClick={() => setMentality(m.value)}
                    >
                      <Icon className={cn('h-5 w-5', m.color)} />
                      <div className="text-left flex-1">
                        <p className="font-medium">{m.name}</p>
                        <p className="text-xs text-muted-foreground">{m.desc}</p>
                      </div>
                    </Button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Team Instructions */}
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Brain className="h-5 w-5" />
                Team Instructions
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {TEAM_INSTRUCTIONS.map(inst => (
                <div key={inst.key} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span>{inst.name}</span>
                    <span className="font-medium">{teamInstructions[inst.key]}</span>
                  </div>
                  <Slider
                    value={[teamInstructions[inst.key]]}
                    onValueChange={([val]) => setTeamInstructions(prev => ({ ...prev, [inst.key]: val }))}
                    min={inst.min}
                    max={inst.max}
                    step={1}
                    className="w-full"
                  />
                </div>
              ))}
            </CardContent>
          </Card>
        </motion.div>

        {/* Right Panel - Pitch Visualization */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5 }}
          className="space-y-6"
        >
          {/* Pitch */}
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MousePointer className="h-5 w-5" />
                Pitch Setup
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="relative" style={{ aspectRatio: '100/65' }}>
                {/* Pitch SVG */}
                <svg className="w-full h-full" viewBox="0 0 100 65" preserveAspectRatio="xMidYMid meet">
                  <defs>
                    <pattern id="grass" patternUnits="userSpaceOnUse" width="4" height="4">
                      <rect width="4" height="4" fill="#1a5c2e" />
                      <rect x="2" y="2" width="2" height="2" fill="#1e6b33" />
                    </pattern>
                  </defs>
                  <rect width="100" height="65" fill="url(#grass)" />

                  {/* Pitch markings */}
                  <rect x="1" y="1" width="98" height="63" fill="none" stroke="#3a8a4a" strokeWidth="1" />
                  <line x1="50" y1="1" x2="50" y2="65" stroke="#3a8a4a" strokeWidth="1" />
                  <circle cx="50" cy="32.5" r="9.15" fill="none" stroke="#3a8a4a" strokeWidth="1" />
                  <circle cx="50" cy="32.5" r="1" fill="#3a8a4a" />

                  {/* Penalty areas */}
                  <rect x="36.8" y="1" width="26.4" height="16.5" fill="none" stroke="#3a8a4a" strokeWidth="1" />
                  <rect x="36.8" y="47.5" width="26.4" height="16.5" fill="none" stroke="#3a8a4a" strokeWidth="1" />

                  {/* 6-yard boxes */}
                  <rect x="44.2" y="1" width="11.6" height="5.5" fill="none" stroke="#3a8a4a" strokeWidth="1" />
                  <rect x="44.2" y="58.5" width="11.6" height="5.5" fill="none" stroke="#3a8a4a" strokeWidth="1" />

                  {/* Penalty spots */}
                  <circle cx="50" cy="11" r="0.5" fill="#3a8a4a" />
                  <circle cx="50" cy="54" r="0.5" fill="#3a8a4a" />

                  {/* Penalty arcs */}
                  <path d="M36.8 11 A9.15 9.15 0 0 1 63.2 11" fill="none" stroke="#3a8a4a" strokeWidth="1" />
                  <path d="M36.8 54 A9.15 9.15 0 0 0 63.2 54" fill="none" stroke="#3a8a4a" strokeWidth="1" />

                  {/* Corner arcs */}
                  <path d="M1 1 A1 1 0 0 1 2 0" fill="none" stroke="#3a8a4a" strokeWidth="1" />
                  <path d="M99 1 A1 1 0 0 0 98 0" fill="none" stroke="#3a8a4a" strokeWidth="1" />
                  <path d="M1 64 A1 1 0 0 0 0 65" fill="none" stroke="#3a8a4a" strokeWidth="1" />
                  <path d="M99 64 A1 1 0 0 1 100 65" fill="none" stroke="#3a8a4a" strokeWidth="1" />
                </svg>

                {/* Player Slots */}
                {formationData.slots.map((slot, index) => {
                  const coords = POSITION_COORDS[slot] || { x: 50, y: 50 };
                  const role = playerRoles[slot] || slot;
                  const player = players.find(p => p.position === slot);
                  const isSelected = selectedSlot === slot;

                  return (
                    <motion.button
                      key={slot}
                      onClick={() => { setSelectedSlot(slot); setShowRolePicker(true); }}
                      className={cn(
                        'absolute flex flex-col items-center gap-1 transition-all duration-200',
                        'top-[calc(var(--y)*1%)] left-[calc(var(--x)*1%)] transform -translate-x-1/2 -translate-y-1/2',
                        isSelected && 'scale-110 z-10'
                      )}
                      style={{
                        '--x': coords.x,
                        '--y': coords.y
                      } as any}
                      whileHover={{ scale: 1.1 }}
                    >
                      <div className={cn(
                        'w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-all',
                        isSelected ? 'border-primary ring-2 ring-primary/30' : 'border-border bg-card/90',
                        getPositionColor(slot).replace('text-', 'border-').replace('bg-', 'bg-')
                      )}>
                        {player ? `${player.firstName} ${player.lastName}`.split(' ').pop() : slot}
                      </div>
                      <span className="text-[10px] font-medium bg-card/90 px-1 rounded whitespace-nowrap shadow-sm">
                        {role}
                      </span>
                    </motion.button>
                  );
                })}

                {/* Role Picker Modal */}
                {showRolePicker && selectedSlot && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
                    <Card className="glass-card w-full max-w-md max-h-[80vh] overflow-hidden">
                      <CardHeader>
                        <CardTitle>Select Role for {selectedSlot}</CardTitle>
                      </CardHeader>
                      <CardContent className="max-h-[60vh] overflow-y-auto">
                        <div className="space-y-2">
                          {PLAYER_ROLES[selectedSlot]?.map(r => (
                            <Button
                              key={r.name}
                              variant="outline"
                              className="w-full justify-start gap-3 p-3"
                              onClick={() => handleRoleSelect(selectedSlot!, r.name)}
                            >
                              <div className="flex-1 text-left">
                                <p className="font-medium">{r.name}</p>
                                <p className="text-xs text-muted-foreground">{r.desc}</p>
                                <p className="text-[10px] text-muted-foreground/70 mt-1">
                                  Key: {r.keyAttributes.join(', ')}
                                </p>
                              </div>
                            </Button>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Squad List for Drag/Drop */}
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Available Players
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-64">
                <div className="space-y-2">
                  {players
                    .filter(p => formationData.slots.includes(p.position))
                    .slice(0, 20)
                    .map(player => (
                      <div
                        key={player.id}
                        className="flex items-center gap-3 p-2 rounded-lg hover:bg-accent/50 transition-colors cursor-grab"
                        draggable
                      >
                        <Badge variant="outline" className={cn('text-xs', getPositionColor(player.position))}>
                          {player.position}
                        </Badge>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">{player.firstName} {player.lastName}</p>
                          <p className="text-xs text-muted-foreground">{getAge(player.dateOfBirth)} yrs • Overall: {getOverall(player)}</p>
                        </div>
                        <Badge variant="secondary">Ovr {getOverall(player)}</Badge>
                      </div>
                    ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}

function getOverall(player: any): number {
  const attrs = player.attributes;
  if (!attrs) return 60;
  const technical = (attrs.passing + attrs.dribbling + attrs.firstTouch + attrs.technique + attrs.crossing + attrs.finishing + attrs.heading + attrs.longShots + attrs.marking + attrs.tackling) / 10;
  const mental = (attrs.decisions + attrs.positioning + attrs.anticipation + attrs.vision + attrs.composure + attrs.concentration + attrs.determination + attrs.flair + attrs.leadership + attrs.offTheBall + attrs.teamwork + attrs.workRate + attrs.aggression + attrs.bravery) / 14;
  const physical = (attrs.pace + attrs.acceleration + attrs.agility + attrs.balance + attrs.jumpingReach + attrs.naturalFitness + attrs.stamina + attrs.strength) / 8;
  return Math.round((technical + mental + physical) / 3);
}