'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { Search, Filter, UserPlus, Briefcase, GraduationCap, HeartPulse, Dumbbell, Clipboard, Shield, Star, Settings, UserCog, Trash2 } from 'lucide-react';
import { useGameStore } from '@/store';
import { formatCurrency, getAge, getContractStatus } from '@/lib/formatters';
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

const STAFF_ROLES = [
  { id: 'assistant', name: 'Assistant Manager', icon: UserCog, color: 'bg-blue-500' },
  { id: 'coach', name: 'First Team Coach', icon: GraduationCap, color: 'bg-green-500' },
  { id: 'gk_coach', name: 'Goalkeeping Coach', icon: Shield, color: 'bg-yellow-500' },
  { id: 'fitness', name: 'Fitness Coach', icon: Dumbbell, color: 'bg-red-500' },
  { id: 'medical', name: 'Head of Medical', icon: HeartPulse, color: 'bg-pink-500' },
  { id: 'scout', name: 'Chief Scout', icon: Star, color: 'bg-purple-500' },
  { id: 'data', name: 'Data Analyst', icon: Clipboard, color: 'bg-indigo-500' },
  { id: 'youth', name: 'Youth Team Manager', icon: GraduationCap, color: 'bg-orange-500' },
];

const generateCurrentStaff = () => [
  { id: 'st1', name: 'Steve Round', age: 52, role: 'assistant', nationality: 'England', attributes: { tactical: 16, manManagement: 15, judgingAbility: 14, judgingPotential: 13 }, contract: { expires: '2025', wage: 25000 }, status: 'permanent' },
  { id: 'st2', name: 'Albert Stuivenberg', age: 51, role: 'coach', nationality: 'Netherlands', attributes: { tactical: 15, attacking: 16, defending: 14, ballControl: 15 }, contract: { expires: '2025', wage: 20000 }, status: 'permanent' },
  { id: 'st3', name: 'Inaki Cana', age: 45, role: 'gk_coach', nationality: 'Spain', attributes: { gkShotStopping: 16, gkHandling: 15, gkAerial: 14, gkDistribution: 14 }, contract: { expires: '2026', wage: 18000 }, status: 'permanent' },
  { id: 'st4', name: 'Tommy Walsh', age: 38, role: 'fitness', nationality: 'Ireland', attributes: { fitness: 15, conditioning: 16, injuryPrevention: 14 }, contract: { expires: '2025', wage: 15000 }, status: 'permanent' },
  { id: 'st5', name: 'Dr. Gary O\'Driscoll', age: 50, role: 'medical', nationality: 'England', attributes: { sportsMedicine: 16, physiotherapy: 15, rehabilitation: 14 }, contract: { expires: '2026', wage: 22000 }, status: 'permanent' },
  { id: 'st6', name: 'Jason Ayto', age: 48, role: 'scout', nationality: 'England', attributes: { judgingAbility: 15, judgingPotential: 16, dataAnalysis: 14, negotiation: 13 }, contract: { expires: '2025', wage: 18000 }, status: 'permanent' },
  { id: 'st7', name: 'Andrea Berta', age: 42, role: 'data', nationality: 'Italy', attributes: { dataAnalysis: 17, tactical: 15, oppositionAnalysis: 16 }, contract: { expires: '2026', wage: 20000 }, status: 'permanent' },
  { id: 'st8', name: 'Jack Wilshere', age: 31, role: 'youth', nationality: 'England', attributes: { tactical: 13, manManagement: 14, judgingPotential: 16, workingWithYoungsters: 17 }, contract: { expires: '2025', wage: 12000 }, status: 'permanent' },
];

