'use client';

import * as React from 'react';
import { History, Trophy } from 'lucide-react';
import { api } from '@/lib/api';
import { useCareerSession } from '@/lib/useCareer';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { ClubPageHero } from '@/components/ui/TouchlineShell';

export default function CareerHistoryPage() {
  const { careerId, resolving } = useCareerSession();
  const [data, setData] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (!careerId) return;
    api.getCareerHistory(careerId).then(setData).finally(() => setLoading(false));
  }, [careerId]);

  if (resolving || loading) return <div className="p-6 text-muted-foreground">Loading career history...</div>;

  const history = data?.history || [];
  const records = data?.records || [];

  return (
    <div className="space-y-6">
      <ClubPageHero
        eyebrow="Managerial Legacy"
        title="Career History"
        subtitle="Club tenures, seasonal records, and archived championship honours"
        leading={
          <div
            className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--club-primary) 18%, transparent)',
              color: 'var(--club-primary)',
            }}
          >
            <History className="h-7 w-7" />
          </div>
        }
      />

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><History className="h-5 w-5" /> Managerial Tenures</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">No career history entries yet.</p>
          ) : history.map((h: any) => (
            <div key={h.id} className="flex flex-wrap items-center justify-between gap-4 rounded-lg border p-4">
              <div>
                <div className="font-semibold">{h.club_name}</div>
                <div className="text-xs text-muted-foreground">{h.start_date} — {h.end_date || 'Present'} ({h.season_id})</div>
              </div>
              <div className="flex items-center gap-4 text-sm">
                <span>P: <strong>{h.matches}</strong></span>
                <span>W: <strong>{h.wins}</strong></span>
                <span>D: <strong>{h.draws}</strong></span>
                <span>L: <strong>{h.losses}</strong></span>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Trophy className="h-5 w-5" /> Archived Season Champions</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {records.length === 0 ? (
            <p className="text-sm text-muted-foreground">Complete a season to archive league and cup winners.</p>
          ) : records.map((r: any) => {
            const meta = r.metadata_json ? JSON.parse(r.metadata_json) : {};
            return (
              <div key={r.id} className="flex items-center justify-between rounded-md border p-3 text-sm">
                <div>
                  <span className="font-semibold">{r.holder_name}</span>
                  <span className="ml-2 text-muted-foreground">{meta.league || r.category}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{r.season_id}</Badge>
                  <span className="font-medium">{r.display_value}</span>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
