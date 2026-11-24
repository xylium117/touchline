'use client'

import React, { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import {
  Info,
  Monitor,
  Layers,
  Users,
  Shield,
  Code2,
  Database,
  Cpu,
  Globe,
} from 'lucide-react'
import { useGameStore } from '@/store'
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardDescription,
} from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Separator } from '@/components/ui/Separator'
import { ClubLogo } from '@/components/club/ClubLogo'
import { TouchlineLogo } from '@/components/ui/TouchlineLogo'
import { cn } from '@/lib/utils'

interface SystemInfo {
  browser: string
  platform: string
  screenWidth: number
  screenHeight: number
  storageBytes: number
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

const techStack = [
  {
    category: 'Frontend',
    icon: <Globe className="h-4 w-4" />,
    items: ['Next.js 14', 'React 18', 'TypeScript'],
  },
  {
    category: 'Styling',
    icon: <Layers className="h-4 w-4" />,
    items: ['Tailwind CSS', 'Framer Motion', 'Lucide Icons'],
  },
  {
    category: 'State',
    icon: <Database className="h-4 w-4" />,
    items: ['Zustand', 'Immer'],
  },
  {
    category: 'Backend',
    icon: <Cpu className="h-4 w-4" />,
    items: ['FastAPI (Python)', 'Uvicorn'],
  },
  {
    category: 'Match Engine',
    icon: <Code2 className="h-4 w-4" />,
    items: ['hattrk spatial simulation engine'],
  },
  {
    category: 'Database',
    icon: <Database className="h-4 w-4" />,
    items: ['Football Manager Club IDs', 'custom clubs.json'],
  },
]

const credits = [
  { label: 'Club Database', value: 'Football Manager 2024 IDs' },
  { label: 'Stadium Data', value: 'Custom curated dataset' },
  { label: 'Club Colors', value: 'Manually verified palettes' },
  { label: 'Match Simulation', value: 'hattrk engine' },
  { label: 'Developer', value: 'iSark' },
]

const versionHistory = [
  { version: 'v0.1.0', label: 'Prototype', desc: 'Initial concept and UI skeleton' },
  { version: 'v0.5.0', label: 'Beta', desc: 'Core gameplay loops and match engine' },
  { version: 'v1.0.0', label: 'Release', desc: 'Full career mode, transfers, and stats' },
]

const sectionVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.08, duration: 0.4, ease: 'easeOut' },
  }),
}

