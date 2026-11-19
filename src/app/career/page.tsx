'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { Trophy, Award, TrendingUp, History, Database, Download, Upload, RotateCcw, Settings, Flag, Target, Star, Calendar, User, Save, Trash2, ArrowRight } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useGameStore } from '@/store';
import { formatCurrency, formatDate } from '@/lib/formatters';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/Tabs';
import { ScrollArea } from '@/components/ui/ScrollArea';
import { Separator } from '@/components/ui/Separator';
import { cn } from '@/lib/utils';

const generateSeasonHistory = () => [
  { season: '2024/25', league: 'Premier League', position: 1, played: 38, won: 28, drawn: 6, lost: 4, gf: 89, ga: 28, gd: 61, pts: 90, ucl: true, uel: false, uecl: false, cups: ['FA Cup: Winners', 'Carabao Cup: Runners-up'], europe: 'UCL: Quarter-finals' },
  { season: '2023/24', league: 'Premier League', position: 2, played: 38, won: 26, drawn: 8, lost: 4, gf: 85, ga: 32, gd: 53, pts: 86, ucl: true, uel: false, uecl: false, cups: ['FA Cup: Semi-finals', 'Carabao Cup: Winners'], europe: 'UCL: Round of 16' },
  { season: '2022/23', league: 'Premier League', position: 5, played: 38, won: 20, drawn: 9, lost: 9, gf: 72, ga: 45, gd: 27, pts: 69, ucl: false, uel: true, uecl: false, cups: ['FA Cup: Quarter-finals', 'Carabao Cup: Round of 16'], europe: 'UEL: Semi-finals' },
  { season: '2021/22', league: 'Premier League', position: 8, played: 38, won: 16, drawn: 10, lost: 12, gf: 61, ga: 52, gd: 9, pts: 58, ucl: false, uel: false, uecl: true, cups: ['FA Cup: Round of 16', 'Carabao Cup: Quarter-finals'], europe: 'UECL: Winners' },
  { season: '2020/21', league: 'Premier League', position: 12, played: 38, won: 13, drawn: 11, lost: 14, gf: 55, ga: 58, gd: -3, pts: 50, ucl: false, uel: false, uecl: false, cups: ['FA Cup: Round of 32', 'Carabao Cup: Round of 16'], europe: 'None' },
];

const generateManagerProfile = () => ({
  name: 'John Smith',
  age: 42,
  nationality: 'England',
  preferredFormation: '4-3-3',
  playingStyle: 'Possession-based',
  badges: ['UEFA Pro License', 'UEFA A License', 'UEFA B License'],
  reputation: 8500,
  honors: [
    { name: 'Premier League', count: 1, seasons: ['2024/25'] },
    { name: 'FA Cup', count: 1, seasons: ['2024/25'] },
    { name: 'Carabao Cup', count: 1, seasons: ['2023/24'] },
    { name: 'UECL', count: 1, seasons: ['2021/22'] },
    { name: 'Manager of the Month', count: 8, seasons: [] },
  ],
  careerHistory: [
    { club: 'Arsenal', role: 'First Team Coach', from: '2018', to: '2020' },
    { club: 'Arsenal', role: 'Manager', from: '2020', to: 'Present' },
  ],
});

const generateStats = () => ({
  overall: { played: 190, won: 103, drawn: 44, lost: 43, winPct: 54.2, gf: 362, ga: 215, gd: 147 },
  home: { played: 95, won: 62, drawn: 21, lost: 12, winPct: 65.3 },
  away: { played: 95, won: 41, drawn: 23, lost: 31, winPct: 43.2 },
  vsTop6: { played: 50, won: 22, drawn: 14, lost: 14, winPct: 44.0 },
  vsBottom6: { played: 45, won: 35, drawn: 7, lost: 3, winPct: 77.8 },
  trophies: 4,
  promotions: 0,
  relegations: 0,
});

