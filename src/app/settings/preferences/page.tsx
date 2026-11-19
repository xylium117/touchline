'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Save,
  Palette,
  Moon,
  Sun,
  Monitor,
  Globe,
  DollarSign,
  Calendar,
  LayoutDashboard,
  Building2,
  MapPin,
  Trophy,
  Landmark,
  User,
  Flag,
  Target,
  Award,
  CheckCircle2,
  Clock,
  Thermometer,
  Ruler,
  Hash,
  ChevronRight,
  Briefcase,
  Star,
} from 'lucide-react';
import { useGameStore } from '@/store';
import { Button } from '@/components/ui/Button';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardDescription,
} from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/Select';
import { Label } from '@/components/ui/Label';
import { Separator } from '@/components/ui/Separator';
import { ClubLogo } from '@/components/club/ClubLogo';
import { cn } from '@/lib/utils';

// ─── helpers ────────────────────────────────────────────────────────────────

const SECTION_TRANSITION = { duration: 0.35, ease: 'easeOut' };

function formatBalance(value: number, currency: string): string {
  const symbols: Record<string, string> = {
    eur: '€',
    gbp: '£',
    usd: '$',
    jpy: '¥',
  };
  const sym = symbols[currency] ?? '€';
  if (Math.abs(value) >= 1_000_000)
    return `${sym}${(value / 1_000_000).toFixed(1)}M`;
  if (Math.abs(value) >= 1_000) return `${sym}${(value / 1_000).toFixed(0)}K`;
  return `${sym}${value}`;
}

function StatCell({
  label,
  value,
  accent,
}: {
  label: string;
  value: React.ReactNode;
  accent?: string;
}) {
  return (
    <div className="p-2.5 rounded-lg bg-muted/40 border border-border/40 space-y-0.5">
      <span className="text-[11px] text-muted-foreground block">{label}</span>
      <span
        className="font-semibold text-sm block truncate"
        style={accent ? { color: accent } : undefined}
      >
        {value}
      </span>
    </div>
  );
}

function RowItem({
  icon: Icon,
  label,
  value,
  accent,
}: {
  icon: React.ElementType;
  label: string;
  value: React.ReactNode;
  accent?: string;
}) {
  return (
    <div className="flex items-center gap-3 py-2">
      <div
        className="h-8 w-8 rounded-lg flex items-center justify-center shrink-0"
        style={{ backgroundColor: `${accent ?? '#10b981'}18` }}
      >
        <Icon className="h-4 w-4" style={{ color: accent ?? '#10b981' }} />
      </div>
      <div className="flex-1 min-w-0">
        <span className="text-xs text-muted-foreground block">{label}</span>
        <span className="text-sm font-semibold truncate block">{value}</span>
      </div>
    </div>
  );
}

// ─── main component ──────────────────────────────────────────────────────────

