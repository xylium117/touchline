'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { Calendar, Trophy, Target } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { useGameStore } from '@/store';
import { formatDate } from '@/lib/formatters';

interface NextFixtureCardProps {
  club: any;
  fixture: any;
}

export function NextFixtureCard({ club, fixture }: NextFixtureCardProps) {
  return (
    <Card className="glass-hover relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-r from-primary/5 to-transparent" />
      <CardHeader className="relative flex flex-row items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/20 text-primary">
            <Calendar className="h-4 w-4" />
          </div>
          <CardTitle>Next Fixture</CardTitle>
        </div>
        {fixture && <Badge variant="info">{fixture.competitionId}</Badge>}
      </CardHeader>
      <CardContent className="relative">
        {fixture ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center justify-between"
          >
            <div className="flex flex-col items-end pr-6 text-right">
              <p className="font-medium">{fixture.homeTeamId === club.id ? club.name : 'Opponent'}</p>
              <p className="text-xs text-muted-foreground">HOME</p>
            </div>
            <div className="flex flex-col items-center gap-2 px-6">
              <motion.div
                className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary font-display font-bold text-xl"
                animate={{ scale: [1, 1.05, 1] }}
                transition={{ duration: 2, repeat: Infinity }}
              >
                vs
              </motion.div>
              <div className="text-center">
                <p className="text-xs text-muted-foreground uppercase tracking-wider">{formatDate(fixture.date).split(' ')[1]}</p>
                <p className="font-display font-bold text-2xl">{formatDate(fixture.date).split(' ')[0]}</p>
                <p className="text-sm text-muted-foreground">{new Date(fixture.date).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</p>
              </div>
            </div>
            <div className="flex flex-col items-start pl-6 text-left">
              <p className="font-medium">{fixture.awayTeamId === club.id ? club.name : 'Opponent'}</p>
              <p className="text-xs text-muted-foreground">AWAY</p>
            </div>
          </motion.div>
        ) : (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Calendar className="h-12 w-12 text-muted-foreground/50 mb-4" />
            <h3 className="font-semibold text-lg mb-2">No upcoming fixtures</h3>
            <p className="text-muted-foreground">Check back later for scheduled matches</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface LastResultCardProps {
  club: any;
  result: any;
}

export function LastResultCard({ club, result }: LastResultCardProps) {
  const isHome = result.homeTeamId === club.id;
  const ourScore = isHome ? result.homeScore : result.awayScore;
  const theirScore = isHome ? result.awayScore : result.homeScore;
  const resultChar = ourScore! > theirScore! ? 'W' : ourScore === theirScore ? 'D' : 'L';
  const resultVariant = resultChar === 'W' ? 'success' : resultChar === 'D' ? 'warning' : 'destructive';

  return (
    <Card className="glass-hover">
      <CardHeader className="flex flex-row items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-success/20 text-success">
            <Trophy className="h-4 w-4" />
          </div>
          <CardTitle>Last Result</CardTitle>
        </div>
        <Badge variant="success">{result.competitionId}</Badge>
      </CardHeader>
      <CardContent>
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between"
        >
          <div className="flex flex-col items-end pr-6 text-right">
            <p className="font-medium">{isHome ? club.name : 'Opponent'}</p>
            <p className="text-xs text-muted-foreground">HOME</p>
          </div>
          <div className="flex flex-col items-center gap-1 px-6">
            <div className="flex items-center gap-4">
              <span className="font-display font-bold text-3xl text-foreground">
                {result.homeScore} - {result.awayScore}
              </span>
            </div>
            <Badge variant={resultVariant} className="text-lg px-3 py-1">
              {resultChar}
            </Badge>
            <p className="text-xs text-muted-foreground">{formatDate(result.date)}</p>
          </div>
          <div className="flex flex-col items-start pl-6 text-left">
            <p className="font-medium">{!isHome ? club.name : 'Opponent'}</p>
            <p className="text-xs text-muted-foreground">AWAY</p>
          </div>
        </motion.div>
      </CardContent>
    </Card>
  );
}

interface FormGuideCardProps {
  form: string[];
}

export function FormGuideCard({ form }: FormGuideCardProps) {
  return (
    <Card className="glass-hover">
      <CardHeader>
        <CardTitle>Recent Form</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-2 flex-wrap">
          {form.map((result, i) => (
            <motion.div
              key={i}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: i * 0.1, type: 'spring', stiffness: 200 }}
              className={cn(
                'flex h-10 w-10 items-center justify-center rounded-lg font-medium text-sm',
                result === 'W' && 'bg-success/20 text-success',
                result === 'D' && 'bg-warning/20 text-warning',
                result === 'L' && 'bg-destructive/20 text-destructive'
              )}
            >
              {result}
            </motion.div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}