const generateAvailableStaff = () => [
  { id: 'av1', name: 'Mikel Arteta', age: 41, role: 'assistant', nationality: 'Spain', attributes: { tactical: 18, manManagement: 17, judgingAbility: 16, judgingPotential: 17 }, reputation: 8500, wageDemand: 40000, interested: true },
  { id: 'av2', name: 'Thierry Henry', age: 46, role: 'coach', nationality: 'France', attributes: { attacking: 18, tactical: 15, manManagement: 16, ballControl: 17 }, reputation: 9000, wageDemand: 35000, interested: true },
  { id: 'av3', name: 'Jens Lehmann', age: 54, role: 'gk_coach', nationality: 'Germany', attributes: { gkShotStopping: 17, gkHandling: 16, gkAerial: 17, gkDistribution: 15 }, reputation: 8200, wageDemand: 25000, interested: false },
  { id: 'av4', name: 'Raymond Verheijen', age: 53, role: 'fitness', nationality: 'Netherlands', attributes: { fitness: 18, conditioning: 17, injuryPrevention: 18 }, reputation: 8800, wageDemand: 30000, interested: true },
];

const generateVacancies = () => [
  { id: 'vac1', role: 'Set Piece Coach', type: 'New Position', priority: 'high', description: 'Specialist in attacking and defensive set pieces' },
  { id: 'vac2', role: 'Mental Performance Coach', type: 'New Position', priority: 'medium', description: 'Sports psychology and player wellbeing' },
];

