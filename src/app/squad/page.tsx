'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import {
  Search,
  Filter,
  ChevronDown,
  ChevronUp,
  User,
  Users,
  Trophy,
  Heart,
  Activity,
  Wallet,
  TrendingUp,
  Sparkles,
} from 'lucide-react';
import { useGameStore } from '@/store';
import {
  formatCurrency,
  getAge,
  getContractStatus,
  getAttributeColor,
  getPositionBadgeClass,
  getCountryFlagUrl,
  getPlayerDisplayName,
  calculatePlayerMarketValue,
} from '@/lib/formatters';
import { Badge } from '@/components/ui/Badge';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/DropdownMenu';
import { Input } from '@/components/ui/Input';
import { PlayerProfileModal } from '@/components/player/PlayerProfileModal';
import { ClubLogo } from '@/components/club/ClubLogo';
import {
  ClubPageHero,
  GlassMetricTile,
  GlassPanel,
  GlassTabBar,
  ClubButton,
  GlassEmptyState,
} from '@/components/ui/TouchlineShell';
import { cn } from '@/lib/utils';

const POSITIONS = ['GK', 'CB', 'LB', 'RB', 'LWB', 'RWB', 'CDM', 'CM', 'CAM', 'LM', 'RM', 'LW', 'RW', 'ST', 'CF'];
const LEGACY_POSITIONS = ['DC', 'DR', 'DL', 'DM', 'MC', 'MR', 'ML', 'AM'];

