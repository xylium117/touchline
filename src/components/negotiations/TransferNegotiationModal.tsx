'use client';

import * as React from 'react';
import { CheckCircle2, Clock, Euro, ShieldAlert, Sparkles } from 'lucide-react';
import { GlassModal } from '@/components/ui/GlassModal';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { Slider } from '@/components/ui/Slider';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/formatters';
import { cn } from '@/lib/utils';

interface TransferNegotiationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  careerId: string;
  player: any;
  transferBudget?: number;
  onCompleted?: () => void;
}

const STAGES = [
  { id: 'enquiry', label: 'Enquiry' },
  { id: 'club_offer', label: 'Club Fee' },
  { id: 'personal_terms', label: 'Personal Terms' },
  { id: 'completed', label: 'Completed' },
];

const SQUAD_ROLES = ['Key Player', 'First Team', 'Rotation', 'Impact Sub', 'Prospect'];

export function TransferNegotiationModal({
  open,
  onOpenChange,
  careerId,
  player,
  transferBudget = 0,
  onCompleted,
}: TransferNegotiationModalProps) {
  const [enquiry, setEnquiry] = React.useState<any>(null);
  const [activeTransfer, setActiveTransfer] = React.useState<any>(null);
  const [fee, setFee] = React.useState(0);
  const [wage, setWage] = React.useState(10000);
  const [years, setYears] = React.useState('4');
  const [sellOn, setSellOn] = React.useState(0);
  const [squadRole, setSquadRole] = React.useState('First Team');
  const [signingBonus, setSigningBonus] = React.useState(100000);
  const [agentFee, setAgentFee] = React.useState(150000);
  const [releaseClause, setReleaseClause] = React.useState(0);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const playerId = player?.player_id || player?.id;
  const isFreeAgent = !player?.club_id && !player?.club_name;

  React.useEffect(() => {
    if (!open || !careerId || !playerId) return;
    setActiveTransfer(null);
    setError(null);
    const estVal = Number(player?.value || 1000000);
    const estWage = Math.max(5000, Number(player?.wage || 10000));
    setFee(isFreeAgent ? 0 : estVal);
    setWage(Math.round(estWage * 1.1));
    setSellOn(0);
    setYears('4');
    setLoading(true);
    api
      .enquirePlayer(careerId, playerId)
      .then((res) => {
        setEnquiry(res);
        if (res.askingPrice > 0) setFee(res.askingPrice);
      })
      .catch((e: any) => setError(e?.message || 'Failed to enquire'))
      .finally(() => setLoading(false));
  }, [open, careerId, playerId]);

  const currentStage = React.useMemo(() => {
    if (!activeTransfer) return 'enquiry';
    if (activeTransfer.status === 'completed') return 'completed';
    if (activeTransfer.stage === 'personal_terms') return 'personal_terms';
    return 'club_offer';
  }, [activeTransfer]);

  const handleSubmitOffer = async () => {
    if (!careerId || !playerId) return;
    setLoading(true);
    setError(null);
    try {
      const res = activeTransfer?.status === 'negotiating'
        ? await api.counterTransferOffer(careerId, activeTransfer.id, fee)
        : await api.makeTransferOffer(careerId, {
            playerId,
            fee: isFreeAgent ? 0 : fee,
            wageOffer: wage,
            transferType: isFreeAgent ? 'free' : 'permanent',
            contractYears: Number(years),
            sellOnPct: sellOn,
          });
      setActiveTransfer(res);
      if (res.status === 'completed') onCompleted?.();
    } catch (e: any) {
      setError(e?.message || 'Offer failed');
    } finally {
      setLoading(false);
    }
  };

  const handlePersonalTerms = async () => {
    if (!careerId || !activeTransfer?.id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.submitPersonalTerms(careerId, activeTransfer.id, {
        weeklyWage: wage,
        contractYears: Number(years),
        squadRole,
        signingBonus,
        agentFee,
        releaseClause: releaseClause > 0 ? releaseClause : undefined,
      });
      setActiveTransfer(res);
      if (res.status === 'completed') onCompleted?.();
    } catch (e: any) {
      setError(e?.message || 'Personal terms failed');
    } finally {
      setLoading(false);
    }
  };

  const maxFeeSlider = Math.max(fee * 1.5, Number(player?.value || 1000000) * 2, 1000000);
  const maxWageSlider = Math.max(wage * 2, 100000);
  const remainingBudget = transferBudget - (isFreeAgent ? 0 : fee);

  return (
    <GlassModal
      open={open}
      onOpenChange={onOpenChange}
      variant="split"
      title={
        <span className="flex items-center gap-2">
          <Euro className="h-5 w-5 text-primary" />
          Transfer Negotiation — {player?.full_name || player?.name}
        </span>
      }
      description="Multi-stage club fee & personal terms workspace"
      headerExtra={
        <Badge variant={activeTransfer?.status === 'completed' ? 'default' : 'outline'} className="capitalize">
          {activeTransfer?.status || (isFreeAgent ? 'Free Agent' : 'Enquiry')}
        </Badge>
      }
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-6 text-xs">
            <div>
              <span className="text-muted-foreground">Immediate Fee</span>
              <div className="font-num text-sm font-bold">{isFreeAgent ? 'Free' : formatCurrency(fee)}</div>
            </div>
            <div>
              <span className="text-muted-foreground">Annual Wage</span>
              <div className="font-num text-sm font-bold">{formatCurrency(wage * 52)}/yr</div>
            </div>
            {transferBudget > 0 && (
              <div>
                <span className="text-muted-foreground">Budget After Deal</span>
                <div className={cn('font-num text-sm font-bold', remainingBudget < 0 && 'text-destructive')}>
                  {formatCurrency(remainingBudget)}
                </div>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              {activeTransfer?.status === 'completed' ? 'Done' : 'Cancel'}
            </Button>
            {activeTransfer?.status !== 'completed' && (
              currentStage === 'personal_terms' ? (
                <Button onClick={handlePersonalTerms} disabled={loading}>
                  {loading ? 'Submitting...' : 'Submit Personal Terms'}
                </Button>
              ) : (
                <Button onClick={handleSubmitOffer} disabled={loading || remainingBudget < 0}>
                  {loading
                    ? 'Negotiating...'
                    : activeTransfer?.status === 'negotiating'
                    ? 'Send Counteroffer'
                    : isFreeAgent
                    ? 'Sign Free Agent'
                    : 'Submit Transfer Offer'}
                </Button>
              )
            )}
          </div>
        </div>
      }
    >
      <div className="grid gap-6 md:grid-cols-12">
        {/* Left panel: Player Dossier & Timeline */}
        <div className="space-y-4 md:col-span-5">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-md p-4 space-y-3">
            <div className="flex items-center justify-between">
              <Badge variant="outline" className="border-white/15">{player?.position || 'CM'}</Badge>
              <span className="font-num text-sm font-bold" style={{ color: 'var(--club-primary)' }}>
                {player?.overall || 75} OVR {player?.potential ? `/ ${player.potential} POT` : ''}
              </span>
            </div>
            <div>
              <h3 className="font-display text-lg font-bold">{player?.full_name || player?.name}</h3>
              <p className="text-xs text-muted-foreground">
                {player?.club_name || 'Free Agent'} · {player?.nationality} · Age {player?.age || 24}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 border-t border-border/40 pt-3 text-xs">
              <div>
                <span className="text-muted-foreground">Est. Value</span>
                <div className="font-num font-semibold">{formatCurrency(enquiry?.estimatedValue || player?.value || 0)}</div>
              </div>
              <div>
                <span className="text-muted-foreground">Asking Price</span>
                <div className="font-num font-semibold">{isFreeAgent ? 'Free' : formatCurrency(enquiry?.askingPrice || 0)}</div>
              </div>
              <div>
                <span className="text-muted-foreground">Current Wage</span>
                <div className="font-num font-semibold">{formatCurrency(enquiry?.currentWage || player?.wage || 0)}/wk</div>
              </div>
              <div>
                <span className="text-muted-foreground">Club Stance</span>
                <div className="font-semibold">{enquiry?.stance || 'Evaluating...'}</div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-md p-4 space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Deal Progress</div>
            <div className="space-y-2">
              {STAGES.map((st, i) => {
                const activeIdx = STAGES.findIndex((s) => s.id === currentStage);
                const done = i < activeIdx || currentStage === 'completed';
                const active = i === activeIdx;
                return (
                  <div key={st.id} className="flex items-center gap-2.5 text-xs">
                    {done ? (
                      <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                    ) : active ? (
                      <Sparkles className="h-4 w-4 text-warning shrink-0" />
                    ) : (
                      <Clock className="h-4 w-4 text-muted-foreground/50 shrink-0" />
                    )}
                    <span className={cn(active && 'font-semibold text-foreground', !done && !active && 'text-muted-foreground')}>
                      {st.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right panel: Offer Builder & Feedback */}
        <div className="space-y-5 md:col-span-7">
          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {activeTransfer && (
            <div className="glass-elevated rounded-xl p-3.5 text-xs space-y-1">
              <div className="font-semibold">
                Club Response: <span className="capitalize text-primary">{activeTransfer.status}</span>
              </div>
              {activeTransfer.notes && <div className="text-muted-foreground">{activeTransfer.notes}</div>}
              {activeTransfer.player_decision_reason && (
                <div className="text-muted-foreground">{activeTransfer.player_decision_reason}</div>
              )}
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Signing Bonus</Label>
              <Input type="number" value={signingBonus} onChange={(e) => setSigningBonus(Math.max(0, Number(e.target.value)))} className="font-num h-9 text-xs" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Agent Fee</Label>
              <Input type="number" value={agentFee} onChange={(e) => setAgentFee(Math.max(0, Number(e.target.value)))} className="font-num h-9 text-xs" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Release Clause</Label>
              <Input type="number" value={releaseClause} onChange={(e) => setReleaseClause(Math.max(0, Number(e.target.value)))} placeholder="0 = None" className="font-num h-9 text-xs" />
            </div>
          </div>

          {!isFreeAgent && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Transfer Fee</Label>
                <span className="font-num text-sm font-bold">{formatCurrency(fee)}</span>
              </div>
              <Slider
                value={[fee]}
                min={0}
                max={maxFeeSlider}
                step={50000}
                onValueChange={([v]) => setFee(v)}
              />
              <Input
                type="number"
                value={fee}
                onChange={(e) => setFee(Math.max(0, Number(e.target.value)))}
                className="font-num"
              />
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Weekly Wage Offer</Label>
              <span className="font-num text-sm font-bold">{formatCurrency(wage)}/wk</span>
            </div>
            <Slider
              value={[wage]}
              min={1000}
              max={maxWageSlider}
              step={1000}
              onValueChange={([v]) => setWage(v)}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Contract Length</Label>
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
              <Label>Squad Role</Label>
              <Select value={squadRole} onValueChange={setSquadRole}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {SQUAD_ROLES.map((r) => (
                    <SelectItem key={r} value={r}>{r}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Signing Bonus</Label>
              <Input type="number" value={signingBonus} onChange={(e) => setSigningBonus(Math.max(0, Number(e.target.value)))} className="font-num h-9 text-xs" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Agent Fee</Label>
              <Input type="number" value={agentFee} onChange={(e) => setAgentFee(Math.max(0, Number(e.target.value)))} className="font-num h-9 text-xs" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Release Clause</Label>
              <Input type="number" value={releaseClause} onChange={(e) => setReleaseClause(Math.max(0, Number(e.target.value)))} placeholder="0 = None" className="font-num h-9 text-xs" />
            </div>
          </div>

          {!isFreeAgent && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Sell-On Percentage</Label>
                <span className="font-num text-sm font-semibold">{sellOn}%</span>
              </div>
              <Slider value={[sellOn]} min={0} max={30} step={5} onValueChange={([v]) => setSellOn(v)} />
            </div>
          )}
        </div>
      </div>
    </GlassModal>
  );
}