export default function StaffPage() {
  const { club, _hasHydrated, isLoadingDatabase } = useGameStore();
  const [mounted, setMounted] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState('current');
  const [selectedStaff, setSelectedStaff] = React.useState<any>(null);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || !_hasHydrated || isLoadingDatabase || !club) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <motion.div className="h-12 w-12 rounded-full border-4 border-primary border-t-transparent" animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }} />
          <p className="text-muted-foreground">Loading staff...</p>
        </div>
      </div>
    );
  }

  const currentStaff = generateCurrentStaff();
  const availableStaff = generateAvailableStaff();
  const vacancies = generateVacancies();

  const getRoleData = (roleId: string) => STAFF_ROLES.find(r => r.id === roleId) || STAFF_ROLES[0];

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
          <h1 className="font-display text-3xl font-bold tracking-tight">Staff</h1>
          <p className="text-muted-foreground mt-1">{club.name} - Coaching & Support Staff</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm">
            <UserPlus className="h-4 w-4 mr-2" />
            Hire Staff
          </Button>
          <Button variant="outline" size="sm">
            <Settings className="h-4 w-4 mr-2" />
            Responsibilities
          </Button>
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
          <TabsList className="grid w-full grid-cols-3 p-1">
            <TabsTrigger value="current">
              <Briefcase className="h-4 w-4 mr-2" />
              Current Staff
            </TabsTrigger>
            <TabsTrigger value="search">
              <Search className="h-4 w-4 mr-2" />
              Search Staff
            </TabsTrigger>
            <TabsTrigger value="vacancies">
              <UserPlus className="h-4 w-4 mr-2" />
              Vacancies
            </TabsTrigger>
          </TabsList>

          {/* Current Staff */}
          <TabsContent value="current" className="pt-4">
            <ScrollArea className="h-[600px]">
              <div className="space-y-3">
                {currentStaff.map((staff, index) => {
                  const roleData = getRoleData(staff.role);
                  const Icon = roleData.icon;
                  const avgAttr = Object.values(staff.attributes).reduce((a, b) => a + b, 0) / Object.values(staff.attributes).length;

                  return (
                    <motion.div
                      key={staff.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.3, delay: index * 0.05 }}
                      className="glass p-4 flex items-center justify-between gap-4 hover:bg-accent/30 transition-colors"
                    >
                      <div className="flex items-center gap-4 flex-1 min-w-0">
                        <div className={cn('w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0', roleData.color.replace('bg-', 'bg-') + '/20')}>
                          <Icon className={cn('h-6 w-6', roleData.color.replace('bg-', 'text-'))} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-medium truncate">{staff.name}</p>
                            <Badge variant="outline" className={cn('text-xs', roleData.color.replace('bg-', 'text-') + ' bg-' + roleData.color.replace('bg-', '') + '/20')}>
                              {roleData.name}
                            </Badge>
                            <span className="text-xs text-muted-foreground">{staff.nationality}</span>
                          </div>
                          <div className="flex items-center gap-3 mt-1 text-sm text-muted-foreground">
                            <span>{staff.age} yrs</span>
                            <span>•</span>
                            <span>{getContractStatus(staff.contract.expires)}</span>
                            <span>•</span>
                            <span>{formatCurrency(staff.contract.wage)}/wk</span>
                          </div>
                          <div className="flex items-center gap-2 mt-2">
                            <div className="flex items-center gap-1 text-xs text-green-400">
                              <Star className="h-3 w-3" />
                              <span>Rating: {avgAttr.toFixed(1)}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-4 flex-shrink-0">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <Settings className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>{staff.name}</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => setSelectedStaff(staff)}>
                              <Icon className={cn('h-4 w-4 mr-2', roleData.color.replace('bg-', 'text-'))} />
                              View Profile
                            </DropdownMenuItem>
                            <DropdownMenuItem>
                              <Clipboard className="h-4 w-4 mr-2" />
                              Responsibilities
                            </DropdownMenuItem>
                            <DropdownMenuItem>
                              <Settings className="h-4 w-4 mr-2" />
                              Edit Contract
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-destructive" onClick={() => setSelectedStaff({...staff, action: 'sack'})}>
                              <Trash2 className="h-4 w-4 mr-2" />
                              Sack Staff
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </ScrollArea>
          </TabsContent>

          {/* Search Staff */}
          <TabsContent value="search" className="pt-4">
            <div className="flex gap-4 mb-4">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Search staff..." className="pl-10" />
              </div>
              <Select>
                <SelectTrigger className="w-[200px]">
                  <SelectValue placeholder="Role" />
                </SelectTrigger>
                <SelectContent>
                  {STAFF_ROLES.map(role => (
                    <SelectItem key={role.id} value={role.id}>{role.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select>
                <SelectTrigger className="w-[200px]">
                  <SelectValue placeholder="Max Wage" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="50000">€50k/week</SelectItem>
                  <SelectItem value="30000">€30k/week</SelectItem>
                  <SelectItem value="20000">€20k/week</SelectItem>
                  <SelectItem value="15000">€15k/week</SelectItem>
                  <SelectItem value="10000">€10k/week</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <ScrollArea className="h-[600px]">
              <div className="space-y-3">
                {availableStaff.map((staff, index) => {
                  const roleData = getRoleData(staff.role);
                  const Icon = roleData.icon;
                  const avgAttr = Object.values(staff.attributes).reduce((a, b) => a + b, 0) / Object.values(staff.attributes).length;

                  return (
                    <motion.div
                      key={staff.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.3, delay: index * 0.05 }}
                      className="glass p-4 flex items-center justify-between gap-4 hover:bg-accent/30 transition-colors"
                    >
                      <div className="flex items-center gap-4 flex-1 min-w-0">
                        <div className={cn('w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0', roleData.color.replace('bg-', 'bg-') + '/20')}>
                          <Icon className={cn('h-6 w-6', roleData.color.replace('bg-', 'text-'))} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-medium truncate">{staff.name}</p>
                            <Badge variant="outline" className={cn('text-xs', roleData.color.replace('bg-', 'text-') + ' bg-' + roleData.color.replace('bg-', '') + '/20')}>
                              {roleData.name}
                            </Badge>
                            <span className="text-xs text-muted-foreground">{staff.nationality}</span>
                            {staff.interested && <Badge variant="default" className="text-xs">Interested</Badge>}
                          </div>
                          <div className="flex items-center gap-3 mt-1 text-sm text-muted-foreground">
                            <span>{staff.age} yrs</span>
                            <span>•</span>
                            <span>Reputation: {staff.reputation.toLocaleString()}</span>
                          </div>
                          <div className="flex items-center gap-2 mt-2">
                            <div className="flex items-center gap-1 text-xs text-green-400">
                              <Star className="h-3 w-3" />
                              <span>Rating: {avgAttr.toFixed(1)}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-4 flex-shrink-0">
                        <div className="text-right hidden sm:block">
                          <p className="font-bold">{formatCurrency(staff.wageDemand)}/wk</p>
                          <p className="text-xs text-muted-foreground">Wage Demand</p>
                        </div>
                        <Button
                          variant={staff.interested ? 'default' : 'outline'}
                          size="sm"
                          className="whitespace-nowrap"
                        >
                          {staff.interested ? 'Negotiate' : 'Enquire'}
                        </Button>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </ScrollArea>
          </TabsContent>

          {/* Vacancies */}
          <TabsContent value="vacancies" className="pt-4">
            <div className="space-y-4">
              {vacancies.map((vacancy, index) => (
                <motion.div
                  key={vacancy.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: index * 0.1 }}
                  className="glass p-6"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="font-medium text-lg">{vacancy.role}</h3>
                        <Badge variant={vacancy.priority === 'high' ? 'destructive' : 'default'}>
                          {vacancy.priority} priority
                        </Badge>
                        <Badge variant="outline">{vacancy.type}</Badge>
                      </div>
                      <p className="text-muted-foreground">{vacancy.description}</p>
                    </div>
                    <Button variant="default">
                      <UserPlus className="h-4 w-4 mr-2" />
                      Advertise Role
                    </Button>
                  </div>
                </motion.div>
              ))}

              {/* Add New Vacancy */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.3 }}
                className="glass p-6 border-2 border-dashed border-border"
              >
                <div className="flex items-center justify-center flex-col gap-4">
                  <UserPlus className="h-12 w-12 text-muted-foreground/50" />
                  <div className="text-center">
                    <h3 className="font-medium">Create New Vacancy</h3>
                    <p className="text-sm text-muted-foreground mt-1">Add a new role to your backroom staff</p>
                  </div>
                  <Button variant="outline">
                    <UserPlus className="h-4 w-4 mr-2" />
                    Create Vacancy
                  </Button>
                </div>
              </motion.div>
            </div>
          </TabsContent>
        </Tabs>
      </motion.div>

      {/* Staff Profile Dialog */}
      <Dialog open={!!selectedStaff} onOpenChange={open => !open && setSelectedStaff(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle>{selectedStaff?.name}</DialogTitle>
            <DialogDescription>
              {getRoleData(selectedStaff?.role || 'assistant').name} • {selectedStaff?.age} yrs • {selectedStaff?.nationality}
            </DialogDescription>
          </DialogHeader>
          <div className="p-4 space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-card/50 rounded-lg p-4 text-center">
                <p className="text-sm text-muted-foreground">Contract</p>
                <p className="font-bold">{getContractStatus(selectedStaff?.contract?.expires || '2025')}</p>
              </div>
              <div className="bg-card/50 rounded-lg p-4 text-center">
                <p className="text-sm text-muted-foreground">Wage</p>
                <p className="font-bold">{formatCurrency(selectedStaff?.contract?.wage || 0)}/wk</p>
              </div>
              <div className="bg-card/50 rounded-lg p-4 text-center">
                <p className="text-sm text-muted-foreground">Status</p>
                <p className="font-bold capitalize">{selectedStaff?.status || 'permanent'}</p>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="font-medium">Attributes</h4>
              <div className="grid grid-cols-2 gap-3">
                {Object.entries(selectedStaff?.attributes || {}).map(([key, value]: [string, unknown]) => {
                    const numValue = typeof value === 'number' ? value : 0;
                    return (
                      <div key={key} className="bg-card/50 rounded-lg p-3">
                        <p className="text-xs text-muted-foreground capitalize">{key.replace(/([A-Z])/g, ' $1')}</p>
                        <div className="flex items-center justify-between mt-1">
                          <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden mr-2">
                            <div className="h-full bg-primary rounded-full" style={{ width: `${numValue / 20 * 100}%` }} />
                          </div>
                          <span className="font-bold text-sm w-8 text-right" style={{ color: getAttributeColor(numValue) }}>{numValue}</span>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>

            <div className="flex gap-2 pt-4 border-t">
              <Button variant="default" className="flex-1">
                <Clipboard className="h-4 w-4 mr-2" />
                Responsibilities
              </Button>
              <Button variant="outline" className="flex-1">
                <Settings className="h-4 w-4 mr-2" />
                Edit Contract
              </Button>
              {selectedStaff?.action === 'sack' && (
                <Button variant="destructive" className="flex-1">
                  <Trash2 className="h-4 w-4 mr-2" />
                  Confirm Sack
                </Button>
              )}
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