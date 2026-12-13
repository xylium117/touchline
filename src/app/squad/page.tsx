'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { Search, Filter, ChevronDown, ChevronUp, User, Trophy, Heart, Activity } from 'lucide-react';
import { useGameStore } from '@/store';
import { formatCurrency, getAge, getContractStatus, getAttributeColor, getPositionBadgeClass, getCountryFlagUrl, getPlayerDisplayName, calculatePlayerMarketValue } from '@/lib/formatters';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuLabel } from '@/components/ui/DropdownMenu';
import { Input } from '@/components/ui/Input';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/Tabs';
import { ScrollArea } from '@/components/ui/ScrollArea';
import { Separator } from '@/components/ui/Separator';
import { PlayerProfileModal } from '@/components/player/PlayerProfileModal';
import { cn } from '@/lib/utils';

const POSITIONS = ['GK', 'CB', 'LB', 'RB', 'LWB', 'RWB', 'CDM', 'CM', 'CAM', 'LM', 'RM', 'LW', 'RW', 'ST', 'CF'];

// Positions the old hattrk mapping produced - a saved squad with these needs refreshing
const LEGACY_POSITIONS = ['DC', 'DR', 'DL', 'DM', 'MC', 'MR', 'ML', 'AM'];

export default function SquadPage() {
  const { players, club, actions, _hasHydrated, isLoadingDatabase } = useGameStore();
  const [mounted, setMounted] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [positionFilter, setPositionFilter] = React.useState<string>('all');
  const [sortConfig, setSortConfig] = React.useState<{ key: string; direction: 'asc' | 'desc' }>({ key: 'overall', direction: 'desc' });
  const [activeTab, setActiveTab] = React.useState('senior');
  const [selectedPlayer, setSelectedPlayer] = React.useState<any | null>(null);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  // Saved careers may hold players converted before the database import (legacy positions,
  // duplicated names, no overall, or missing shortName). Reload the squad so the table reflects the database.
  const playerDataStale = players.some(
    p =>
      LEGACY_POSITIONS.includes(p.position) ||
      (!!p.firstName && p.lastName.startsWith(`${p.firstName} `)) ||
      typeof p.overall !== 'number' ||
      !p.shortName
  );
  const requestedRefresh = React.useRef(false);

  React.useEffect(() => {
    if (!mounted || !club || !playerDataStale || requestedRefresh.current) return;
    requestedRefresh.current = true;
    actions.refreshSquad();
  }, [mounted, club, playerDataStale, actions]);

  if (!mounted || !_hasHydrated || isLoadingDatabase || !club) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <motion.div className="h-12 w-12 rounded-full border-4 border-primary border-t-transparent" animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }} />
          <p className="text-muted-foreground">Loading squad...</p>
        </div>
      </div>
    );
  }

  const handleSort = (key: string) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'desc' ? 'asc' : 'desc'
    }));
  };

  const filteredPlayers = players
    .filter(p => {
      if (activeTab === 'senior' && getAge(p.dateOfBirth) < 21) return false;
      if (activeTab === 'youth' && getAge(p.dateOfBirth) >= 21) return false;
      const fullName = (p.fullName || `${p.firstName} ${p.lastName}`).trim();
      const displayName = getPlayerDisplayName(p);
      if (searchQuery && !displayName.toLowerCase().includes(searchQuery.toLowerCase()) && !fullName.toLowerCase().includes(searchQuery.toLowerCase())) return false;
      if (positionFilter !== 'all' && p.position !== positionFilter) return false;
      return true;
    })
    .sort((a, b) => {
      const key = sortConfig.key;
      let aVal: any;
      let bVal: any;

      if (key === 'name') {
        aVal = getPlayerDisplayName(a).toLowerCase();
        bVal = getPlayerDisplayName(b).toLowerCase();
      } else if (key === 'value') {
        aVal = calculatePlayerMarketValue(a);
        bVal = calculatePlayerMarketValue(b);
      } else if (key === 'wage') {
        aVal = (a as any)[key] || 0;
        bVal = (b as any)[key] || 0;
      } else {
        aVal = (a as any)[key];
        bVal = (b as any)[key];
      }

      if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });

  const getOverall = (player: any) => {
    // Overall comes straight from the database
    if (typeof player.overall === 'number') return player.overall;
    const attrs = player.attributes;
    if (!attrs) return 60;
    const technical = (attrs.passing + attrs.dribbling + attrs.firstTouch + attrs.technique + attrs.crossing + attrs.finishing + attrs.heading + attrs.longShots + attrs.marking + attrs.tackling) / 10;
    const mental = (attrs.decisions + attrs.positioning + attrs.anticipation + attrs.vision + attrs.composure + attrs.concentration + attrs.determination + attrs.flair + attrs.leadership + attrs.offTheBall + attrs.teamwork + attrs.workRate + attrs.aggression + attrs.bravery) / 14;
    const physical = (attrs.pace + attrs.acceleration + attrs.agility + attrs.balance + attrs.jumpingReach + attrs.naturalFitness + attrs.stamina + attrs.strength) / 8;
    return Math.round((technical + mental + physical) / 3);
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
          <h1 className="font-display text-3xl font-bold tracking-tight">Squad</h1>
          <p className="text-muted-foreground mt-1">{club.name} - Senior & Youth Players</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm">
            <User className="h-4 w-4 mr-2" />
            Add Player
          </Button>
          <Button variant="outline" size="sm">
            <Trophy className="h-4 w-4 mr-2" />
            Team Report
          </Button>
        </div>
      </motion.div>

      {/* Glass KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="glass-elevated rounded-xl p-3.5 border border-border/50">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Squad Size</p>
          <p className="text-2xl font-display font-bold font-num mt-0.5">{players.length}</p>
        </div>
        <div className="glass-elevated rounded-xl p-3.5 border border-border/50">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Average OVR</p>
          <p className="text-2xl font-display font-bold font-num mt-0.5">
            {players.length > 0 ? (players.reduce((s, p) => s + getOverall(p), 0) / players.length).toFixed(1) : '0.0'}
          </p>
        </div>
        <div className="glass-elevated rounded-xl p-3.5 border border-border/50">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Total Squad Value</p>
          <p className="text-2xl font-display font-bold font-num mt-0.5">
            {formatCurrency(players.reduce((s, p) => s + calculatePlayerMarketValue(p), 0))}
          </p>
        </div>
        <div className="glass-elevated rounded-xl p-3.5 border border-border/50">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Weekly Wage Bill</p>
          <p className="text-2xl font-display font-bold font-num mt-0.5">
            {formatCurrency(players.reduce((s, p) => s + (p.wage || 0), 0))}<span className="text-xs font-normal text-muted-foreground">/wk</span>
          </p>
        </div>
      </div>

      {/* Filters & Search */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1 }}
        className="glass-card p-4"
      >
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search players..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="flex items-center gap-2">
                <Filter className="h-4 w-4" />
                <span>Position: {positionFilter === 'all' ? 'All' : positionFilter}</span>
                <ChevronDown className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Filter by Position</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setPositionFilter('all')} className={positionFilter === 'all' ? 'bg-accent' : ''}>
                All Positions
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {POSITIONS.map(pos => (
                <DropdownMenuItem key={pos} onClick={() => setPositionFilter(pos)} className={positionFilter === pos ? 'bg-accent' : ''}>
                  {pos}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </motion.div>

      {/* Tabs */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.2 }}
        className="glass-card"
      >
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2 p-1">
            <TabsTrigger value="senior">Senior Squad</TabsTrigger>
            <TabsTrigger value="youth">Youth Squad</TabsTrigger>
          </TabsList>

          <TabsContent value="senior" className="pt-4">
            {filteredPlayers.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <User className="h-12 w-12 mx-auto mb-3 opacity-40" />
                <p className="font-medium">No senior players found matching current filters</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left p-3 font-medium text-muted-foreground">#</th>
                      <th className="text-left p-3 font-medium text-muted-foreground cursor-pointer hover:text-foreground" onClick={() => handleSort('position')}>
                        Pos {sortConfig.key === 'position' && (sortConfig.direction === 'asc' ? <ChevronUp className="h-4 w-4 inline" /> : <ChevronDown className="h-4 w-4 inline" />)}
                      </th>
                      <th className="text-left p-3 font-medium text-muted-foreground cursor-pointer hover:text-foreground" onClick={() => handleSort('name')}>
                        Name {sortConfig.key === 'name' && (sortConfig.direction === 'asc' ? <ChevronUp className="h-4 w-4 inline" /> : <ChevronDown className="h-4 w-4 inline" />)}
                      </th>
                      <th className="text-left p-3 font-medium text-muted-foreground cursor-pointer hover:text-foreground" onClick={() => handleSort('age')}>
                        Age {sortConfig.key === 'age' && (sortConfig.direction === 'asc' ? <ChevronUp className="h-4 w-4 inline" /> : <ChevronDown className="h-4 w-4 inline" />)}
                      </th>
                      <th className="text-center p-3 font-semibold text-foreground cursor-pointer hover:text-primary" onClick={() => handleSort('overall')}>
                        OVR {sortConfig.key === 'overall' && (sortConfig.direction === 'asc' ? <ChevronUp className="h-4 w-4 inline" /> : <ChevronDown className="h-4 w-4 inline" />)}
                      </th>
                      <th className="text-center p-3 font-medium text-muted-foreground cursor-pointer hover:text-foreground" onClick={() => handleSort('value')}>
                        Value {sortConfig.key === 'value' && (sortConfig.direction === 'asc' ? <ChevronUp className="h-4 w-4 inline" /> : <ChevronDown className="h-4 w-4 inline" />)}
                      </th>
                      <th className="text-center p-3 font-medium text-muted-foreground cursor-pointer hover:text-foreground" onClick={() => handleSort('wage')}>
                        Wage {sortConfig.key === 'wage' && (sortConfig.direction === 'asc' ? <ChevronUp className="h-4 w-4 inline" /> : <ChevronDown className="h-4 w-4 inline" />)}
                      </th>
                      <th className="text-left p-3 font-medium text-muted-foreground cursor-pointer hover:text-foreground" onClick={() => handleSort('contract')}>
                        Contract {sortConfig.key === 'contract' && (sortConfig.direction === 'asc' ? <ChevronUp className="h-4 w-4 inline" /> : <ChevronDown className="h-4 w-4 inline" />)}
                      </th>
                      <th className="text-center p-3 font-medium text-muted-foreground">Morale</th>
                      <th className="text-center p-3 font-medium text-muted-foreground">Condition</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPlayers.map((player, index) => {
                      const overall = getOverall(player);
                      const flagUrl = getCountryFlagUrl(player.nationality);

                      return (
                        <tr
                          key={player.id}
                          onClick={() => setSelectedPlayer(player)}
                          className="border-b border-border/50 hover:bg-accent/40 cursor-pointer transition-all group"
                          title="Click to view complete player profile"
                        >
                          <td className="p-3 text-muted-foreground">{index + 1}</td>
                          <td className="p-3">
                            <Badge variant="outline" className={cn('text-xs px-2 py-0.5 border', getPositionBadgeClass(player.position))}>
                              {player.position}
                            </Badge>
                          </td>
                          <td className="p-3 font-medium group-hover:text-primary transition-colors">
                            <div className="flex items-center gap-2">
                              {flagUrl && (
                                <img
                                  src={flagUrl}
                                  alt={player.nationality || ''}
                                  className="h-3 w-4 rounded-[2px] object-cover border border-white/10 shrink-0 inline-block"
                                  loading="lazy"
                                />
                              )}
                              <span>{getPlayerDisplayName(player)}</span>
                            </div>
                          </td>
                          <td className="p-3 text-muted-foreground">{getAge(player.dateOfBirth)}</td>
                          <td className={cn('p-3 text-center font-bold text-base', getAttributeColor(overall))}>
                            {overall}
                          </td>
                          <td className="p-3 text-center text-muted-foreground font-mono">{formatCurrency(calculatePlayerMarketValue(player))}</td>
                          <td className="p-3 text-center text-muted-foreground font-mono">{formatCurrency(player.wage)}/wk</td>
                          <td className="p-3">
                            <span className={cn('text-sm font-medium', getContractStatus(player.contractUntil).includes('Expiring') ? 'text-amber-400' : 'text-emerald-400')}>
                              {getContractStatus(player.contractUntil)}
                            </span>
                          </td>
                          <td className="p-3 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <Heart className={cn('h-3.5 w-3.5', player.morale > 70 ? 'text-rose-400' : player.morale > 40 ? 'text-amber-400' : 'text-gray-400')} />
                              <span className="text-xs text-muted-foreground">{player.morale}</span>
                            </div>
                          </td>
                          <td className="p-3 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <Activity className={cn('h-3.5 w-3.5', player.condition > 70 ? 'text-emerald-400' : player.condition > 40 ? 'text-amber-400' : 'text-rose-400')} />
                              <span className="text-xs text-muted-foreground">{player.condition}%</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </TabsContent>

          <TabsContent value="youth" className="pt-4">
            {filteredPlayers.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <User className="h-12 w-12 mx-auto mb-3 opacity-40" />
                <p className="font-medium">No youth academy players currently matching filters</p>
                <p className="text-xs text-muted-foreground mt-1">Players under 21 are automatically assigned to the youth squad</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left p-3 font-medium text-muted-foreground">#</th>
                      <th className="text-left p-3 font-medium text-muted-foreground cursor-pointer hover:text-foreground" onClick={() => handleSort('position')}>
                        Pos {sortConfig.key === 'position' && (sortConfig.direction === 'asc' ? <ChevronUp className="h-4 w-4 inline" /> : <ChevronDown className="h-4 w-4 inline" />)}
                      </th>
                      <th className="text-left p-3 font-medium text-muted-foreground cursor-pointer hover:text-foreground" onClick={() => handleSort('name')}>
                        Name {sortConfig.key === 'name' && (sortConfig.direction === 'asc' ? <ChevronUp className="h-4 w-4 inline" /> : <ChevronDown className="h-4 w-4 inline" />)}
                      </th>
                      <th className="text-left p-3 font-medium text-muted-foreground cursor-pointer hover:text-foreground" onClick={() => handleSort('age')}>
                        Age {sortConfig.key === 'age' && (sortConfig.direction === 'asc' ? <ChevronUp className="h-4 w-4 inline" /> : <ChevronDown className="h-4 w-4 inline" />)}
                      </th>
                      <th className="text-center p-3 font-semibold text-foreground cursor-pointer hover:text-primary" onClick={() => handleSort('overall')}>
                        OVR {sortConfig.key === 'overall' && (sortConfig.direction === 'asc' ? <ChevronUp className="h-4 w-4 inline" /> : <ChevronDown className="h-4 w-4 inline" />)}
                      </th>
                      <th className="text-center p-3 font-medium text-muted-foreground cursor-pointer hover:text-foreground" onClick={() => handleSort('value')}>
                        Value {sortConfig.key === 'value' && (sortConfig.direction === 'asc' ? <ChevronUp className="h-4 w-4 inline" /> : <ChevronDown className="h-4 w-4 inline" />)}
                      </th>
                      <th className="text-center p-3 font-medium text-muted-foreground cursor-pointer hover:text-foreground" onClick={() => handleSort('wage')}>
                        Wage {sortConfig.key === 'wage' && (sortConfig.direction === 'asc' ? <ChevronUp className="h-4 w-4 inline" /> : <ChevronDown className="h-4 w-4 inline" />)}
                      </th>
                      <th className="text-left p-3 font-medium text-muted-foreground cursor-pointer hover:text-foreground" onClick={() => handleSort('contract')}>
                        Contract {sortConfig.key === 'contract' && (sortConfig.direction === 'asc' ? <ChevronUp className="h-4 w-4 inline" /> : <ChevronDown className="h-4 w-4 inline" />)}
                      </th>
                      <th className="text-center p-3 font-medium text-muted-foreground">Morale</th>
                      <th className="text-center p-3 font-medium text-muted-foreground">Condition</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPlayers.map((player, index) => {
                      const overall = getOverall(player);
                      const flagUrl = getCountryFlagUrl(player.nationality);

                      return (
                        <tr
                          key={player.id}
                          onClick={() => setSelectedPlayer(player)}
                          className="border-b border-border/50 hover:bg-accent/40 cursor-pointer transition-all group"
                          title="Click to view complete player profile"
                        >
                          <td className="p-3 text-muted-foreground">{index + 1}</td>
                          <td className="p-3">
                            <Badge variant="outline" className={cn('text-xs px-2 py-0.5 border', getPositionBadgeClass(player.position))}>
                              {player.position}
                            </Badge>
                          </td>
                          <td className="p-3 font-medium group-hover:text-primary transition-colors">
                            <div className="flex items-center gap-2">
                              {flagUrl && (
                                <img
                                  src={flagUrl}
                                  alt={player.nationality || ''}
                                  className="h-3 w-4 rounded-[2px] object-cover border border-white/10 shrink-0 inline-block"
                                  loading="lazy"
                                />
                              )}
                              <span>{getPlayerDisplayName(player)}</span>
                            </div>
                          </td>
                          <td className="p-3 text-muted-foreground">{getAge(player.dateOfBirth)}</td>
                          <td className={cn('p-3 text-center font-bold text-base', getAttributeColor(overall))}>
                            {overall}
                          </td>
                          <td className="p-3 text-center text-muted-foreground font-mono">{formatCurrency(calculatePlayerMarketValue(player))}</td>
                          <td className="p-3 text-center text-muted-foreground font-mono">{formatCurrency(player.wage)}/wk</td>
                          <td className="p-3">
                            <span className={cn('text-sm font-medium', getContractStatus(player.contractUntil).includes('Expiring') ? 'text-amber-400' : 'text-emerald-400')}>
                              {getContractStatus(player.contractUntil)}
                            </span>
                          </td>
                          <td className="p-3 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <Heart className={cn('h-3.5 w-3.5', player.morale > 70 ? 'text-rose-400' : player.morale > 40 ? 'text-amber-400' : 'text-gray-400')} />
                              <span className="text-xs text-muted-foreground">{player.morale}</span>
                            </div>
                          </td>
                          <td className="p-3 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <Activity className={cn('h-3.5 w-3.5', player.condition > 70 ? 'text-emerald-400' : player.condition > 40 ? 'text-amber-400' : 'text-rose-400')} />
                              <span className="text-xs text-muted-foreground">{player.condition}%</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </motion.div>

      {/* Comprehensive Player Profile Modal */}
      <PlayerProfileModal
        player={selectedPlayer}
        club={club}
        isOpen={!!selectedPlayer}
        onClose={() => setSelectedPlayer(null)}
      />
    </div>
  );
}