'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import {
  Volume2,
  VolumeX,
  Users,
  Zap,
  Mic2,
  MousePointerClick,
  Waves,
  Music2,
  Wind,
  Headphones,
} from 'lucide-react';
import { useGameStore } from '@/store';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import { Slider } from '@/components/ui/Slider';
import { Label } from '@/components/ui/Label';
import { Separator } from '@/components/ui/Separator';
import { cn } from '@/lib/utils';

// ─── Animation variants ───────────────────────────────────────────────────────
const fadeUp = {
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
};

// ─── Slider row component ─────────────────────────────────────────────────────
interface SliderRowProps {
  icon: React.ReactNode;
  label: string;
  description: string;
  value: number;
  onChange: (val: number) => void;
  disabled?: boolean;
  primaryColor: string;
}

function SliderRow({
  icon,
  label,
  description,
  value,
  onChange,
  disabled,
  primaryColor,
}: SliderRowProps) {
  return (
    <div className={cn('space-y-1.5 transition-opacity duration-300', disabled && 'opacity-40 pointer-events-none')}>
      <div className="flex items-center gap-2.5">
        <span style={{ color: primaryColor }} className="shrink-0">
          {icon}
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <Label className="text-sm font-semibold leading-none">{label}</Label>
            <Badge variant="outline" className="font-mono text-[11px] px-2 py-0.5 ml-2 shrink-0">
              {value}%
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5 leading-snug">{description}</p>
        </div>
      </div>
      <div className="pl-7">
        <Slider
          value={[value]}
          onValueChange={([v]) => onChange(v)}
          min={0}
          max={100}
          step={1}
          className="w-full"
        />
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function AudioSettingsPage() {
  const { settings, club, actions } = useGameStore();
  const { updateSettings } = actions;

  const primaryColor = club?.colors?.primary || '#10b981';

  // Master
  const [masterVolume, setMasterVolume] = React.useState(80);

  // Volume channels
  const [crowdVolume, setCrowdVolume] = React.useState(70);
  const [sfxVolume, setSfxVolume] = React.useState(75);
  const [commentaryVolume, setCommentaryVolume] = React.useState(65);
  const [uiVolume, setUiVolume] = React.useState(60);

  // Audio quality
  const [audioQuality, setAudioQuality] = React.useState('standard');
  const [surroundSound, setSurroundSound] = React.useState(false);
  const [dynamicRange, setDynamicRange] = React.useState('normal');

  // Stadium atmosphere
  const [homeCrowdIntensity, setHomeCrowdIntensity] = React.useState(85);
  const [awayCrowdIntensity, setAwayCrowdIntensity] = React.useState(50);
  const [chantFrequency, setChantFrequency] = React.useState('frequent');
  const [pitchSounds, setPitchSounds] = React.useState(true);

  const isMuted = !settings.soundEnabled;

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      {/* ── Page Header ──────────────────────────────────────────────────────── */}
      <motion.div
        {...fadeUp}
        transition={{ duration: 0.35 }}
        className="flex items-center gap-4 border-b border-border/50 pb-5"
      >
        <div
          className="h-11 w-11 rounded-xl flex items-center justify-center shrink-0 shadow-sm"
          style={{ background: `${primaryColor}22`, color: primaryColor }}
        >
          {isMuted ? <VolumeX className="h-6 w-6" /> : <Volume2 className="h-6 w-6" />}
        </div>
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Audio</h1>
          <p className="text-muted-foreground mt-0.5 text-sm">
            Configure stadium atmosphere, volume channels, and audio quality.
          </p>
        </div>
      </motion.div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* ── 1. Master Audio ───────────────────────────────────────────────── */}
        <motion.div {...fadeUp} transition={{ duration: 0.35, delay: 0.05 }}>
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Volume2 className="h-5 w-5" style={{ color: primaryColor }} />
                Master Audio
              </CardTitle>
              <CardDescription>Global audio toggle and master volume level</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* Mute toggle */}
              <div className="flex items-center justify-between gap-4 p-3 rounded-xl bg-muted/40 border border-border/40">
                <div className="flex items-center gap-3">
                  {isMuted ? (
                    <VolumeX className="h-5 w-5 text-muted-foreground shrink-0" />
                  ) : (
                    <Volume2 className="h-5 w-5 shrink-0" style={{ color: primaryColor }} />
                  )}
                  <div>
                    <Label className="text-sm font-semibold">Sound Enabled</Label>
                    <p className="text-xs text-muted-foreground">
                      {isMuted ? 'All audio is muted' : 'Audio is active'}
                    </p>
                  </div>
                </div>
                <Switch
                  checked={settings.soundEnabled}
                  onCheckedChange={(v) => updateSettings({ soundEnabled: v })}
                />
              </div>

              <Separator />

              {/* Master volume slider */}
              <SliderRow
                icon={<Waves className="h-4 w-4" />}
                label="Master Volume"
                description="Overall loudness ceiling for all audio channels"
                value={masterVolume}
                onChange={setMasterVolume}
                disabled={isMuted}
                primaryColor={primaryColor}
              />
            </CardContent>
          </Card>
        </motion.div>

        {/* ── 2. Volume Channels ────────────────────────────────────────────── */}
        <motion.div {...fadeUp} transition={{ duration: 0.35, delay: 0.1 }}>
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Headphones className="h-5 w-5" style={{ color: primaryColor }} />
                Volume Channels
              </CardTitle>
              <CardDescription>Fine-tune individual audio layer levels</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <SliderRow
                icon={<Users className="h-4 w-4" />}
                label="Crowd Atmosphere"
                description="Stadium ambience, supporter chants & crowd roar"
                value={crowdVolume}
                onChange={setCrowdVolume}
                disabled={isMuted}
                primaryColor={primaryColor}
              />
              <Separator />
              <SliderRow
                icon={<Zap className="h-4 w-4" />}
                label="Sound Effects"
                description="Whistle, ball kick, tackle impacts & celebrations"
                value={sfxVolume}
                onChange={setSfxVolume}
                disabled={isMuted}
                primaryColor={primaryColor}
              />
              <Separator />
              <SliderRow
                icon={<Mic2 className="h-4 w-4" />}
                label="Commentary"
                description="Live match narration and pundit analysis"
                value={commentaryVolume}
                onChange={setCommentaryVolume}
                disabled={isMuted}
                primaryColor={primaryColor}
              />
              <Separator />
              <SliderRow
                icon={<MousePointerClick className="h-4 w-4" />}
                label="UI Sounds"
                description="Button clicks, menu transitions & notifications"
                value={uiVolume}
                onChange={setUiVolume}
                disabled={isMuted}
                primaryColor={primaryColor}
              />
            </CardContent>
          </Card>
        </motion.div>

        {/* ── 3. Audio Quality ──────────────────────────────────────────────── */}
        <motion.div {...fadeUp} transition={{ duration: 0.35, delay: 0.15 }}>
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Music2 className="h-5 w-5" style={{ color: primaryColor }} />
                Audio Quality
              </CardTitle>
              <CardDescription>Rendering fidelity and spatial audio settings</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* Audio quality select */}
              <div className="space-y-2">
                <Label className="text-sm font-semibold">Audio Quality</Label>
                <Select value={audioQuality} onValueChange={setAudioQuality}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low — Saves CPU resources</SelectItem>
                    <SelectItem value="standard">Standard — Balanced performance</SelectItem>
                    <SelectItem value="high">High Fidelity — Best audio experience</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Higher quality uses more CPU. Recommended: Standard.
                </p>
              </div>

              <Separator />

              {/* Surround Sound toggle */}
              <div className="flex items-center justify-between gap-4">
                <div>
                  <Label className="text-sm font-semibold">Surround Sound</Label>
                  <p className="text-xs text-muted-foreground">
                    Spatial 3D audio for headphones and surround speakers
                  </p>
                </div>
                <Switch checked={surroundSound} onCheckedChange={setSurroundSound} />
              </div>

              <Separator />

              {/* Dynamic range select */}
              <div className="space-y-2">
                <Label className="text-sm font-semibold">Dynamic Range</Label>
                <Select value={dynamicRange} onValueChange={setDynamicRange}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="compressed">Compressed — Reduced variation</SelectItem>
                    <SelectItem value="normal">Normal — Balanced dynamics</SelectItem>
                    <SelectItem value="full">Full — Cinema-grade range</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Compressed is ideal for noisy environments. Full for home theatre.
                </p>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* ── 4. Stadium Atmosphere ─────────────────────────────────────────── */}
        <motion.div {...fadeUp} transition={{ duration: 0.35, delay: 0.2 }}>
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Wind className="h-5 w-5" style={{ color: primaryColor }} />
                Stadium Atmosphere
              </CardTitle>
              <CardDescription>Crowd behaviour, chant patterns, and pitch audio</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* Home crowd intensity */}
              <SliderRow
                icon={<Users className="h-4 w-4" />}
                label="Home Crowd Intensity"
                description="Passionate roar of your home supporters"
                value={homeCrowdIntensity}
                onChange={setHomeCrowdIntensity}
                disabled={isMuted}
                primaryColor={primaryColor}
              />

              <Separator />

              {/* Away crowd intensity */}
              <SliderRow
                icon={<Users className="h-4 w-4" />}
                label="Away Crowd Intensity"
                description="Visiting fan section noise and travelling support"
                value={awayCrowdIntensity}
                onChange={setAwayCrowdIntensity}
                disabled={isMuted}
                primaryColor={primaryColor}
              />

              <Separator />

              {/* Chant frequency */}
              <div className={cn('space-y-2 transition-opacity duration-300', isMuted && 'opacity-40 pointer-events-none')}>
                <Label className="text-sm font-semibold">Chant Frequency</Label>
                <Select value={chantFrequency} onValueChange={setChantFrequency}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="off">Off — Silence from the stands</SelectItem>
                    <SelectItem value="occasional">Occasional — Sporadic bursts</SelectItem>
                    <SelectItem value="frequent">Frequent — Regular supporter songs</SelectItem>
                    <SelectItem value="constant">Constant — Non-stop atmosphere</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  How often supporter chants and songs play during a match.
                </p>
              </div>

              <Separator />

              {/* Pitch sounds toggle */}
              <div className={cn('flex items-center justify-between gap-4 transition-opacity duration-300', isMuted && 'opacity-40 pointer-events-none')}>
                <div>
                  <Label className="text-sm font-semibold">Pitch Sounds</Label>
                  <p className="text-xs text-muted-foreground">
                    Ball contact, grass friction, and player movement audio
                  </p>
                </div>
                <Switch
                  checked={pitchSounds}
                  onCheckedChange={setPitchSounds}
                  disabled={isMuted}
                />
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
