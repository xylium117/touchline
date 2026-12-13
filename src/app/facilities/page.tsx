'use client';

import * as React from 'react';
import { ArrowUpCircle, Hammer, Warehouse } from 'lucide-react';
import { api } from '@/lib/api';
import { useCareerSession } from '@/lib/useCareer';
import { formatCurrency } from '@/lib/formatters';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Progress } from '@/components/ui/Progress';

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
    return <div className="p-6 text-muted-foreground">Loading club facilities...</div>;
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Facilities & Infrastructure</h1>
          <p className="text-muted-foreground">Develop training grounds, academy, medical center, and stadium</p>
        </div>
        {finances && (
          <div className="text-right">
            <div className="text-xs text-muted-foreground">Club Balance</div>
            <div className="text-xl font-bold">{formatCurrency(finances.balance || 0)}</div>
          </div>
        )}
      </div>

      {(sessionError || msg) && (
        <Card className="border-primary/40 bg-primary/5">
          <CardContent className="py-3 text-sm">{sessionError || msg}</CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {facilities.map((f) => {
          const isUpgrading = f.upgrading_to_level !== null && f.upgrading_to_level !== undefined;
          const isMax = f.level >= f.max_level;
          return (
            <Card key={f.id}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Warehouse className="h-4 w-4 text-primary" />
                  {f.name}
                </CardTitle>
                <Badge>Level {f.level}/{f.max_level}</Badge>
              </CardHeader>
              <CardContent className="space-y-4">
                <Progress value={(f.level / f.max_level) * 100} />
                <div className="space-y-1 text-sm text-muted-foreground">
                  <div>Quality Rating: <span className="font-medium text-foreground">{f.quality}%</span></div>
                  {f.capacity && <div>Capacity: <span className="font-medium text-foreground">{f.capacity.toLocaleString()}</span></div>}
                  <div>Maintenance: <span className="font-medium text-foreground">{formatCurrency(f.maintenance_cost)}/mo</span></div>
                </div>
                {isUpgrading ? (
                  <div className="flex items-center gap-2 rounded-md bg-muted p-2 text-xs">
                    <Hammer className="h-4 w-4 text-primary" />
                    <span>Upgrading to Level {f.upgrading_to_level} ({f.upgrade_days_remaining} days left)</span>
                  </div>
                ) : (
                  <Button
                    className="w-full"
                    disabled={isMax}
                    onClick={() => handleUpgrade(f.facility_type)}
                  >
                    <ArrowUpCircle className="mr-2 h-4 w-4" />
                    {isMax ? 'Max Level' : `Upgrade (${formatCurrency(f.nextUpgradeCost || 0)})`}
                  </Button>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
