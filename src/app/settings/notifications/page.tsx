'use client'

import React, { useState } from 'react'
import { motion } from 'framer-motion'
import {
  Bell,
  BellOff,
  Trophy,
  Users,
  HeartPulse,
  Building2,
  Send,
  Siren,
  Calendar,
  ArrowRightLeft,
  Clock,
  FileText,
  GraduationCap,
  Briefcase,
  Mic2,
  Activity,
  TrendingUp,
  Zap,
  Volume2,
  Hash,
  Timer,
  ClipboardList,
  AlertTriangle,
  UserCheck,
  Search,
  RefreshCw,
} from 'lucide-react'
import { useGameStore } from '@/store'
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardDescription,
} from '@/components/ui/Card'
import { Switch } from '@/components/ui/Switch'
import { Label } from '@/components/ui/Label'
import { Badge } from '@/components/ui/Badge'
import { Separator } from '@/components/ui/Separator'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/Select'
import { cn } from '@/lib/utils'

// ─── Types ───────────────────────────────────────────────────────────────────

interface NotificationRow {
  id: string
  icon: React.ReactNode
  label: string
  description: string
  key: string
}

// ─── Notification Row Component ───────────────────────────────────────────────

function NotifRow({
  icon,
  label,
  description,
  checked,
  onCheckedChange,
  disabled,
  primaryColor,
}: {
  icon: React.ReactNode
  label: string
  description: string
  checked: boolean
  onCheckedChange: (v: boolean) => void
  disabled?: boolean
  primaryColor: string
}) {
  return (
    <div
      className={cn(
        'flex items-start justify-between gap-4 py-3 transition-opacity duration-300',
        disabled && 'opacity-40 pointer-events-none',
      )}
    >
      <div className="flex items-start gap-3 min-w-0">
        <div
          className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
          style={{ backgroundColor: `${primaryColor}20`, color: primaryColor }}
        >
          {icon}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground leading-tight">{label}</p>
          <p className="text-xs text-muted-foreground mt-0.5 leading-snug">{description}</p>
        </div>
      </div>
      <Switch
        checked={checked}
        onCheckedChange={onCheckedChange}
        className="mt-0.5 shrink-0"
        style={
          checked
            ? ({ '--switch-bg': primaryColor } as React.CSSProperties)
            : undefined
        }
      />
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function NotificationsPage() {
  const { settings, club, actions } = useGameStore()
  const primaryColor = club?.colors?.primary || '#10b981'
  const masterEnabled = settings?.notificationsEnabled ?? true

  // ── Match & Competition ──
  const [matchResults, setMatchResults] = useState(true)
  const [leagueTableUpdates, setLeagueTableUpdates] = useState(true)
  const [cupDrawAnnouncements, setCupDrawAnnouncements] = useState(true)
  const [fixtureScheduleChanges, setFixtureScheduleChanges] = useState(true)

  // ── Squad & Transfers ──
  const [transferWindowActivity, setTransferWindowActivity] = useState(true)
  const [transferDeadlineAlerts, setTransferDeadlineAlerts] = useState(true)
  const [contractExpiryWarnings, setContractExpiryWarnings] = useState(true)
  const [playerAvailabilityUpdates, setPlayerAvailabilityUpdates] = useState(true)
  const [scoutingReports, setScoutingReports] = useState(false)

  // ── Medical & Fitness ──
  const [injuryReports, setInjuryReports] = useState(true)
  const [recoveryMilestones, setRecoveryMilestones] = useState(true)
  const [fitnessConcernAlerts, setFitnessConcernAlerts] = useState(true)

  // ── Club Management ──
  const [boardConfidenceAlerts, setBoardConfidenceAlerts] = useState(true)
  const [financialReports, setFinancialReports] = useState(false)
  const [youthAcademyIntake, setYouthAcademyIntake] = useState(true)
  const [staffContractUpdates, setStaffContractUpdates] = useState(false)
  const [pressConferenceReminders, setPressConferenceReminders] = useState(true)

  // ── Delivery ──
  const [deliveryTiming, setDeliveryTiming] = useState('immediate')
  const [notifSound, setNotifSound] = useState(true)
  const [badgeCount, setBadgeCount] = useState(true)

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.07 } },
  }

  const itemVariants = {
    hidden: { opacity: 0, y: 16 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.35 } },
  }

  return (
    <motion.div
      className="space-y-6 pb-10"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* ── Page Header ─────────────────────────────────────────────────── */}
      <motion.div variants={itemVariants} className="flex items-center gap-4">
        <div
          className="flex h-12 w-12 items-center justify-center rounded-2xl shadow-lg"
          style={{ backgroundColor: `${primaryColor}25` }}
        >
          <Bell className="h-6 w-6" style={{ color: primaryColor }} />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Notifications</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Control which events alert you during your season
          </p>
        </div>
        {masterEnabled ? (
          <Badge
            className="ml-auto text-xs"
            style={{ backgroundColor: `${primaryColor}20`, color: primaryColor, borderColor: `${primaryColor}40` }}
          >
            Active
          </Badge>
        ) : (
          <Badge variant="secondary" className="ml-auto text-xs">
            Paused
          </Badge>
        )}
      </motion.div>

      {/* ── Master Notifications ─────────────────────────────────────────── */}
      <motion.div variants={itemVariants}>
        <Card className="glass-card border-0">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {masterEnabled ? (
                  <Bell className="h-4 w-4" style={{ color: primaryColor }} />
                ) : (
                  <BellOff className="h-4 w-4 text-muted-foreground" />
                )}
                <CardTitle className="text-base">Master Notifications</CardTitle>
              </div>
              <Switch
                checked={masterEnabled}
                onCheckedChange={(v) => actions.updateSettings({ notificationsEnabled: v })}
              />
            </div>
            <CardDescription className="text-xs mt-1">
              {masterEnabled
                ? 'All notification categories are active. Toggle individual alerts below.'
                : 'All notifications are paused. Enable to restore individual category settings.'}
            </CardDescription>
          </CardHeader>
          {!masterEnabled && (
            <CardContent className="pt-0">
              <div className="flex items-center gap-2 rounded-lg bg-muted/40 px-3 py-2">
                <BellOff className="h-4 w-4 text-muted-foreground shrink-0" />
                <p className="text-xs text-muted-foreground">
                  Notifications are currently silenced. No alerts will be delivered until master notifications are re-enabled.
                </p>
              </div>
            </CardContent>
          )}
        </Card>
      </motion.div>

      {/* ── Match & Competition ──────────────────────────────────────────── */}
      <motion.div
        variants={itemVariants}
        className={cn('transition-opacity duration-300', !masterEnabled && 'opacity-50')}
      >
        <Card className="glass-card border-0">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <Trophy className="h-4 w-4" style={{ color: primaryColor }} />
              <CardTitle className="text-base">Match &amp; Competition</CardTitle>
            </div>
            <CardDescription className="text-xs">
              Alerts related to fixtures, results, and competitive standings
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0 divide-y divide-border/40">
            <NotifRow
              icon={<Zap className="h-3.5 w-3.5" />}
              label="Match Results"
              description="Instant notification when a match ends"
              checked={matchResults}
              onCheckedChange={setMatchResults}
              disabled={!masterEnabled}
              primaryColor={primaryColor}
            />
            <NotifRow
              icon={<TrendingUp className="h-3.5 w-3.5" />}
              label="League Table Updates"
              description="Rankings refreshed after matchday"
              checked={leagueTableUpdates}
              onCheckedChange={setLeagueTableUpdates}
              disabled={!masterEnabled}
              primaryColor={primaryColor}
            />
            <NotifRow
              icon={<ClipboardList className="h-3.5 w-3.5" />}
              label="Cup Draw Announcements"
              description="New bracket assignments and opponents"
              checked={cupDrawAnnouncements}
              onCheckedChange={setCupDrawAnnouncements}
              disabled={!masterEnabled}
              primaryColor={primaryColor}
            />
            <NotifRow
              icon={<Calendar className="h-3.5 w-3.5" />}
              label="Fixture Schedule Changes"
              description="Postponements, rescheduled fixtures"
              checked={fixtureScheduleChanges}
              onCheckedChange={setFixtureScheduleChanges}
              disabled={!masterEnabled}
              primaryColor={primaryColor}
            />
          </CardContent>
        </Card>
      </motion.div>

      {/* ── Squad & Transfers ────────────────────────────────────────────── */}
      <motion.div
        variants={itemVariants}
        className={cn('transition-opacity duration-300', !masterEnabled && 'opacity-50')}
      >
        <Card className="glass-card border-0">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4" style={{ color: primaryColor }} />
              <CardTitle className="text-base">Squad &amp; Transfers</CardTitle>
            </div>
            <CardDescription className="text-xs">
              Player movements, contract events, and scouting intel
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0 divide-y divide-border/40">
            <NotifRow
              icon={<ArrowRightLeft className="h-3.5 w-3.5" />}
              label="Transfer Window Activity"
              description="Incoming bids, loan requests, completed deals"
              checked={transferWindowActivity}
              onCheckedChange={setTransferWindowActivity}
              disabled={!masterEnabled}
              primaryColor={primaryColor}
            />
            <NotifRow
              icon={<Timer className="h-3.5 w-3.5" />}
              label="Transfer Deadline Alerts"
              description="24-hour and 1-hour deadline reminders"
              checked={transferDeadlineAlerts}
              onCheckedChange={setTransferDeadlineAlerts}
              disabled={!masterEnabled}
              primaryColor={primaryColor}
            />
            <NotifRow
              icon={<AlertTriangle className="h-3.5 w-3.5" />}
              label="Contract Expiry Warnings"
              description="Players entering final 6 months of contract"
              checked={contractExpiryWarnings}
              onCheckedChange={setContractExpiryWarnings}
              disabled={!masterEnabled}
              primaryColor={primaryColor}
            />
            <NotifRow
              icon={<UserCheck className="h-3.5 w-3.5" />}
              label="Player Availability Updates"
              description="Return from loan, end of suspension"
              checked={playerAvailabilityUpdates}
              onCheckedChange={setPlayerAvailabilityUpdates}
              disabled={!masterEnabled}
              primaryColor={primaryColor}
            />
            <NotifRow
              icon={<Search className="h-3.5 w-3.5" />}
              label="Scouting Reports"
              description="New reports from scouts in the field"
              checked={scoutingReports}
              onCheckedChange={setScoutingReports}
              disabled={!masterEnabled}
              primaryColor={primaryColor}
            />
          </CardContent>
        </Card>
      </motion.div>

      {/* ── Medical & Fitness ────────────────────────────────────────────── */}
      <motion.div
        variants={itemVariants}
        className={cn('transition-opacity duration-300', !masterEnabled && 'opacity-50')}
      >
        <Card className="glass-card border-0">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <HeartPulse className="h-4 w-4" style={{ color: primaryColor }} />
              <CardTitle className="text-base">Medical &amp; Fitness</CardTitle>
            </div>
            <CardDescription className="text-xs">
              Injuries, recovery progress, and player fitness concerns
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0 divide-y divide-border/40">
            <NotifRow
              icon={<Siren className="h-3.5 w-3.5" />}
              label="Injury Reports"
              description="New injuries reported from training or match"
              checked={injuryReports}
              onCheckedChange={setInjuryReports}
              disabled={!masterEnabled}
              primaryColor={primaryColor}
            />
            <NotifRow
              icon={<RefreshCw className="h-3.5 w-3.5" />}
              label="Recovery Milestones"
              description="Player returning to fitness ahead of schedule"
              checked={recoveryMilestones}
              onCheckedChange={setRecoveryMilestones}
              disabled={!masterEnabled}
              primaryColor={primaryColor}
            />
            <NotifRow
              icon={<Activity className="h-3.5 w-3.5" />}
              label="Fitness Concern Alerts"
              description="Player fatigue or fitness deterioration"
              checked={fitnessConcernAlerts}
              onCheckedChange={setFitnessConcernAlerts}
              disabled={!masterEnabled}
              primaryColor={primaryColor}
            />
          </CardContent>
        </Card>
      </motion.div>

      {/* ── Club Management ──────────────────────────────────────────────── */}
      <motion.div
        variants={itemVariants}
        className={cn('transition-opacity duration-300', !masterEnabled && 'opacity-50')}
      >
        <Card className="glass-card border-0">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4" style={{ color: primaryColor }} />
              <CardTitle className="text-base">Club Management</CardTitle>
            </div>
            <CardDescription className="text-xs">
              Board relations, finances, academy, and staff events
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0 divide-y divide-border/40">
            <NotifRow
              icon={<TrendingUp className="h-3.5 w-3.5" />}
              label="Board Confidence Alerts"
              description="Board satisfaction changes significantly"
              checked={boardConfidenceAlerts}
              onCheckedChange={setBoardConfidenceAlerts}
              disabled={!masterEnabled}
              primaryColor={primaryColor}
            />
            <NotifRow
              icon={<FileText className="h-3.5 w-3.5" />}
              label="Financial Reports"
              description="Monthly club finances summary"
              checked={financialReports}
              onCheckedChange={setFinancialReports}
              disabled={!masterEnabled}
              primaryColor={primaryColor}
            />
            <NotifRow
              icon={<GraduationCap className="h-3.5 w-3.5" />}
              label="Youth Academy Intake"
              description="Annual youth players available for promotion"
              checked={youthAcademyIntake}
              onCheckedChange={setYouthAcademyIntake}
              disabled={!masterEnabled}
              primaryColor={primaryColor}
            />
            <NotifRow
              icon={<Briefcase className="h-3.5 w-3.5" />}
              label="Staff Contract Updates"
              description="Coaching staff contract alerts"
              checked={staffContractUpdates}
              onCheckedChange={setStaffContractUpdates}
              disabled={!masterEnabled}
              primaryColor={primaryColor}
            />
            <NotifRow
              icon={<Mic2 className="h-3.5 w-3.5" />}
              label="Press Conference Reminders"
              description="Upcoming press event in 24 hours"
              checked={pressConferenceReminders}
              onCheckedChange={setPressConferenceReminders}
              disabled={!masterEnabled}
              primaryColor={primaryColor}
            />
          </CardContent>
        </Card>
      </motion.div>

      {/* ── Notification Delivery ────────────────────────────────────────── */}
      <motion.div
        variants={itemVariants}
        className={cn('transition-opacity duration-300', !masterEnabled && 'opacity-50')}
      >
        <Card className="glass-card border-0">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <Send className="h-4 w-4" style={{ color: primaryColor }} />
              <CardTitle className="text-base">Notification Delivery</CardTitle>
            </div>
            <CardDescription className="text-xs">
              Control how and when you receive alerts
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-2 space-y-5">
            {/* Delivery timing */}
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                  style={{ backgroundColor: `${primaryColor}20`, color: primaryColor }}
                >
                  <Clock className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground leading-tight">Delivery Timing</p>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-snug">
                    Choose when batched alerts are delivered to you
                  </p>
                </div>
              </div>
              <Select
                value={deliveryTiming}
                onValueChange={setDeliveryTiming}
                disabled={!masterEnabled}
              >
                <SelectTrigger className="w-44 h-8 text-xs shrink-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="immediate" className="text-xs">Immediate</SelectItem>
                  <SelectItem value="end-of-matchweek" className="text-xs">End of Match Week</SelectItem>
                  <SelectItem value="daily-digest" className="text-xs">Daily Digest</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Separator className="opacity-40" />

            {/* Notification sound */}
            <NotifRow
              icon={<Volume2 className="h-3.5 w-3.5" />}
              label="Notification Sound"
              description="Play a sound when new alerts arrive"
              checked={notifSound}
              onCheckedChange={setNotifSound}
              disabled={!masterEnabled}
              primaryColor={primaryColor}
            />

            <Separator className="opacity-40" />

            {/* Badge count */}
            <NotifRow
              icon={<Hash className="h-3.5 w-3.5" />}
              label="Badge Count"
              description="Show unread notification count on the sidebar icon"
              checked={badgeCount}
              onCheckedChange={setBadgeCount}
              disabled={!masterEnabled}
              primaryColor={primaryColor}
            />
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  )
}
