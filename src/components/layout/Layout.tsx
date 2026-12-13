'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { usePathname } from 'next/navigation';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { CommandPalette } from './CommandPalette';
import { cn } from '@/lib/utils';
import { useGameStore } from '@/store';

interface LayoutProps {
  children: React.ReactNode;
}

function extractLogoPalette(img: HTMLImageElement): { primary: string; secondary: string } | null {
  try {
    const canvas = document.createElement('canvas');
    const size = 48;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);

    const buckets = new Map<string, { r: number; g: number; b: number; score: number }>();
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 140) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const sat = max === 0 ? 0 : (max - min) / max;
      // Skip near-white, near-black, and dull grey pixels
      if (max < 28 || (min > 225 && sat < 0.15) || sat < 0.18) continue;

      const qr = Math.round(r / 24) * 24;
      const qg = Math.round(g / 24) * 24;
      const qb = Math.round(b / 24) * 24;
      const key = `${qr},${qg},${qb}`;
      const prev = buckets.get(key);
      const weight = 1 + sat * 2.5;
      if (prev) {
        prev.score += weight;
      } else {
        buckets.set(key, { r: qr, g: qg, b: qb, score: weight });
      }
    }

    const sorted = Array.from(buckets.values()).sort((a, b) => b.score - a.score);
    if (sorted.length === 0) return null;
    const toHex = (c: { r: number; g: number; b: number }) =>
      `#${[c.r, c.g, c.b].map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('')}`;

    const primary = toHex(sorted[0]);
    const second = sorted.find(
      (c) => Math.hypot(c.r - sorted[0].r, c.g - sorted[0].g, c.b - sorted[0].b) > 75
    );
    return { primary, secondary: second ? toHex(second) : primary };
  } catch {
    return null;
  }
}

export function Layout({ children }: LayoutProps) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = React.useState(true);
  const club = useGameStore((s) => s.club);

  const [logoColors, setLogoColors] = React.useState<{ primary: string; secondary: string } | null>(null);

  React.useEffect(() => {
    setLogoColors(null);
    if (!club?.uniqueId) return;
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      const pal = extractLogoPalette(img);
      if (pal) setLogoColors(pal);
    };
    img.src = `/assets/clubs/${club.uniqueId}.png`;
    return () => {
      cancelled = true;
    };
  }, [club?.uniqueId]);

  const primary = logoColors?.primary || club?.colors?.primary || '#10b981';
  const secondary = logoColors?.secondary || club?.colors?.secondary || '#3b82f6';
  const tertiary = club?.colors?.tertiary || '#f59e0b';

  return (
    <div
      className="relative min-h-screen bg-background overflow-x-hidden"
      style={
        {
          '--club-primary': primary,
          '--club-secondary': secondary,
          '--club-tertiary': tertiary,
        } as React.CSSProperties
      }
    >
      {/* Dynamic Club-Themed Ambient Glass Background */}
      <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden">
        <motion.div
          className="absolute -top-48 -right-32 h-[520px] w-[520px] rounded-full blur-[120px] opacity-[0.16]"
          style={{ backgroundColor: primary }}
          animate={{ x: [0, 28, 0], y: [0, -24, 0], scale: [1, 1.06, 1] }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute -bottom-48 left-20 h-[460px] w-[460px] rounded-full blur-[120px] opacity-[0.12]"
          style={{ backgroundColor: secondary }}
          animate={{ x: [0, -24, 0], y: [0, 20, 0], scale: [1, 1.08, 1] }}
          transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut', delay: 2 }}
        />
      </div>

      <Sidebar isOpen={sidebarOpen} onToggle={() => setSidebarOpen(!sidebarOpen)} />
      <Header sidebarOpen={sidebarOpen} />
      <CommandPalette />
      <main
        className={cn(
          'transition-all duration-300 pt-24 pb-8 min-h-screen',
          sidebarOpen ? 'ml-[276px]' : 'ml-[98px]'
        )}
      >
        <div className="px-5 sm:px-6 max-w-[1600px] mx-auto">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: 'easeOut' }}
          >
            {children}
          </motion.div>
        </div>
      </main>
    </div>
  );
}
