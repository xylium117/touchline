'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { Search, Filter, UserPlus, Briefcase, Gavel, Clock, Euro, TrendingUp, Eye, ArrowRight, Shield, Star, Ban } from 'lucide-react';
import { useGameStore } from '@/store';
import { formatCurrency, formatDate, getAge, getPositionColor } from '@/lib/formatters';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/Tabs';
import { ScrollArea } from '@/components/ui/ScrollArea';
import { Input } from '@/components/ui/Input';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuLabel } from '@/components/ui/DropdownMenu';
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/Dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import { cn } from '@/lib/utils';

const TRANSFER_STATUS = [
  { id: 'scouting', name: 'Scouting', color: 'bg-blue-500' },
  { id: 'negotiating', name: 'Negotiating', color: 'bg-yellow-500' },
  { id: 'agreed', name: 'Agreed', color: 'bg-green-500' },
  { id: 'completed', name: 'Completed', color: 'bg-purple-500' },
  { id: 'rejected', name: 'Rejected', color: 'bg-red-500' },
];

const generateTransferTargets = () => [
  { id: 't1', name: 'Jude Bellingham', age: 21, position: 'CM', nation: 'England', club: 'Real Madrid', value: 120000000, wage: 350000, overall: 90, contract: '2029', status: 'scouting', scouted: 80 },
  { id: 't2', name: 'Pedri', age: 21, position: 'CM', nation: 'Spain', club: 'Barcelona', value: 100000000, wage: 300000, overall: 89, contract: '2026', status: 'scouting', scouted: 75 },
  { id: 't3', name: 'Jamal Musiala', age: 21, position: 'CAM', nation: 'Germany', club: 'Bayern Munich', value: 110000000, wage: 320000, overall: 88, contract: '2026', status: 'negotiating', scouted: 90 },
  { id: 't4', name: 'Florian Wirtz', age: 21, position: 'CAM', nation: 'Germany', club: 'Leverkusen', value: 90000000, wage: 250000, overall: 87, contract: '2027', status: 'scouting', scouted: 65 },
  { id: 't5', name: 'Bukayo Saka', age: 22, position: 'RW', nation: 'England', club: 'Arsenal', value: 120000000, wage: 280000, overall: 88, contract: '2027', status: 'agreed', scouted: 95 },
  { id: 't6', name: 'Vinicius Jr', age: 23, position: 'LW', nation: 'Brazil', club: 'Real Madrid', value: 150000000, wage: 400000, overall: 91, contract: '2027', status: 'scouting', scouted: 50 },
  { id: 't7', name: 'Erling Haaland', age: 23, position: 'ST', nation: 'Norway', club: 'Man City', value: 180000000, wage: 500000, overall: 93, contract: '2028', status: 'rejected', scouted: 100 },
  { id: 't8', name: 'Kylian Mbappe', age: 24, position: 'ST', nation: 'France', club: 'PSG', value: 180000000, wage: 600000, overall: 92, contract: '2024', status: 'scouting', scouted: 40 },
];

const generateShortlist = () => [
  { id: 's1', name: 'Martin Odegaard', age: 25, position: 'CAM', nation: 'Norway', club: 'Arsenal', value: 80000000, wage: 220000, overall: 87, status: 'monitoring', priority: 'high' },
  { id: 's2', name: 'Declan Rice', age: 24, position: 'CDM', nation: 'England', club: 'Arsenal', value: 100000000, wage: 250000, overall: 86, status: 'monitoring', priority: 'high' },
  { id: 's3', name: 'William Saliba', age: 22, position: 'CB', nation: 'France', club: 'Arsenal', value: 70000000, wage: 180000, overall: 84, status: 'interested', priority: 'medium' },
];

const generateOffers = () => [
  { id: 'o1', player: 'Bukayo Saka', club: 'Arsenal', type: 'Transfer', fee: 120000000, wage: 280000, status: 'agreed', expiry: '2024-08-31' },
  { id: 'o2', player: 'Jamal Musiala', club: 'Bayern Munich', type: 'Transfer', fee: 110000000, wage: 320000, status: 'negotiating', expiry: '2024-09-15' },
];