export default function CareerPage() {
  const { club, managerProfile, _hasHydrated, isLoadingDatabase, saveSlots, currentSaveSlot, actions } = useGameStore();
  const router = useRouter();
  const [mounted, setMounted] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState('overview');

  React.useEffect(() => {
    setMounted(true);
  }, []);

  // Redirect to setup if no career exists
  React.useEffect(() => {
    if (mounted && _hasHydrated && !isLoadingDatabase && !club) {
      router.push('/career/setup');
    }
  }, [mounted, _hasHydrated, isLoadingDatabase, club, router]);

  if (!mounted || !_hasHydrated || isLoadingDatabase) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <motion.div className="h-12 w-12 rounded-full border-4 border-primary border-t-transparent" animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }} />
          <p className="text-muted-foreground">Loading career...</p>
        </div>
      </div>
    );
  }

  // If no club, show empty state with option to create career
  if (!club) {
    return (
      <div className="space-y-6 animate-fade-in">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center py-12"
        >
          <Database className="h-16 w-16 mx-auto mb-4 text-muted-foreground/50" />
          <h1 className="font-display text-3xl font-bold tracking-tight">No Career Started</h1>
          <p className="text-muted-foreground mt-2 max-w-md mx-auto">
            You haven't started a managerial career yet. Create your manager profile, choose a club, and begin your journey.
          </p>
          <Button
            variant="default"
            size="lg"
            className="mt-6"
            onClick={() => router.push('/career/setup')}
          >
            <ArrowRight className="h-4 w-4 mr-2" />
            Start New Career
          </Button>
        </motion.div>
      </div>
    );
  }

  const profile = generateManagerProfile();
  const seasonHistory = generateSeasonHistory();
  const stats = generateStats();
  const currentSeason = seasonHistory[0];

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
          <h1 className="font-display text-3xl font-bold tracking-tight">Career</h1>
          <p className="text-muted-foreground mt-1">{club.name} - Manager Career Overview</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm">
            <Download className="h-4 w-4 mr-2" />
            Export Career
          </Button>
          <Button variant="outline" size="sm">
            <Upload className="h-4 w-4 mr-2" />
            Import Save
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
          <TabsList className="grid w-full grid-cols-4 p-1">
            <TabsTrigger value="overview">
              <Target className="h-4 w-4 mr-2" />
              Overview
            </TabsTrigger>
            <TabsTrigger value="history">
              <History className="h-4 w-4 mr-2" />
              History
            </TabsTrigger>
            <TabsTrigger value="stats">
              <TrendingUp className="h-4 w-4 mr-2" />
              Statistics
            </TabsTrigger>
            <TabsTrigger value="saves">
              <Database className="h-4 w-4 mr-2" />
              Saves
            </TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="pt-4">
            <div className="grid gap-6 lg:grid-cols-3">
              {/* Manager Profile */}
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5 }}
                className="lg:col-span-1 space-y-6"
              >
                <Card className="glass-card">
                  <CardHeader className="text-center">
                    <div className="w-24 h-24 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-3xl mx-auto mb-4">
                      {profile.name.split(' ').map(n => n[0]).join('')}
                    </div>
                    <CardTitle className="text-xl">{profile.name}</CardTitle>
                    <p className="text-muted-foreground">{profile.age} yrs • {profile.nationality}</p>
                    <div className="flex items-center justify-center gap-2 mt-2">
                      <Badge variant="outline" className="text-green-400 bg-green-500/20">
                        {profile.reputation.toLocaleString()} Rep
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="p-3 bg-card/50 rounded-lg">
                      <p className="text-xs text-muted-foreground mb-1">Preferred Formation</p>
                      <p className="font-bold text-lg">{profile.preferredFormation}</p>
                    </div>
                    <div className="p-3 bg-card/50 rounded-lg">
                      <p className="text-xs text-muted-foreground mb-1">Playing Style</p>
                      <p className="font-medium">{profile.playingStyle}</p>
                    </div>
                    <div className="p-3 bg-card/50 rounded-lg">
                      <p className="text-xs text-muted-foreground mb-1">Badges</p>
                      <div className="flex flex-wrap gap-1">
                        {profile.badges.map((badge, i) => (
                          <Badge key={i} variant="secondary" className="text-xs">{badge}</Badge>
                        ))}
                      </div>
                    </div>
                    <div className="p-3 bg-card/50 rounded-lg">
                      <p className="text-xs text-muted-foreground mb-1">Honours</p>
                      <div className="space-y-1">
                        {profile.honors.map((honor, i) => (
                          <div key={i} className="flex items-center justify-between text-sm">
                            <span>{honor.name}</span>
                            <Badge variant="outline" className="text-yellow-400 bg-yellow-500/20">{honor.count}x</Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Current Season Summary */}
                <Card className="glass-card">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Calendar className="h-5 w-5" />
                      Current Season
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="p-3 bg-card/50 rounded-lg text-center">
                        <p className="text-3xl font-bold text-primary">{currentSeason.position}</p>
                        <p className="text-xs text-muted-foreground">League Position</p>
                      </div>
                      <div className="p-3 bg-card/50 rounded-lg text-center">
                        <p className="text-3xl font-bold text-green-400">{currentSeason.pts}</p>
                        <p className="text-xs text-muted-foreground">Points</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="p-3 bg-card/50 rounded-lg text-center">
                        <p className="text-xl font-bold">{currentSeason.won}</p>
                        <p className="text-xs text-muted-foreground">Won</p>
                      </div>
                      <div className="p-3 bg-card/50 rounded-lg text-center">
                        <p className="text-xl font-bold">{currentSeason.drawn}</p>
                        <p className="text-xs text-muted-foreground">Drawn</p>
                      </div>
                      <div className="p-3 bg-card/50 rounded-lg text-center">
                        <p className="text-xl font-bold">{currentSeason.lost}</p>
                        <p className="text-xs text-muted-foreground">Lost</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="p-3 bg-card/50 rounded-lg text-center">
                        <p className="text-xl font-bold">{currentSeason.gf}</p>
                        <p className="text-xs text-muted-foreground">Goals For</p>
                      </div>
                      <div className="p-3 bg-card/50 rounded-lg text-center">
                        <p className="text-xl font-bold">{currentSeason.ga}</p>
                        <p className="text-xs text-muted-foreground">Goals Against</p>
                      </div>
                      <div className="p-3 bg-card/50 rounded-lg text-center">
                        <p className="text-xl font-bold text-green-400">+{currentSeason.gd}</p>
                        <p className="text-xs text-muted-foreground">Goal Diff</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>

              {/* Career Stats & Achievements */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.1 }}
                className="lg:col-span-2 space-y-6"
              >
                {/* Career Record */}
                <Card className="glass-card">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Trophy className="h-5 w-5" />
                      Career Record
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-4 gap-4">
                      <div className="p-4 bg-card/50 rounded-lg text-center">
                        <p className="text-3xl font-bold text-primary">{stats.overall.played}</p>
                        <p className="text-xs text-muted-foreground">Matches</p>
                      </div>
                      <div className="p-4 bg-card/50 rounded-lg text-center">
                        <p className="text-3xl font-bold text-green-400">{stats.overall.won}</p>
                        <p className="text-xs text-muted-foreground">Wins</p>
                      </div>
                      <div className="p-4 bg-card/50 rounded-lg text-center">
                        <p className="text-3xl font-bold text-yellow-400">{stats.overall.drawn}</p>
                        <p className="text-xs text-muted-foreground">Draws</p>
                      </div>
                      <div className="p-4 bg-card/50 rounded-lg text-center">
                        <p className="text-3xl font-bold text-red-400">{stats.overall.lost}</p>
                        <p className="text-xs text-muted-foreground">Losses</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-4 gap-4 mt-4">
                      <div className="p-4 bg-card/50 rounded-lg text-center">
                        <p className="text-2xl font-bold">{stats.overall.winPct}%</p>
                        <p className="text-xs text-muted-foreground">Win %</p>
                      </div>
                      <div className="p-4 bg-card/50 rounded-lg text-center">
                        <p className="text-2xl font-bold">{stats.overall.gf}</p>
                        <p className="text-xs text-muted-foreground">Goals For</p>
                      </div>
                      <div className="p-4 bg-card/50 rounded-lg text-center">
                        <p className="text-2xl font-bold">{stats.overall.ga}</p>
                        <p className="text-xs text-muted-foreground">Goals Against</p>
                      </div>
                      <div className="p-4 bg-card/50 rounded-lg text-center">
                        <p className="text-2xl font-bold text-green-400">+{stats.overall.gd}</p>
                        <p className="text-xs text-muted-foreground">Goal Diff</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Home/Away Split */}
                <Card className="glass-card">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Target className="h-5 w-5" />
                      Home & Away Form
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-6">
                      <div className="p-4 bg-green-500/10 rounded-lg">
                        <h4 className="font-medium text-green-400 mb-3 flex items-center gap-2">
                          <Flag className="h-4 w-4" />
                          Home Record
                        </h4>
                        <div className="grid grid-cols-4 gap-2 text-sm">
                          <span>Played: <span className="font-bold">{stats.home.played}</span></span>
                          <span>Won: <span className="font-bold text-green-400">{stats.home.won}</span></span>
                          <span>Drawn: <span className="font-bold text-yellow-400">{stats.home.drawn}</span></span>
                          <span>Lost: <span className="font-bold text-red-400">{stats.home.lost}</span></span>
                          <span className="col-span-4">Win %: <span className="font-bold text-green-400">{stats.home.winPct}%</span></span>
                        </div>
                      </div>
                      <div className="p-4 bg-blue-500/10 rounded-lg">
                        <h4 className="font-medium text-blue-400 mb-3 flex items-center gap-2">
                          <Flag className="h-4 w-4" />
                          Away Record
                        </h4>
                        <div className="grid grid-cols-4 gap-2 text-sm">
                          <span>Played: <span className="font-bold">{stats.away.played}</span></span>
                          <span>Won: <span className="font-bold text-green-400">{stats.away.won}</span></span>
                          <span>Drawn: <span className="font-bold text-yellow-400">{stats.away.drawn}</span></span>
                          <span>Lost: <span className="font-bold text-red-400">{stats.away.lost}</span></span>
                          <span className="col-span-4">Win %: <span className="font-bold text-blue-400">{stats.away.winPct}%</span></span>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* vs Top/Bottom Teams */}
                <Card className="glass-card">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Star className="h-5 w-5" />
                      Performance vs Opposition
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-6">
                      <div className="p-4 bg-purple-500/10 rounded-lg">
                        <h4 className="font-medium text-purple-400 mb-3">vs Top 6</h4>
                        <div className="grid grid-cols-4 gap-2 text-sm">
                          <span>Played: <span className="font-bold">{stats.vsTop6.played}</span></span>
                          <span>Won: <span className="font-bold text-green-400">{stats.vsTop6.won}</span></span>
                          <span>Drawn: <span className="font-bold text-yellow-400">{stats.vsTop6.drawn}</span></span>
                          <span>Lost: <span className="font-bold text-red-400">{stats.vsTop6.lost}</span></span>
                          <span className="col-span-4">Win %: <span className="font-bold text-purple-400">{stats.vsTop6.winPct}%</span></span>
                        </div>
                      </div>
                      <div className="p-4 bg-orange-500/10 rounded-lg">
                        <h4 className="font-medium text-orange-400 mb-3">vs Bottom 6</h4>
                        <div className="grid grid-cols-4 gap-2 text-sm">
                          <span>Played: <span className="font-bold">{stats.vsBottom6.played}</span></span>
                          <span>Won: <span className="font-bold text-green-400">{stats.vsBottom6.won}</span></span>
                          <span>Drawn: <span className="font-bold text-yellow-400">{stats.vsBottom6.drawn}</span></span>
                          <span>Lost: <span className="font-bold text-red-400">{stats.vsBottom6.lost}</span></span>
                          <span className="col-span-4">Win %: <span className="font-bold text-orange-400">{stats.vsBottom6.winPct}%</span></span>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Trophies */}
                <Card className="glass-card">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Award className="h-5 w-5" />
                      Trophy Cabinet
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-3">
                      {profile.honors.map((honor, i) => (
                        <Badge key={i} variant="outline" className="text-yellow-400 bg-yellow-500/20 border-yellow-500/30 px-4 py-2">
                          <div className="flex items-center gap-1">
                            <Trophy className="h-3 w-3" />
                            <span>{honor.name} × {honor.count}</span>
                          </div>
                          {honor.seasons.length > 0 && (
                            <div className="text-[10px] text-muted-foreground mt-1">
                              {honor.seasons.join(', ')}
                            </div>
                          )}
                        </Badge>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            </div>
          </TabsContent>

          {/* History Tab */}
          <TabsContent value="history" className="pt-4">
            <ScrollArea className="h-[600px]">
              <div className="space-y-4">
                {seasonHistory.map((season, index) => (
                  <motion.div
                    key={season.season}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: index * 0.05 }}
                    className="glass p-4 hover:bg-accent/30 transition-colors"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                      <div className="flex items-center gap-4 min-w-[200px]">
                        <div className="w-16 h-16 rounded-xl bg-primary/20 flex items-center justify-center text-primary font-bold text-xl">
                          {season.season.split('/')[2] || season.season.slice(-2)}
                        </div>
                        <div>
                          <p className="font-medium">{season.season}</p>
                          <p className="text-sm text-muted-foreground">{season.league}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-6 lg:gap-8 flex-1 justify-center">
                        <div className="text-center">
                          <p className="text-2xl font-bold text-primary">{season.position}</p>
                          <p className="text-xs text-muted-foreground">Position</p>
                        </div>
                        <div className="text-center">
                          <p className="text-2xl font-bold text-green-400">{season.pts}</p>
                          <p className="text-xs text-muted-foreground">Points</p>
                        </div>
                        <div className="text-center">
                          <p className="text-2xl font-bold">{season.won}-{season.drawn}-{season.lost}</p>
                          <p className="text-xs text-muted-foreground">W-D-L</p>
                        </div>
                        <div className="text-center">
                          <p className="text-2xl font-bold">{season.gf}:{season.ga}</p>
                          <p className="text-xs text-muted-foreground">GF:GA</p>
                        </div>
                        <div className="text-center">
                          <p className="text-2xl font-bold text-green-400">+{season.gd}</p>
                          <p className="text-xs text-muted-foreground">GD</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        {season.ucl && <Badge variant="outline" className="text-blue-400 bg-blue-500/20">UCL</Badge>}
                        {season.uel && <Badge variant="outline" className="text-yellow-400 bg-yellow-500/20">UEL</Badge>}
                        {season.uecl && <Badge variant="outline" className="text-green-400 bg-green-500/20">UECL</Badge>}
                      </div>
                    </div>
                    <div className="mt-3 pt-3 border-t border-border/50">
                      <div className="flex flex-wrap gap-2 text-sm text-muted-foreground">
                        <span>Cups: {season.cups.join(' • ')}</span>
                        <span className="mx-2">•</span>
                        <span>Europe: {season.europe}</span>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </ScrollArea>
          </TabsContent>

          {/* Stats Tab - Charts would go here */}
          <TabsContent value="stats" className="pt-4">
            <div className="grid gap-6 lg:grid-cols-2">
              <Card className="glass-card">
                <CardHeader>
                  <CardTitle>Season Progression</CardTitle>
                </CardHeader>
                <CardContent className="h-96">
                  <div className="text-center text-muted-foreground h-full flex items-center justify-center">
                    <TrendingUp className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>Chart: League position over seasons</p>
                    <p className="text-sm">(Recharts integration needed)</p>
                  </div>
                </CardContent>
              </Card>
              <Card className="glass-card">
                <CardHeader>
                  <CardTitle>Win Rate Trend</CardTitle>
                </CardHeader>
                <CardContent className="h-96">
                  <div className="text-center text-muted-foreground h-full flex items-center justify-center">
                    <TrendingUp className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>Chart: Win percentage over seasons</p>
                    <p className="text-sm">(Recharts integration needed)</p>
                  </div>
                </CardContent>
              </Card>
              <Card className="glass-card">
                <CardHeader>
                  <CardTitle>Goals For/Against</CardTitle>
                </CardHeader>
                <CardContent className="h-96">
                  <div className="text-center text-muted-foreground h-full flex items-center justify-center">
                    <Target className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>Chart: Goals scored vs conceded</p>
                    <p className="text-sm">(Recharts integration needed)</p>
                  </div>
                </CardContent>
              </Card>
              <Card className="glass-card">
                <CardHeader>
                  <CardTitle>Squad Value Evolution</CardTitle>
                </CardHeader>
                <CardContent className="h-96">
                  <div className="text-center text-muted-foreground h-full flex items-center justify-center">
                    <TrendingUp className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>Chart: Squad market value over time</p>
                    <p className="text-sm">(Recharts integration needed)</p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Saves Tab */}
          <TabsContent value="saves" className="pt-4">
            <div className="space-y-4">
              <Card className="glass-card">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <Database className="h-5 w-5" />
                      Career Saves
                    </CardTitle>
                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="sm" onClick={() => actions.saveToSlot(0, 'Manual Save', false)}>
                        <Save className="h-4 w-4 mr-2" />
                        Quick Save
                      </Button>
                      <Button variant="outline" size="sm" onClick={actions.exportSave}>
                        <Download className="h-4 w-4 mr-2" />
                        Export
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {saveSlots.map((save, index) => (
                    <motion.div
                      key={save.index}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.3, delay: index * 0.05 }}
                      className={cn(
                        'glass p-4 flex items-center justify-between gap-4 hover:bg-accent/30 transition-colors',
                        currentSaveSlot === save.index && 'ring-2 ring-primary/50'
                      )}
                    >
                      <div className="flex items-center gap-4 flex-1 min-w-0">
                        <div className="w-12 h-12 rounded-lg bg-primary/20 flex items-center justify-center text-primary font-bold">
                          {save.index + 1}
                        </div>
                        <div>
                          <p className="font-medium">{save.name || `Slot ${save.index + 1}`}</p>
                          <p className="text-sm text-muted-foreground">
                            {save.date ? formatDate(save.date) : 'Empty'}
                            {save.season && ` • Season ${save.season}`}
                            {save.playtime && ` • ${Math.floor(save.playtime / 60)}h ${save.playtime % 60}m`}
                            {save.isAutoSave && <Badge variant="secondary" className="ml-2 text-xs">Auto-save</Badge>}
                            {currentSaveSlot === save.index && <Badge variant="outline" className="ml-2 text-xs text-primary">Current</Badge>}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => actions.loadFromSlot(save.index)}
                          disabled={!save.data}
                        >
                          Load
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => actions.saveToSlot(save.index, save.name, false)}
                        >
                          <Save className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive"
                          onClick={() => actions.deleteSlot(save.index)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </motion.div>
                  ))}
                </CardContent>
              </Card>

              <Card className="glass-card border-2 border-dashed border-border">
                <CardContent className="py-8 text-center">
                  <Database className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
                  <h3 className="font-medium mb-2">Create New Save</h3>
                  <p className="text-sm text-muted-foreground mb-4">Start a new career or create a manual save point</p>
                  <div className="flex justify-center gap-2">
                    <Button variant="default" asChild>
                      <a href="/career/setup">
                        <RotateCcw className="h-4 w-4 mr-2" />
                        New Career
                      </a>
                    </Button>
                    <Button variant="outline" onClick={() => actions.saveToSlot(0, 'Manual Save', false)}>
                      <Save className="h-4 w-4 mr-2" />
                      Save Current
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </motion.div>
    </div>
  );
}