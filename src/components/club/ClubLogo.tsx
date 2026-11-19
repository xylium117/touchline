'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

interface ClubLogoProps {
  uniqueId?: number | string | null;
  shortName?: string;
  name?: string;
  colors?: { primary?: string };
  className?: string;
  imgClassName?: string;
  textClassName?: string;
}

// Club crests live in public/assets/clubs/{uniqueId}.png; clubs without a mapped
// id (or a logo that fails to load) fall back to the short name on club colours.
export function ClubLogo({
  uniqueId,
  shortName,
  name,
  colors,
  className,
  imgClassName,
  textClassName,
}: ClubLogoProps) {
  const [failed, setFailed] = React.useState(false);
  const src = uniqueId ? `/assets/clubs/${uniqueId}.png` : null;
  const showLogo = !!src && !failed;

  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-xl',
        className
      )}
      style={showLogo ? undefined : { backgroundColor: colors?.primary || '#1a1a2e' }}
    >
      {showLogo ? (
        <img
          src={src as string}
          alt={name ? `${name} crest` : 'Club crest'}
          className={cn('h-full w-full object-contain', imgClassName)}
          onError={() => setFailed(true)}
        />
      ) : (
        <span className={cn('font-bold text-primary-foreground', textClassName)}>
          {shortName || '—'}
        </span>
      )}
    </div>
  );
}