export default function AboutPage() {
  const { club } = useGameStore((s) => ({ club: s.club }))
  const primaryColor = club?.colors?.primary || '#10b981'

  const [sysInfo, setSysInfo] = useState<SystemInfo | null>(null)

  useEffect(() => {
    let storageBytes = 0
    try {
      storageBytes = JSON.stringify(localStorage).length
    } catch {
      storageBytes = 0
    }
    setSysInfo({
      browser: navigator.userAgent.trim(),
      platform: navigator.platform,
      screenWidth: window.innerWidth,
      screenHeight: window.innerHeight,
      storageBytes,
    })
  }, [])

  return (
    <div className="space-y-6 pb-12">
      {/* Page Header */}
      <motion.div
        custom={0}
        variants={sectionVariants}
        initial="hidden"
        animate="visible"
        className="flex items-center gap-3"
      >
        <div
          className="flex h-10 w-10 items-center justify-center rounded-xl"
          style={{ backgroundColor: `${primaryColor}20` }}
        >
          <Info className="h-5 w-5" style={{ color: primaryColor }} />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">About Touchline</h1>
          <p className="text-sm text-muted-foreground">
            App info, tech stack, credits, and system details
          </p>
        </div>
      </motion.div>

      {/* App Identity */}
      <motion.div
        custom={1}
        variants={sectionVariants}
        initial="hidden"
        animate="visible"
      >
        <Card className="glass-card">
          <CardContent className="pt-6">
            <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
              {club?.uniqueId && (
                <ClubLogo
                  uniqueId={club.uniqueId}
                  shortName={club.shortName}
                  name={club.name}
                  colors={club.colors}
                  className="h-16 w-16 shrink-0 rounded-2xl bg-white p-1.5 shadow-md"
                  textClassName="text-xl"
                />
              )}
              <div className="space-y-1">
                <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                  <TouchlineLogo size={48} />
                  <h2 className="font-display text-4xl font-black tracking-tight">
                    Touchline
                  </h2>
                  <Badge
                    className="text-xs"
                    style={{ backgroundColor: primaryColor, color: '#fff' }}
                  >
                    v1.0.0
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  The modern football management simulation
                </p>
                <p className="text-xs text-muted-foreground">
                  Build date: November 2026
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Technology Stack */}
      <motion.div
        custom={2}
        variants={sectionVariants}
        initial="hidden"
        animate="visible"
      >
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Code2 className="h-4 w-4" style={{ color: primaryColor }} />
              Technology Stack
            </CardTitle>
            <CardDescription>Built with modern, battle-tested tools</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {techStack.map((group) => (
              <div
                key={group.category}
                className="flex items-start gap-3 rounded-xl border border-border/40 bg-background/20 p-3"
              >
                <div
                  className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                  style={{ backgroundColor: `${primaryColor}18`, color: primaryColor }}
                >
                  {group.icon}
                </div>
                <div className="min-w-0">
                  <p className="mb-1.5 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                    {group.category}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {group.items.map((item) => (
                      <Badge key={item} variant="secondary" className="text-xs font-normal">
                        {item}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </motion.div>

      {/* Credits & Data Sources */}
      <motion.div
        custom={3}
        variants={sectionVariants}
        initial="hidden"
        animate="visible"
      >
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="h-4 w-4" style={{ color: primaryColor }} />
              Credits &amp; Data Sources
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {credits.map((c, i) => (
              <div key={c.label}>
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-sm text-muted-foreground">{c.label}</span>
                  <span className="text-sm font-medium">{c.value}</span>
                </div>
                {i < credits.length - 1 && <Separator className="opacity-40" />}
              </div>
            ))}
          </CardContent>
        </Card>
      </motion.div>

      {/* System Info */}
      <motion.div
        custom={4}
        variants={sectionVariants}
        initial="hidden"
        animate="visible"
      >
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Monitor className="h-4 w-4" style={{ color: primaryColor }} />
              System Info
            </CardTitle>
            <CardDescription>Detected from your browser at runtime</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {[
              {
                label: 'Browser',
                value: sysInfo
                  ? sysInfo.browser.length > 80
                    ? sysInfo.browser.slice(0, 80) + '…'
                    : sysInfo.browser
                  : 'Detecting…',
              },
              {
                label: 'Platform',
                value: sysInfo ? sysInfo.platform : 'Detecting…',
              },
              {
                label: 'Screen',
                value: sysInfo
                  ? `${sysInfo.screenWidth} × ${sysInfo.screenHeight}`
                  : 'Detecting…',
              },
              {
                label: 'Local Storage Usage',
                value: sysInfo ? formatBytes(sysInfo.storageBytes) : 'Calculating…',
              },
            ].map((row, i, arr) => (
              <div key={row.label}>
                <div className="flex items-start justify-between gap-4 py-1.5">
                  <span className="shrink-0 text-sm text-muted-foreground">
                    {row.label}
                  </span>
                  <span className="break-all text-right text-sm font-medium font-mono">
                    {row.value}
                  </span>
                </div>
                {i < arr.length - 1 && <Separator className="opacity-40" />}
              </div>
            ))}
          </CardContent>
        </Card>
      </motion.div>

      {/* Legal & Open Source */}
      <motion.div
        custom={5}
        variants={sectionVariants}
        initial="hidden"
        animate="visible"
      >
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Shield className="h-4 w-4" style={{ color: primaryColor }} />
              Legal &amp; Open Source
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="rounded-xl border border-border/40 bg-background/20 p-4 space-y-1.5 text-sm text-muted-foreground">
              <p>🎓 Built for educational &amp; personal use.</p>
              <p>
                ⚠️ Not affiliated with Football Manager, SEGA, or any football
                governing body.
              </p>
            </div>

            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                Version History
              </p>
              <div className="relative ml-2 space-y-0 border-l border-border/50 pl-5">
                {versionHistory.map((v, i) => (
                  <div key={v.version} className="relative pb-5 last:pb-0">
                    {/* timeline dot */}
                    <span
                      className={cn(
                        'absolute -left-[21px] flex h-3 w-3 items-center justify-center rounded-full border-2',
                        i === versionHistory.length - 1
                          ? 'border-transparent'
                          : 'border-border bg-background'
                      )}
                      style={
                        i === versionHistory.length - 1
                          ? { backgroundColor: primaryColor }
                          : {}
                      }
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className="font-mono text-xs">
                        {v.version}
                      </Badge>
                      <Badge
                        variant="secondary"
                        className="text-xs"
                        style={
                          i === versionHistory.length - 1
                            ? { backgroundColor: `${primaryColor}20`, color: primaryColor }
                            : {}
                        }
                      >
                        {v.label}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">{v.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  )
}