const generateHistory = () => [
  { id: 'h1', player: 'Declan Rice', from: 'West Ham', to: 'Arsenal', fee: 105000000, type: 'Transfer', date: '2023-07-15', status: 'completed' },
  { id: 'h2', player: 'Kai Havertz', from: 'Chelsea', to: 'Arsenal', fee: 65000000, type: 'Transfer', date: '2023-06-28', status: 'completed' },
  { id: 'h3', player: 'Jurrien Timber', from: 'Ajax', to: 'Arsenal', fee: 38000000, type: 'Transfer', date: '2023-07-14', status: 'completed' },
];

export default function TransfersPage() {
  const { club, _hasHydrated, isLoadingDatabase } = useGameStore();
  const [mounted, setMounted] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState('targets');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [positionFilter, setPositionFilter] = React.useState('all');
  const [selectedPlayer, setSelectedPlayer] = React.useState<any>(null);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || !_hasHydrated || isLoadingDatabase || !club) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <motion.div className="h-12 w-12 rounded-full border-4 border-primary border-t-transparent" animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }} />
          <p className="text-muted-foreground">Loading transfers...</p>
        </div>
      </div>
    );
  }

  const targets = generateTransferTargets();
  const shortlist = generateShortlist();
  const offers = generateOffers();
  const history = generateHistory();

  const filteredTargets = targets.filter(t => {
    if (searchQuery && !t.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    if (positionFilter !== 'all' && t.position !== positionFilter) return false;
    return true;
  });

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
          <h1 className="font-display text-3xl font-bold tracking-tight">Transfers</h1>
          <p className="text-muted-foreground mt-1">{club.name} - Transfer Market</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-3 px-4 py-2 bg-primary/10 rounded-lg">
            <Euro className="h-5 w-5 text-primary" />
            <div>
              <p className="text-xs text-muted-foreground">Transfer Budget</p>
              <p className="font-bold">{formatCurrency(club.finances?.transferBudget || 150000000)}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 px-4 py-2 bg-green-500/10 rounded-lg">
            <Shield className="h-5 w-5 text-green-500" />
            <div>
              <p className="text-xs text-muted-foreground">Wage Budget</p>
              <p className="font-bold text-green-400">{formatCurrency(club.finances?.wageBudget || 5000000)}/wk</p>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Tabs */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1 }}
        className="glass-card"
      >
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4 p-1">
            <TabsTrigger value="targets">
              <UserPlus className="h-4 w-4 mr-2" />
              Targets
            </TabsTrigger>
            <TabsTrigger value="shortlist">
              <Star className="h-4 w-4 mr-2" />
              Shortlist
            </TabsTrigger>
            <TabsTrigger value="offers">
              <Gavel className="h-4 w-4 mr-2" />
              Offers
            </TabsTrigger>
            <TabsTrigger value="history">
              <Briefcase className="h-4 w-4 mr-2" />
              History
            </TabsTrigger>
          </TabsList>

          {/* Targets Tab */}
          <TabsContent value="targets" className="pt-4">
            <div className="flex gap-4 mb-4">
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
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>Filter by Position</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => setPositionFilter('all')}>All Positions</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  {['GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST'].map(pos => (
                    <DropdownMenuItem key={pos} onClick={() => setPositionFilter(pos)}>{pos}</DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
              <Button variant="outline" className="flex items-center gap-2">
                <Filter className="h-4 w-4" />
                More Filters
              </Button>
            </div>

            <ScrollArea className="h-[600px]">
              <div className="space-y-3">
                {filteredTargets.map((player, index) => (
                  <motion.div
                    key={player.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3, delay: index * 0.05 }}
                    className="glass p-4 flex items-center justify-between gap-4 hover:bg-accent/30 transition-colors"
                  >
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-lg flex-shrink-0">
                        {player.name.split(' ').pop()?.[0]}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-medium truncate">{player.name}</p>
                          <Badge variant="outline" className={cn('text-xs', getPositionColor(player.position))}>
                            {player.position}
                          </Badge>
                          <Badge variant="secondary" className="text-xs">{player.overall}</Badge>
                          <span className="text-xs text-muted-foreground">{player.nation}</span>
                        </div>
                        <div className="flex items-center gap-3 mt-1 text-sm text-muted-foreground">
                          <span>{player.age} yrs</span>
                          <span>•</span>
                          <span>{player.club}</span>
                          <span>•</span>
                          <span>Contract: {player.contract}</span>
                        </div>
                        <div className="flex items-center gap-3 mt-2">
                          <div className="flex items-center gap-1 text-xs text-blue-400">
                            <Eye className="h-3 w-3" />
                            <span>Scouted: {player.scouted}%</span>
                          </div>
                          <Badge variant="outline" className={TRANSFER_STATUS.find(s => s.id === player.status)?.color.replace('bg-', 'text-') + ' bg-' + TRANSFER_STATUS.find(s => s.id === player.status)?.color.replace('bg-', '') + '/20'}>
                            {TRANSFER_STATUS.find(s => s.id === player.status)?.name}
                          </Badge>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 flex-shrink-0">
                      <div className="text-right hidden sm:block">
                        <p className="font-bold">{formatCurrency(player.value)}</p>
                        <p className="text-xs text-muted-foreground">{formatCurrency(player.wage)}/wk</p>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <ArrowRight className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuLabel>{player.name}</DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => setSelectedPlayer(player)}>
                            <Eye className="h-4 w-4 mr-2" />
                            Scout Report
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setSelectedPlayer({...player, action: 'offer'})}>
                            <Euro className="h-4 w-4 mr-2" />
                            Make Offer
                          </DropdownMenuItem>
                          <DropdownMenuItem>
                            <Star className="h-4 w-4 mr-2" />
                            Add to Shortlist
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem>
                            <Ban className="h-4 w-4 mr-2" />
                            Remove from Targets
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </motion.div>
                ))}
              </div>
            </ScrollArea>
          </TabsContent>

          {/* Shortlist Tab */}
          <TabsContent value="shortlist" className="pt-4">
            <ScrollArea className="h-[600px]">
              <div className="space-y-3">
                {shortlist.map((player, index) => (
                  <motion.div
                    key={player.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3, delay: index * 0.05 }}
                    className="glass p-4 flex items-center justify-between gap-4 hover:bg-accent/30 transition-colors"
                  >
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-lg flex-shrink-0">
                        {player.name.split(' ').pop()?.[0]}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-medium truncate">{player.name}</p>
                          <Badge variant="outline" className={cn('text-xs', getPositionColor(player.position))}>
                            {player.position}
                          </Badge>
                          <Badge variant="secondary" className="text-xs">{player.overall}</Badge>
                          <span className="text-xs text-muted-foreground">{player.nation}</span>
                        </div>
                        <div className="flex items-center gap-3 mt-1 text-sm text-muted-foreground">
                          <span>{player.age} yrs</span>
                          <span>•</span>
                          <span>{player.club}</span>
                        </div>
                        <div className="flex items-center gap-3 mt-2">
                          <Badge variant="outline" className={player.priority === 'high' ? 'text-red-400 bg-red-500/20' : 'text-yellow-400 bg-yellow-500/20'}>
                            Priority: {player.priority}
                          </Badge>
                          <Badge variant="outline" className={player.status === 'interested' ? 'text-green-400 bg-green-500/20' : 'text-blue-400 bg-blue-500/20'}>
                            {player.status}
                          </Badge>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 flex-shrink-0">
                      <div className="text-right hidden sm:block">
                        <p className="font-bold">{formatCurrency(player.value)}</p>
                        <p className="text-xs text-muted-foreground">{formatCurrency(player.wage)}/wk</p>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <ArrowRight className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem>Move to Targets</DropdownMenuItem>
                          <DropdownMenuItem>Make Offer</DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem className="text-destructive">Remove from Shortlist</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </motion.div>
                ))}
              </div>
            </ScrollArea>
          </TabsContent>

          {/* Offers Tab */}
          <TabsContent value="offers" className="pt-4">
            <ScrollArea className="h-[600px]">
              <div className="space-y-3">
                {offers.map((offer, index) => (
                  <motion.div
                    key={offer.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: index * 0.05 }}
                    className="glass p-4 hover:bg-accent/30 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4 flex-1 min-w-0">
                        <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-lg flex-shrink-0">
                          {offer.player.split(' ').pop()?.[0]}
                        </div>
                        <div>
                          <p className="font-medium">{offer.player}</p>
                          <p className="text-sm text-muted-foreground">{offer.club} • {offer.type}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4 flex-shrink-0">
                        <div className="text-right">
                          <p className="font-bold">{formatCurrency(offer.fee)}</p>
                          <p className="text-xs text-muted-foreground">{formatCurrency(offer.wage)}/wk</p>
                        </div>
                        <Badge variant="outline" className={offer.status === 'agreed' ? 'text-green-400 bg-green-500/20' : 'text-yellow-400 bg-yellow-500/20'}>
                          {offer.status}
                        </Badge>
                        <Badge variant="secondary" className="text-xs">Expires: {offer.expiry}</Badge>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <ArrowRight className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem>View Details</DropdownMenuItem>
                            <DropdownMenuItem>Renegotiate</DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-destructive">Withdraw Offer</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </ScrollArea>
          </TabsContent>

          {/* History Tab */}
          <TabsContent value="history" className="pt-4">
            <ScrollArea className="h-[600px]">
              <div className="space-y-3">
                {history.map((transfer, index) => (
                  <motion.div
                    key={transfer.id}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3, delay: index * 0.05 }}
                    className="glass p-4 flex items-center justify-between gap-4 hover:bg-accent/30 transition-colors"
                  >
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-lg flex-shrink-0">
                        {transfer.player.split(' ').pop()?.[0]}
                      </div>
                      <div>
                        <p className="font-medium">{transfer.player}</p>
                        <p className="text-sm text-muted-foreground">{transfer.from} → {transfer.to} • {formatDate(transfer.date)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 flex-shrink-0">
                      <div className="text-right">
                        <p className="font-bold">{formatCurrency(transfer.fee)}</p>
                        <p className="text-xs text-muted-foreground">{transfer.type}</p>
                      </div>
                      <Badge variant="outline" className="text-green-400 bg-green-500/20">
                        {transfer.status}
                      </Badge>
                    </div>
                  </motion.div>
                ))}
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </motion.div>

      {/* Scout Report Dialog */}
      <Dialog open={!!selectedPlayer} onOpenChange={open => !open && setSelectedPlayer(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle>Scout Report: {selectedPlayer?.name}</DialogTitle>
            <DialogDescription>
              {selectedPlayer?.club} • {selectedPlayer?.age} yrs • {selectedPlayer?.position} • {selectedPlayer?.nation}
            </DialogDescription>
          </DialogHeader>
          <div className="p-4 space-y-4">
            <div className="flex items-center justify-between p-3 bg-card/50 rounded-lg">
              <div>
                <p className="text-sm text-muted-foreground">Scouted</p>
                <p className="font-bold text-lg text-blue-400">{selectedPlayer?.scouted}%</p>
              </div>
              <div className="text-right">
                <p className="text-sm text-muted-foreground">Value</p>
                <p className="font-bold text-lg">{formatCurrency(selectedPlayer?.value || 0)}</p>
              </div>
              <div className="text-right">
                <p className="text-sm text-muted-foreground">Wage</p>
                <p className="font-bold text-lg">{formatCurrency(selectedPlayer?.wage || 0)}/wk</p>
              </div>
            </div>
            <div className="space-y-2">
              <h4 className="font-medium">Key Attributes</h4>
              <div className="grid grid-cols-3 gap-2">
                {['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical'].map(attr => (
                  <div key={attr} className="bg-card/50 rounded-lg p-3 text-center">
                    <p className="text-xs text-muted-foreground capitalize">{attr}</p>
                    <p className="font-bold text-xl" style={{ color: getAttributeColor(Math.floor(Math.random() * 30) + 70) }}>
                      {Math.floor(Math.random() * 30) + 70}
                    </p>
                  </div>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <h4 className="font-medium">Scout Summary</h4>
              <p className="text-sm text-muted-foreground">
                {selectedPlayer?.name} is a {selectedPlayer?.age}-year-old {selectedPlayer?.position} currently playing for {selectedPlayer?.club}.
                With a contract expiring in {selectedPlayer?.contract}, he represents a {selectedPlayer?.scouted > 80 ? 'high-value' : 'moderate'} target.
                His {selectedPlayer?.overall > 85 ? 'elite' : 'high'} overall rating suggests he would immediately improve the squad.
              </p>
            </div>
            <div className="flex gap-2 pt-4 border-t">
              <Button variant="default" className="flex-1" onClick={() => setSelectedPlayer({...selectedPlayer!, action: 'offer'})}>
                <Euro className="h-4 w-4 mr-2" />
                Make Offer
              </Button>
              <Button variant="outline" className="flex-1">
                <Star className="h-4 w-4 mr-2" />
                Add to Shortlist
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function getAttributeColor(value: number): string {
  if (value >= 18) return '#22c55e';
  if (value >= 15) return '#84cc16';
  if (value >= 12) return '#eab308';
  if (value >= 10) return '#f97316';
  return '#ef4444';
}