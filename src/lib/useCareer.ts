'use client';

import * as React from 'react';
import { api } from '@/lib/api';
import { useGameStore } from '@/store';

/**
 * Resolves the active backend careerId, automatically creating one from the
 * current Zustand club/manager if none is linked yet.
 */
export function useCareerSession() {
  const club = useGameStore((s) => s.club);
  const managerProfile = useGameStore((s) => s.managerProfile);
  const careerId = useGameStore((s) => (s as any).careerId as string | null);
  const setCareerId = useGameStore((s) => (s as any).setCareerId as ((id: string | null) => void) | undefined);

  const [resolving, setResolving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    async function ensure() {
      if (careerId) return;
      setResolving(true);
      setError(null);
      try {
        const { careers } = await api.listCareers();
        if (!cancelled && careers && careers.length > 0) {
          setCareerId?.(careers[0].id);
          return;
        }
        const created = await api.createCareer({
          name: `${club?.name || 'Arsenal'} Career`,
          clubName: club?.name || 'Arsenal',
          managerFirstName: managerProfile?.firstName || 'Alex',
          managerLastName: managerProfile?.lastName || 'Vance',
          managerNationality: managerProfile?.nationality || 'England',
          preferredFormation: managerProfile?.preferredFormation || '4-3-3',
          tacticalStyle: managerProfile?.managementStyle || 'Balanced',
        });
        if (!cancelled) {
          setCareerId?.(created.career_id);
        }
      } catch (e: any) {
        if (!cancelled) setError(e?.message || 'Failed to connect to simulation backend');
      } finally {
        if (!cancelled) setResolving(false);
      }
    }
    ensure();
    return () => {
      cancelled = true;
    };
  }, [careerId, club?.name, managerProfile?.firstName, managerProfile?.lastName]);

  return { careerId, resolving, error, club };
}