export default function SquadPage() {
  const { players, club, actions, _hasHydrated, isLoadingDatabase } = useGameStore();
  const [mounted, setMounted] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [positionFilter, setPositionFilter] = React.useState<string>('all');
  const [sortConfig, setSortConfig] = React.useState<{ key: string; direction: 'asc' | 'desc' }>({
    key: 'overall',
    direction: 'desc',
  });
  const [activeTab, setActiveTab] = React.useState<'senior' | 'youth'>('senior');
  const [selectedPlayer, setSelectedPlayer] = React.useState<any | null>(null);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const playerDataStale = players.some(
    (p) =>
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
          <motion.div
            className="h-12 w-12 rounded-full border-4 border-t-transparent"
            style={{ borderColor: 'var(--club-primary)', borderTopColor: 'transparent' }}
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          />
          <p className="text-sm text-muted-foreground font-medium">Loading Squad Hub...</p>
        </div>
      </div>
    );
  }

  const handleSort = (key: string) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'desc' ? 'asc' : 'desc',
    }));
  };

  const getOverall = (player: any) => {
    if (typeof player.overall === 'number') return player.overall;
    const attrs = player.attributes;
    if (!attrs) return 60;
    const technical =
      (attrs.passing +
        attrs.dribbling +
        attrs.firstTouch +
        attrs.technique +
        attrs.crossing +
        attrs.finishing +
        attrs.heading +
        attrs.longShots +
        attrs.marking +
        attrs.tackling) /
      10;
    const mental =
      (attrs.decisions +
        attrs.positioning +
        attrs.anticipation +
        attrs.vision +
        attrs.composure +
        attrs.concentration +
        attrs.determination +
        attrs.flair +
        attrs.leadership +
        attrs.offTheBall +
        attrs.teamwork +
        attrs.workRate +
        attrs.aggression +
        attrs.bravery) /
      14;
    const physical =
      (attrs.pace +
        attrs.acceleration +
        attrs.agility +
        attrs.balance +
        attrs.jumpingReach +
        attrs.naturalFitness +
        attrs.stamina +
        attrs.strength) /
      8;
    return Math.round((technical + mental + physical) / 3);
  };

  const seniorCount = players.filter((p) => getAge(p.dateOfBirth) >= 21).length;
  const youthCount = players.filter((p) => getAge(p.dateOfBirth) < 21).length;

  const filteredPlayers = players
    .filter((p) => {
      if (activeTab === 'senior' && getAge(p.dateOfBirth) < 21) return false;
      if (activeTab === 'youth' && getAge(p.dateOfBirth) >= 21) return false;
      const fullName = (p.fullName || `${p.firstName} ${p.lastName}`).trim();
      const displayName = getPlayerDisplayName(p);
      if (
        searchQuery &&
        !displayName.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !fullName.toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        return false;
      }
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
      } else if (key === 'age') {
        aVal = getAge(a.dateOfBirth);
        bVal = getAge(b.dateOfBirth);
      } else if (key === 'overall') {
        aVal = getOverall(a);
        bVal = getOverall(b);
      } else {
        aVal = (a as any)[key] ?? 0;
        bVal = (b as any)[key] ?? 0;
      }

      if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });

  const avgOvr =
    players.length > 0
      ? (players.reduce((s, p) => s + getOverall(p), 0) / players.length).toFixed(1)
      : '0.0';
  const totalValue = players.reduce((s, p) => s + calculatePlayerMarketValue(p), 0);
  const totalWage = players.reduce((s, p) => s + (p.wage || 0), 0);

  return (
    <div className="space-y-6">
      <ClubPageHero
        eyebrow="Squad Management"
        title={`${club.name} Squad`}
        subtitle={`${seniorCount} Senior First-Team • ${youthCount} Academy & U21 Prospects`}
        leading={
          <ClubLogo
            uniqueId={club.uniqueId}
            shortName={club.shortName}
            name={club.name}
            colors={club.colors}
            className="h-14 w-14 rounded-2xl bg-white p-1.5 shadow-lg"
            textClassName="text-lg"
          />
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <GlassTabBar
              layoutId="squad-tab-pill"
              active={activeTab}
              onChange={setActiveTab}
              tabs={[
                { id: 'senior', label: 'Senior Squad', badge: seniorCount },
                { id: 'youth', label: 'Youth Academy', badge: youthCount },
              ]}
            />
          </div>
        }
      />

      {/* Glass KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <GlassMetricTile
          label="Registered Players"
          value={players.length}
          subtext={`${seniorCount} senior / ${youthCount} U21`}
          icon={<Users className="h-5 w-5" />}
          delay={0.04}
        />
        <GlassMetricTile
          label="Average OVR"
          value={avgOvr}
          subtext="Overall squad rating"
          icon={<Trophy className="h-5 w-5" />}
          delay={0.08}
        />
        <GlassMetricTile
          label="Total Valuation"
          value={formatCurrency(totalValue)}
          subtext="Estimated market value"
          icon={<TrendingUp className="h-5 w-5" />}
          delay={0.12}
        />
        <GlassMetricTile
          label="Weekly Wage Bill"
          value={
            <>
              {formatCurrency(totalWage)}
              <span className="text-xs font-normal text-muted-foreground">/wk</span>
            </>
          }
          subtext="Committed player salaries"
          icon={<Wallet className="h-5 w-5" />}
          delay={0.16}
        />
      </div>

      {/* Filter Bar & Roster Table */}
      <GlassPanel
        title={activeTab === 'senior' ? 'First-Team Roster' : 'Youth Academy Roster'}
        subtitle="Click any player row to open the full scouting & attribute dossier"
        icon={<Sparkles className="h-4 w-4" />}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-56">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Search players..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9 rounded-xl bg-white/5 border-white/10 text-xs"
              />
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <ClubButton variant="glass" size="sm">
                  <Filter className="h-3.5 w-3.5" />
                  <span>{positionFilter === 'all' ? 'All Positions' : positionFilter}</span>
                  <ChevronDown className="h-3.5 w-3.5" />
                </ClubButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="glass-popover border-white/15">
                <DropdownMenuLabel>Filter by Position</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setPositionFilter('all')}>
                  All Positions
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {POSITIONS.map((pos) => (
                  <DropdownMenuItem key={pos} onClick={() => setPositionFilter(pos)}>
                    {pos}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        }
        contentClassName="p-0"
      >
        {filteredPlayers.length === 0 ? (
          <div className="p-6">
            <GlassEmptyState
              icon={<User className="h-6 w-6" />}
              title={`No ${activeTab} players match your filters`}
              description={
                activeTab === 'youth'
                  ? 'Players under 21 are automatically listed in the Youth Academy.'
                  : 'Try clearing the search query or selecting All Positions.'
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.02] text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="text-left py-3 px-4 font-semibold">#</th>
                  <th
                    className="text-left py-3 px-4 font-semibold cursor-pointer hover:text-foreground"
                    onClick={() => handleSort('position')}
                  >
                    Pos{' '}
                    {sortConfig.key === 'position' &&
                      (sortConfig.direction === 'asc' ? (
                        <ChevronUp className="h-3.5 w-3.5 inline" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 inline" />
                      ))}
                  </th>
                  <th
                    className="text-left py-3 px-4 font-semibold cursor-pointer hover:text-foreground"
                    onClick={() => handleSort('name')}
                  >
                    Player{' '}
                    {sortConfig.key === 'name' &&
                      (sortConfig.direction === 'asc' ? (
                        <ChevronUp className="h-3.5 w-3.5 inline" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 inline" />
                      ))}
                  </th>
                  <th
                    className="text-left py-3 px-4 font-semibold cursor-pointer hover:text-foreground"
                    onClick={() => handleSort('age')}
                  >
                    Age{' '}
                    {sortConfig.key === 'age' &&
                      (sortConfig.direction === 'asc' ? (
                        <ChevronUp className="h-3.5 w-3.5 inline" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 inline" />
                      ))}
                  </th>
                  <th
                    className="text-center py-3 px-4 font-semibold text-foreground cursor-pointer"
                    onClick={() => handleSort('overall')}
                  >
                    OVR{' '}
                    {sortConfig.key === 'overall' &&
                      (sortConfig.direction === 'asc' ? (
                        <ChevronUp className="h-3.5 w-3.5 inline" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 inline" />
                      ))}
                  </th>
                  <th
                    className="text-right py-3 px-4 font-semibold cursor-pointer hover:text-foreground"
                    onClick={() => handleSort('value')}
                  >
                    Value
                  </th>
                  <th
                    className="text-right py-3 px-4 font-semibold cursor-pointer hover:text-foreground"
                    onClick={() => handleSort('wage')}
                  >
                    Wage
                  </th>
                  <th className="text-left py-3 px-4 font-semibold">Contract</th>
                  <th className="text-center py-3 px-4 font-semibold">Morale</th>
                  <th className="text-center py-3 px-4 font-semibold">Condition</th>
                </tr>
              </thead>
              <tbody>
                {filteredPlayers.map((player, index) => {
                  const overall = getOverall(player);
                  const flagUrl = getCountryFlagUrl(player.nationality);
                  const contractLabel = getContractStatus(player.contractUntil);

                  return (
                    <tr
                      key={player.id}
                      onClick={() => setSelectedPlayer(player)}
                      className="border-b border-white/[0.06] hover:bg-white/[0.04] cursor-pointer transition-colors group"
                    >
                      <td className="py-3 px-4 text-xs text-muted-foreground font-num">
                        {index + 1}
                      </td>
                      <td className="py-3 px-4">
                        <Badge
                          variant="outline"
                          className={cn(
                            'text-[11px] px-2 py-0.5 border font-semibold',
                            getPositionBadgeClass(player.position)
                          )}
                        >
                          {player.position}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 font-medium">
                        <div className="flex items-center gap-2.5">
                          {flagUrl && (
                            <img
                              src={flagUrl}
                              alt={player.nationality || ''}
                              className="h-3 w-4 rounded-[2px] object-cover border border-white/10 shrink-0"
                              loading="lazy"
                            />
                          )}
                          <span className="group-hover:text-white transition-colors">
                            {getPlayerDisplayName(player)}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-muted-foreground font-num">
                        {getAge(player.dateOfBirth)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={cn(
                            'inline-flex h-7 w-9 items-center justify-center rounded-lg font-display font-bold text-sm font-num bg-white/5 border border-white/10',
                            getAttributeColor(overall)
                          )}
                        >
                          {overall}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right text-muted-foreground font-num text-xs">
                        {formatCurrency(calculatePlayerMarketValue(player))}
                      </td>
                      <td className="py-3 px-4 text-right text-muted-foreground font-num text-xs">
                        {formatCurrency(player.wage)}/wk
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={cn(
                            'text-xs font-medium',
                            contractLabel.includes('Expiring')
                              ? 'text-amber-400'
                              : 'text-emerald-400'
                          )}
                        >
                          {contractLabel}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="inline-flex items-center gap-1 font-num text-xs">
                          <Heart
                            className={cn(
                              'h-3.5 w-3.5',
                              player.morale > 70
                                ? 'text-rose-400'
                                : player.morale > 40
                                  ? 'text-amber-400'
                                  : 'text-muted-foreground'
                            )}
                          />
                          <span>{player.morale}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="inline-flex items-center gap-1 font-num text-xs">
                          <Activity
                            className={cn(
                              'h-3.5 w-3.5',
                              player.condition > 70
                                ? 'text-emerald-400'
                                : player.condition > 40
                                  ? 'text-amber-400'
                                  : 'text-rose-400'
                            )}
                          />
                          <span>{player.condition}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </GlassPanel>

      <PlayerProfileModal
        player={selectedPlayer}
        club={club}
        isOpen={!!selectedPlayer}
        onClose={() => setSelectedPlayer(null)}
      />
    </div>
  );
}
