'use client';

import * as React from 'react';
import { Layout } from './Layout';
import { Toaster } from '@/components/ui/Toaster';
import { usePathname, useRouter } from 'next/navigation';
import { useGameStore } from '@/store';

export function ClientLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { club, isLoadingDatabase, _hasHydrated } = useGameStore();

  const hasClub = Boolean(club);
  const SETUP_PREFIXES = [
    '/onboarding',
    '/career/leagues',
    '/career/manager',
    '/career/club',
    '/career/confirm',
    '/career/create-club',
  ];
  const isSetupRoute = SETUP_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/'));

  // The app always opens on the onboarding screen. This runs once per page load, so
  // in-app navigation to the dashboard is never bounced back.
  const didEntryRedirect = React.useRef(false);
  React.useEffect(() => {
    if (!_hasHydrated || didEntryRedirect.current) return;
    didEntryRedirect.current = true;
    if (pathname === '/') router.replace('/onboarding');
  }, [_hasHydrated, pathname, router]);

  // No sidebar/header until a club has actually been picked, and never during setup screens
  const showLayout = hasClub && !isSetupRoute;

  // Nothing saved yet: sit on the onboarding screen instead of an empty shell
  const needsOnboarding = _hasHydrated && !isLoadingDatabase && !hasClub && !isSetupRoute;

  React.useEffect(() => {
    if (needsOnboarding) {
      router.replace('/onboarding');
    }
  }, [needsOnboarding, router]);

  return (
    <>
      {showLayout && <Layout>{children}</Layout>}
      {!showLayout && <main className="min-h-screen bg-background overflow-hidden">{children}</main>}
      <Toaster />
    </>
  );
}