export default function PreferencesPage() {
  const { settings, club, managerProfile, season, actions, _hasHydrated } =
    useGameStore();
  const { updateSettings } = actions;

  const [mounted, setMounted] = React.useState(false);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  // — Appearance local state —
  const [language, setLanguage] = React.useState('en');
  const [currency, setCurrency] = React.useState('eur');
  const [dateFormat, setDateFormat] = React.useState('dmy');
  const [sidebarDensity, setSidebarDensity] = React.useState('comfortable');

  // — Regional local state —
  const [timeZone, setTimeZone] = React.useState('UTC');
  const [tempUnit, setTempUnit] = React.useState('celsius');
  const [distUnit, setDistUnit] = React.useState('km');
  const [numberFormat, setNumberFormat] = React.useState('comma');

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const showStatus = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 3000);
  };

  const primaryColor = club?.colors?.primary ?? '#10b981';
  const secondaryColor = club?.colors?.secondary ?? primaryColor;

  if (!mounted || !_hasHydrated) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <motion.div
            className="h-12 w-12 rounded-full border-4 border-primary border-t-transparent"
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          />
          <p className="text-muted-foreground font-medium">Loading preferences…</p>
        </div>
      </div>
    );
  }

  // ─── derived ──────────────────────────────────────────────────────────────

  const managerAttrs = managerProfile?.attributes ?? {};
  const attrEntries: Array<{ key: string; label: string; val: number }> = [
    { key: 'motivation', label: 'Motivation', val: managerAttrs['motivation'] ?? 70 },
    { key: 'discipline', label: 'Discipline', val: managerAttrs['discipline'] ?? 65 },
    { key: 'tactical', label: 'Tactical', val: managerAttrs['tactical'] ?? 72 },
    { key: 'mental', label: 'Mental', val: managerAttrs['mental'] ?? 68 },
  ];

  const timeZones = [
    'UTC',
    'Europe/London',
    'Europe/Madrid',
    'Europe/Berlin',
    'Europe/Rome',
    'America/New_York',
    'America/Los_Angeles',
    'America/Sao_Paulo',
    'Asia/Tokyo',
    'Australia/Sydney',
  ];

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      {/* ── Toast ── */}
      <AnimatePresence>
        {statusMessage && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-card border px-4 py-3 shadow-2xl backdrop-blur-md"
            style={{ borderColor: primaryColor }}
          >
            <CheckCircle2 className="h-5 w-5" style={{ color: primaryColor }} />
            <span className="text-sm font-semibold">{statusMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Page Header ── */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={SECTION_TRANSITION}
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border/50 pb-5"
      >
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">
            Preferences
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Personalise your interface, region, and career profile display.
          </p>
        </div>

        {club && (
          <div className="flex items-center gap-3">
            <ClubLogo
              uniqueId={club.uniqueId}
              shortName={club.shortName}
              name={club.name}
              colors={club.colors}
              className="h-12 w-12 rounded-xl bg-white p-1"
              textClassName="text-base"
            />
            <Button
              className="font-semibold text-white shadow-md border-0"
              style={{
                background: `linear-gradient(135deg, ${primaryColor}, ${secondaryColor})`,
              }}
              onClick={() => showStatus('Career progress saved!')}
            >
              <Save className="h-4 w-4 mr-2" />
              Save Career
            </Button>
          </div>
        )}
      </motion.div>

      {/* ── 1. Appearance & Theme ── */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...SECTION_TRANSITION, delay: 0.05 }}
      >
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Palette className="h-5 w-5" style={{ color: primaryColor }} />
              Appearance &amp; Theme
            </CardTitle>
            <CardDescription>
              Visual interface, language, and display format settings.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {/* Interface Theme */}
              <div className="space-y-2">
                <Label className="text-sm font-semibold flex items-center gap-1.5">
                  <Monitor className="h-3.5 w-3.5 text-muted-foreground" />
                  Interface Theme
                </Label>
                <Select
                  value={settings.theme ?? 'dark'}
                  onValueChange={(v) =>
                    updateSettings({ theme: v as 'dark' | 'light' | 'system' })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="dark">
                      <div className="flex items-center gap-2">
                        <Moon className="h-4 w-4" />
                        <span>Dark (Default)</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="light">
                      <div className="flex items-center gap-2">
                        <Sun className="h-4 w-4" />
                        <span>Light</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="system">
                      <div className="flex items-center gap-2">
                        <Monitor className="h-4 w-4" />
                        <span>System Preference</span>
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Language */}
              <div className="space-y-2">
                <Label className="text-sm font-semibold flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5 text-muted-foreground" />
                  Language
                </Label>
                <Select value={language} onValueChange={setLanguage}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="en">🇬🇧 English</SelectItem>
                    <SelectItem value="es">🇪🇸 Español</SelectItem>
                    <SelectItem value="fr">🇫🇷 Français</SelectItem>
                    <SelectItem value="de">🇩🇪 Deutsch</SelectItem>
                    <SelectItem value="it">🇮🇹 Italiano</SelectItem>
                    <SelectItem value="pt">🇵🇹 Português</SelectItem>
                    <SelectItem value="ja">🇯🇵 日本語</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Currency Format */}
              <div className="space-y-2">
                <Label className="text-sm font-semibold flex items-center gap-1.5">
                  <DollarSign className="h-3.5 w-3.5 text-muted-foreground" />
                  Currency Format
                </Label>
                <Select value={currency} onValueChange={setCurrency}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="eur">€ EUR – Euro</SelectItem>
                    <SelectItem value="gbp">£ GBP – British Pound</SelectItem>
                    <SelectItem value="usd">$ USD – US Dollar</SelectItem>
                    <SelectItem value="jpy">¥ JPY – Japanese Yen</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Date Format */}
              <div className="space-y-2">
                <Label className="text-sm font-semibold flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                  Date Format
                </Label>
                <Select value={dateFormat} onValueChange={setDateFormat}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="dmy">DD/MM/YYYY</SelectItem>
                    <SelectItem value="mdy">MM/DD/YYYY</SelectItem>
                    <SelectItem value="ymd">YYYY-MM-DD</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Sidebar Density */}
              <div className="space-y-2">
                <Label className="text-sm font-semibold flex items-center gap-1.5">
                  <LayoutDashboard className="h-3.5 w-3.5 text-muted-foreground" />
                  Sidebar Density
                </Label>
                <Select value={sidebarDensity} onValueChange={setSidebarDensity}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="comfortable">Comfortable</SelectItem>
                    <SelectItem value="compact">Compact</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* ── 2. Club Profile Summary ── */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...SECTION_TRANSITION, delay: 0.1 }}
      >
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" style={{ color: primaryColor }} />
              Club Profile Summary
            </CardTitle>
            <CardDescription>
              Current appointed club and career snapshot.
            </CardDescription>
          </CardHeader>

          <CardContent>
            {club ? (
              <div className="space-y-4">
                {/* Club identity row */}
                <div
                  className="flex items-center gap-4 p-4 rounded-xl border border-border/50 bg-card/60"
                  style={{ borderColor: `${primaryColor}30` }}
                >
                  <ClubLogo
                    uniqueId={club.uniqueId}
                    shortName={club.shortName}
                    name={club.name}
                    colors={club.colors}
                    className="h-12 w-12 rounded-xl bg-white p-1"
                    textClassName="text-base"
                  />
                  <div className="min-w-0">
                    <h3 className="font-bold text-lg leading-tight truncate">
                      {club.name}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      {club.league ?? 'League'} &bull;{' '}
                      {[club.city, club.nation].filter(Boolean).join(', ')}
                    </p>
                  </div>
                  <Badge
                    className="ml-auto shrink-0 text-white"
                    style={{ backgroundColor: primaryColor }}
                  >
                    Active
                  </Badge>
                </div>

                {/* Stats grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <StatCell
                    label="Stadium"
                    value={club.stadium?.name ?? `${club.name} Stadium`}
                  />
                  <StatCell
                    label="Reputation"
                    value={`${club.reputation ?? 0} / 100`}
                    accent={primaryColor}
                  />
                  <StatCell
                    label="League"
                    value={club.league ?? '—'}
                  />
                  <StatCell
                    label="Season"
                    value={season ?? '2024/25'}
                  />
                  <StatCell
                    label="Balance"
                    value={
                      club.finances?.balance != null
                        ? formatBalance(club.finances.balance, currency)
                        : '—'
                    }
                    accent={
                      (club.finances?.balance ?? 0) < 0 ? '#ef4444' : '#22c55e'
                    }
                  />
                  <StatCell
                    label="Location"
                    value={[club.city, club.nation]
                      .filter(Boolean)
                      .join(', ') || '—'}
                  />
                </div>
              </div>
            ) : (
              <div className="py-10 flex flex-col items-center gap-3 text-muted-foreground">
                <Building2 className="h-10 w-10 opacity-30" />
                <p className="text-sm font-medium">No club appointed</p>
                <p className="text-xs text-center max-w-xs">
                  Start a new career to appoint a club and your profile summary
                  will appear here.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* ── 3. Manager Profile ── */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...SECTION_TRANSITION, delay: 0.15 }}
      >
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" style={{ color: primaryColor }} />
              Manager Profile
            </CardTitle>
            <CardDescription>
              Your coaching identity, credentials, and attribute overview.
            </CardDescription>
          </CardHeader>

          <CardContent>
            {managerProfile ? (
              <div className="grid gap-6 md:grid-cols-2">
                {/* Identity column */}
                <div className="space-y-1 divide-y divide-border/40">
                  <RowItem
                    icon={User}
                    label="Full Name"
                    value={`${managerProfile.firstName} ${managerProfile.lastName}`}
                    accent={primaryColor}
                  />
                  <RowItem
                    icon={Flag}
                    label="Nationality"
                    value={managerProfile.nationality ?? '—'}
                    accent={primaryColor}
                  />
                  <RowItem
                    icon={Target}
                    label="Preferred Formation"
                    value={
                      <Badge
                        variant="outline"
                        className="font-mono text-xs"
                        style={{ borderColor: primaryColor, color: primaryColor }}
                      >
                        {managerProfile.preferredFormation ?? '4-4-2'}
                      </Badge>
                    }
                    accent={primaryColor}
                  />
                  <RowItem
                    icon={Award}
                    label="Coaching License"
                    value={
                      <Badge variant="secondary" className="text-xs">
                        {managerProfile.coachingLicense ?? 'UEFA Pro'}
                      </Badge>
                    }
                    accent={primaryColor}
                  />
                  <RowItem
                    icon={Briefcase}
                    label="Playing Experience"
                    value={managerProfile.playingExperience ?? 'Amateur'}
                    accent={primaryColor}
                  />
                </div>

                {/* Attribute bars column */}
                <div className="space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-2">
                    Attribute Overview
                  </p>
                  {attrEntries.map(({ key, label, val }) => (
                    <div key={key} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">{label}</span>
                        <span className="font-semibold tabular-nums">{val}</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                        <motion.div
                          className="h-full rounded-full"
                          style={{ backgroundColor: primaryColor }}
                          initial={{ width: 0 }}
                          animate={{ width: `${val}%` }}
                          transition={{ duration: 0.6, ease: 'easeOut', delay: 0.2 }}
                        />
                      </div>
                    </div>
                  ))}

                  {/* Reputation stars */}
                  <Separator className="my-2" />
                  <div className="flex items-center gap-2">
                    <Star
                      className="h-4 w-4 fill-current"
                      style={{ color: primaryColor }}
                    />
                    <span className="text-sm font-semibold">
                      Reputation:{' '}
                      {managerProfile.reputation != null
                        ? `${managerProfile.reputation} / 100`
                        : 'Unknown'}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-10 flex flex-col items-center gap-3 text-muted-foreground">
                <User className="h-10 w-10 opacity-30" />
                <p className="text-sm font-medium">No manager profile found</p>
                <p className="text-xs text-center max-w-xs">
                  Complete the career setup wizard to build your manager profile.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* ── 4. Regional & Format ── */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...SECTION_TRANSITION, delay: 0.2 }}
      >
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Globe className="h-5 w-5" style={{ color: primaryColor }} />
              Regional &amp; Format
            </CardTitle>
            <CardDescription>
              Time zone, units, and number formatting preferences.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {/* Time Zone */}
              <div className="space-y-2">
                <Label className="text-sm font-semibold flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                  Time Zone
                </Label>
                <Select value={timeZone} onValueChange={setTimeZone}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {timeZones.map((tz) => (
                      <SelectItem key={tz} value={tz}>
                        {tz}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Temperature Unit */}
              <div className="space-y-2">
                <Label className="text-sm font-semibold flex items-center gap-1.5">
                  <Thermometer className="h-3.5 w-3.5 text-muted-foreground" />
                  Temperature
                </Label>
                <Select value={tempUnit} onValueChange={setTempUnit}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="celsius">°C – Celsius</SelectItem>
                    <SelectItem value="fahrenheit">°F – Fahrenheit</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Distance Unit */}
              <div className="space-y-2">
                <Label className="text-sm font-semibold flex items-center gap-1.5">
                  <Ruler className="h-3.5 w-3.5 text-muted-foreground" />
                  Distance
                </Label>
                <Select value={distUnit} onValueChange={setDistUnit}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="km">km – Kilometres</SelectItem>
                    <SelectItem value="miles">mi – Miles</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Number Format */}
              <div className="space-y-2">
                <Label className="text-sm font-semibold flex items-center gap-1.5">
                  <Hash className="h-3.5 w-3.5 text-muted-foreground" />
                  Number Format
                </Label>
                <Select value={numberFormat} onValueChange={setNumberFormat}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="comma">1,234.56 (EN)</SelectItem>
                    <SelectItem value="period">1.234,56 (EU)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Preview row */}
            <div className="mt-5 p-3 rounded-xl bg-muted/40 border border-border/40 flex flex-wrap gap-4 text-xs text-muted-foreground">
              <span>
                <span className="font-semibold text-foreground">Preview: </span>
                {numberFormat === 'comma' ? '1,234.56' : '1.234,56'} &nbsp;|&nbsp;
                {tempUnit === 'celsius' ? '21 °C' : '70 °F'} &nbsp;|&nbsp;
                {distUnit === 'km' ? '10 km' : '6.2 mi'} &nbsp;|&nbsp;
                {new Date().toLocaleDateString(
                  dateFormat === 'mdy' ? 'en-US' : 'en-GB',
                  { year: 'numeric', month: '2-digit', day: '2-digit' }
                )}
              </span>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
