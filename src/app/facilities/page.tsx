'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { ArrowUpCircle, Hammer, Warehouse, Building2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useCareerSession } from '@/lib/useCareer';
import { formatCurrency } from '@/lib/formatters';
import { Badge } from '@/components/ui/Badge';
import { Progress } from '@/components/ui/Progress';
import { ClubPageHero, GlassPanel, ClubButton } from '@/components/ui/TouchlineShell';

export default function FacilitiesPage() {
  const { careerId, resolving, error: sessionError } = useCareerSession();
  const [facilities, setFacilities] = React.useState<any[]>([]);
  const [finances, setFinances] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const [msg, setMsg] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    if (!careerId) return;
    setLoading(true);
    try {
      const [facRes, finRes] = await Promise.all([
        api.getFacilities(careerId),
        api.getFinances(careerId),
      ]);
      setFacilities(facRes.facilities || []);
      setFinances(finRes);
    } catch (e: any) {
      setMsg(e?.message || 'Failed to load facilities');
    } finally {
      setLoading(false);
    }
  }, [careerId]);

  React.useEffect(() => {
    load();
  }, [load]);

  const handleUpgrade = async (facilityType: string) => {
    if (!careerId) return;
    try {
      await api.upgradeFacility(careerId, facilityType);
      setMsg(`Started upgrade for ${facilityType}.`);
      load();
    } catch (e: any) {
      setMsg(e?.message || 'Upgrade failed');
    }
  };

  if (resolving || loading) {
    return (
      <div className="flex h-[55vh] items-center justify-center">
        <motion.div
          className="h-10 w-10 rounded-full border-4 border-t-transparent"
          style={{ borderColor: 'var(--club-primary)', borderTopColor: 'transparent' }}
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ClubPageHero
        eyebrow="Club Infrastructure"
        title="Facilities & Stadium"
        subtitle="Invest in training complexes, youth academy, medical science, and matchday capacity"
        leading={
          <div
            className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--club-primary) 18%, transparent)',
              color: 'var(--club-primary)',
            }}
          >
            <Warehouse className="h-7 w-7" />
          </div>
        }
        actions={
          finances ? (
            <div className="rounded-2xl border border-white/15 bg-white/5 px-4 py-2 text-right backdrop-blur-md">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground flex items-center gap-1 justify-end">
                <Building2 className="h-3 w-3" /> Available Balance
              </div>
              <div className="font-display text-lg font-bold font-num">
                {formatCurrency(finances.balance || 0)}
              </div>
            </div>
          ) : undefined
        }
      />

      {(sessionError || msg) && (
        <div
          className="rounded-2xl border px-4 py-3 text-sm backdrop-blur-xl"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--club-primary) 12%, transparent)',
            borderColor: 'color-mix(in srgb, var(--club-primary) 35%, transparent)',
          }}
        >
          {sessionError || msg}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {facilities.map((f) => {
          const isUpgrading = f.upgrading_to_level !== null && f.upgrading_to_level !== undefined;
          const isMax = f.level >= f.max_level;
          return (
            <GlassPanel
              key={f.id}
              title={f.name}
              icon={<Warehouse className="h-4 w-4" />}
              action={
                <Badge
                  className="font-num border"
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--club-primary) 16%, transparent)',
                    borderColor: 'color-mix(in srgb, var(--club-primary) 38%, transparent)',
                    color: 'var(--club-primary)',
                  }}
                >
                  Lvl {f.level}/{f.max_level}
                </Badge>
              }
            >
              <div className="space-y-4">
                <Progress value={(f.level / f.max_level) * 100} />
                <div className="space-y-1.5 text-xs text-muted-foreground">
                  <div className="flex justify-between">
                    <span>Quality Rating</span>
                    <span className="font-semibold text-foreground font-num">{f.quality}%</span>
                  </div>
                  {f.capacity && (
                    <div className="flex justify-between">
                      <span>Capacity</span>
                      <span className="font-semibold text-foreground font-num">
                        {f.capacity.toLocaleString()}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Maintenance</span>
                    <span className="font-semibold text-foreground font-num">
                      {formatCurrency(f.maintenance_cost)}/mo
                    </span>
                  </div>
                </div>
                {isUpgrading ? (
                  <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-300">
                    <Hammer className="h-4 w-4 shrink-0" />
                    <span>
                      Upgrading to Level {f.upgrading_to_level} ({f.upgrade_days_remaining} days left)
                    </span>
                  </div>
                ) : (
                  <ClubButton
                    className="w-full"
                    variant={isMax ? 'glass' : 'primary'}
                    disabled={isMax}
                    onClick={() => handleUpgrade(f.facility_type)}
                  >
                    <ArrowUpCircle className="h-4 w-4" />
                    {isMax ? 'Max Level Reached' : `Upgrade (${formatCurrency(f.nextUpgradeCost || 0)})`}
                  </ClubButton>
                )}
              </div>
            </GlassPanel>
          );
        })}
      </div>
    </div>
  );
}
