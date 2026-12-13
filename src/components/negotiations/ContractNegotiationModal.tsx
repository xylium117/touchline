'use client';

import * as React from 'react';
import { FileText, ShieldCheck } from 'lucide-react';
import { GlassModal } from '@/components/ui/GlassModal';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { Slider } from '@/components/ui/Slider';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/formatters';

interface ContractNegotiationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  careerId: string;
  contract: any;
  entityType?: 'player' | 'staff';
  onCompleted?: () => void;
}

export function ContractNegotiationModal({
  open,
  onOpenChange,
  careerId,
  contract,
  entityType = 'player',
  onCompleted,
}: ContractNegotiationModalProps) {
  const [weeklyWage, setWeeklyWage] = React.useState(15000);
  const [years, setYears] = React.useState('3');
  const [signingBonus, setSigningBonus] = React.useState(0);
  const [appearanceBonus, setAppearanceBonus] = React.useState(0);
  const [releaseClause, setReleaseClause] = React.useState(0);
  const [loading, setLoading] = React.useState(false);
  const [done, setDone] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open || !contract) return;
    setDone(false);
    setError(null);
    const cur = Number(contract.weekly_wage || 10000);
    setWeeklyWage(Math.round(cur * 1.1));
    setYears('3');
    setSigningBonus(Math.round(cur * 4));
    setAppearanceBonus(Math.round(cur * 0.05));
    setReleaseClause(0);
  }, [open, contract]);

  const handleConfirm = async () => {
    if (!careerId || !contract) return;
    setLoading(true);
    setError(null);
    try {
      await api.renewContract(careerId, {
        entityType,
        entityId: contract.entity_id,
        weeklyWage,
        years: Number(years),
      });
      setDone(true);
      onCompleted?.();
    } catch (e: any) {
      setError(e?.message || 'Contract renewal failed');
    } finally {
      setLoading(false);
    }
  };

  const currentWage = Number(contract?.weekly_wage || 0);
  const wageDelta = weeklyWage - currentWage;
  const maxWage = Math.max(currentWage * 2.5, 100000);

  return (
    <GlassModal
      open={open}
      onOpenChange={onOpenChange}
      variant="split"
      title={
        <span className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-primary" />
          Contract Negotiation — {contract?.entity_name}
        </span>
      }
      description="Configure wage structure, duration, bonuses, and release clauses"
      headerExtra={<Badge variant={done ? 'default' : 'outline'}>{done ? 'Signed' : 'Negotiating'}</Badge>}
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-4">
          <div className="flex gap-6 text-xs">
            <div>
              <span className="text-muted-foreground">Annual Commitment</span>
              <div className="font-num text-sm font-bold">{formatCurrency(weeklyWage * 52)}/yr</div>
            </div>
            <div>
              <span className="text-muted-foreground">Weekly Change</span>
              <div className="font-num text-sm font-bold">
                {wageDelta >= 0 ? '+' : ''}
                {formatCurrency(wageDelta)}/wk
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              {done ? 'Close' : 'Cancel'}
            </Button>
            {!done && (
              <Button onClick={handleConfirm} disabled={loading}>
                {loading ? 'Signing...' : 'Confirm Contract'}
              </Button>
            )}
          </div>
        </div>
      }
    >
      <div className="grid gap-6 md:grid-cols-12">
        <div className="space-y-4 md:col-span-5">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-md p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <Badge variant="outline" className="border-white/15">{contract?.position || contract?.role || entityType}</Badge>
              {contract?.overall && <span className="font-num text-sm font-bold" style={{ color: 'var(--club-primary)' }}>{contract.overall} OVR</span>}
            </div>
            <h3 className="font-display text-lg font-bold">{contract?.entity_name}</h3>
            <div className="space-y-1.5 border-t border-border/40 pt-3 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Current Wage</span>
                <span className="font-num font-semibold">{formatCurrency(currentWage)}/wk</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Current Expiry</span>
                <span className="font-num font-semibold">{contract?.end_date}</span>
              </div>
              {contract?.age && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Age</span>
                  <span className="font-num font-semibold">{contract.age}</span>
                </div>
              )}
            </div>
          </div>

          {done && (
            <div className="flex items-center gap-2 rounded-xl border border-primary/40 bg-primary/10 p-3 text-xs text-primary">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Contract signed and recorded in club wage commitments.</span>
            </div>
          )}
          {error && (
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
              {error}
            </div>
          )}
        </div>

        <div className="space-y-4 md:col-span-7">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Weekly Wage</Label>
              <span className="font-num text-sm font-bold">{formatCurrency(weeklyWage)}/wk</span>
            </div>
            <Slider
              value={[weeklyWage]}
              min={1000}
              max={maxWage}
              step={500}
              onValueChange={([v]) => setWeeklyWage(v)}
            />
            <Input
              type="number"
              value={weeklyWage}
              onChange={(e) => setWeeklyWage(Math.max(500, Number(e.target.value)))}
              className="font-num"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Contract Duration</Label>
              <Select value={years} onValueChange={setYears}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {['1', '2', '3', '4', '5'].map((y) => (
                    <SelectItem key={y} value={y}>{y} Year{y !== '1' ? 's' : ''}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Release Clause (Optional)</Label>
              <Input
                type="number"
                value={releaseClause}
                onChange={(e) => setReleaseClause(Math.max(0, Number(e.target.value)))}
                placeholder="0 = None"
                className="font-num"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Signing Bonus</Label>
              <Input
                type="number"
                value={signingBonus}
                onChange={(e) => setSigningBonus(Math.max(0, Number(e.target.value)))}
                className="font-num"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Appearance Bonus</Label>
              <Input
                type="number"
                value={appearanceBonus}
                onChange={(e) => setAppearanceBonus(Math.max(0, Number(e.target.value)))}
                className="font-num"
              />
            </div>
          </div>
        </div>
      </div>
    </GlassModal>
  );
}
