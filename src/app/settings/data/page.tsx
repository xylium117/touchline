'use client'

import React, { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  HardDrive,
  Save,
  Upload,
  Download,
  Trash2,
  RefreshCw,
  CheckCircle,
  AlertTriangle,
  Clock,
  Database,
  Image as ImageIcon,
  XCircle,
} from 'lucide-react'
import { useGameStore } from '@/store'
import { Button } from '@/components/ui/Button'
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardDescription,
} from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Switch } from '@/components/ui/Switch'
import { Slider } from '@/components/ui/Slider'
import { Label } from '@/components/ui/Label'
import { Input } from '@/components/ui/Input'
import { Separator } from '@/components/ui/Separator'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/Dialog'
import { ClubLogo } from '@/components/club/ClubLogo'
import { formatDate } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { useRouter } from 'next/navigation'

type ToastType = 'success' | 'error'

interface Toast {
  message: string
  type: ToastType
}

export default function DataSettingsPage() {
  const router = useRouter()
  const {
    settings,
    club,
    saveSlots,
    currentSaveSlot,
    actions,
    _hasHydrated,
  } = useGameStore((s) => ({
    settings: s.settings,
    club: s.club,
    saveSlots: s.saveSlots,
    currentSaveSlot: s.currentSaveSlot,
    actions: s.actions,
    _hasHydrated: s._hasHydrated,
  }))

  const primaryColor = club?.colors?.primary || '#10b981'

  const [toast, setToast] = useState<Toast | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Save name modal
  const [saveModalOpen, setSaveModalOpen] = useState(false)
  const [saveModalSlot, setSaveModalSlot] = useState<number | null>(null)
  const [saveSlotName, setSaveSlotName] = useState('')

  // Load confirm
  const [loadConfirmOpen, setLoadConfirmOpen] = useState(false)
  const [loadConfirmSlot, setLoadConfirmSlot] = useState<number | null>(null)

  // Delete confirm
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [deleteConfirmSlot, setDeleteConfirmSlot] = useState<number | null>(null)

  // Reset career confirm
  const [resetCareerOpen, setResetCareerOpen] = useState(false)

  // Wipe storage confirm
  const [wipeStorageOpen, setWipeStorageOpen] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)

  const showToast = (message: string, type: ToastType = 'success') => {
    if (toastTimer.current) clearTimeout(toastTimer.current)
    setToast({ message, type })
    toastTimer.current = setTimeout(() => setToast(null), 3500)
  }

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current)
    }
  }, [])

  const handleSaveClick = (index: number) => {
    setSaveModalSlot(index)
    setSaveSlotName(saveSlots?.[index]?.name || `Save ${index + 1}`)
    setSaveModalOpen(true)
  }

  const handleSaveConfirm = async () => {
    if (saveModalSlot === null) return
    try {
      await actions.saveToSlot(saveModalSlot, saveSlotName || undefined)
      showToast(`Saved to slot ${saveModalSlot + 1}`)
    } catch {
      showToast('Failed to save', 'error')
    }
    setSaveModalOpen(false)
    setSaveModalSlot(null)
    setSaveSlotName('')
  }

  const handleLoadConfirm = async () => {
    if (loadConfirmSlot === null) return
    try {
      await actions.loadFromSlot(loadConfirmSlot)
      showToast(`Loaded save slot ${loadConfirmSlot + 1}`)
    } catch {
      showToast('Failed to load save', 'error')
    }
    setLoadConfirmOpen(false)
    setLoadConfirmSlot(null)
  }

  const handleDeleteConfirm = async () => {
    if (deleteConfirmSlot === null) return
    try {
      await actions.deleteSlot(deleteConfirmSlot)
      showToast(`Deleted slot ${deleteConfirmSlot + 1}`)
    } catch {
      showToast('Failed to delete slot', 'error')
    }
    setDeleteConfirmOpen(false)
    setDeleteConfirmSlot(null)
  }

  const handleExport = async () => {
    try {
      await actions.exportSave()
      showToast('Career exported successfully')
    } catch {
      showToast('Export failed', 'error')
    }
  }

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      await actions.importSave(file)
      showToast('Career imported successfully')
    } catch {
      showToast('Import failed — invalid file', 'error')
    }
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleClearImageCache = () => {
    Object.keys(localStorage)
      .filter((k) => k.startsWith('img_'))
      .forEach((k) => localStorage.removeItem(k))
    showToast('Image cache cleared')
  }

  const handleClearClubCache = () => {
    localStorage.removeItem('CLUBS_DATASET_VERSION')
    showToast('Club database cache cleared — reloading…')
    setTimeout(() => window.location.reload(), 1000)
  }

  const handleResetCareerConfirm = async () => {
    try {
      await actions.resetCareer()
      setResetCareerOpen(false)
      router.push('/career/club')
    } catch {
      showToast('Reset failed', 'error')
      setResetCareerOpen(false)
    }
  }

  const handleWipeStorageConfirm = () => {
    localStorage.clear()
    window.location.reload()
  }

  const slots = Array.from({ length: 5 }, (_, i) => saveSlots?.[i] ?? null)

  const sectionVariants = {
    hidden: { opacity: 0, y: 16 },
    visible: (i: number) => ({
      opacity: 1,
      y: 0,
      transition: { delay: i * 0.08, duration: 0.4, ease: 'easeOut' },
    }),
  }

  if (!_hasHydrated) {
    return (
      <div className="flex h-64 items-center justify-center">
        <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="relative space-y-6 pb-12">
      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key="toast"
            initial={{ opacity: 0, y: -16, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.95 }}
            className={cn(
              'fixed right-6 top-6 z-50 flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium shadow-xl',
              toast.type === 'success'
                ? 'bg-emerald-500 text-white'
                : 'bg-destructive text-destructive-foreground'
            )}
          >
            {toast.type === 'success' ? (
              <CheckCircle className="h-4 w-4 shrink-0" />
            ) : (
              <XCircle className="h-4 w-4 shrink-0" />
            )}
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>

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
          <HardDrive className="h-5 w-5" style={{ color: primaryColor }} />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Data &amp; Saves</h1>
          <p className="text-sm text-muted-foreground">
            Manage your career saves, backups, and local data
          </p>
        </div>
      </motion.div>

      {/* Career Save Slots */}
      <motion.div
        custom={1}
        variants={sectionVariants}
        initial="hidden"
        animate="visible"
      >
        <Card className="glass-card w-full">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Save className="h-4 w-4" style={{ color: primaryColor }} />
              Career Save Slots
            </CardTitle>
            <CardDescription>
              5 manual save slots — your career progress is stored locally
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {slots.map((slot, index) => {
              const isActive = currentSaveSlot === index
              return (
                <div
                  key={index}
                  className={cn(
                    'flex items-center justify-between gap-3 rounded-xl border p-3 transition-colors',
                    isActive
                      ? 'bg-primary/5'
                      : 'border-border/40 bg-background/30'
                  )}
                  style={
                    isActive
                      ? {
                          borderColor: `${primaryColor}60`,
                          backgroundColor: `${primaryColor}08`,
                        }
                      : {}
                  }
                >
                  {/* Left: slot info */}
                  <div className="flex items-center gap-3 overflow-hidden">
                    <Badge
                      variant="outline"
                      className="shrink-0 text-xs font-mono"
                    >
                      {index + 1}
                    </Badge>
                    {slot ? (
                      <div className="overflow-hidden">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium">
                            {slot.name || `Slot ${index + 1}`}
                          </span>
                          {isActive && (
                            <Badge
                              className="shrink-0 text-xs"
                              style={{
                                backgroundColor: primaryColor,
                                color: '#fff',
                              }}
                            >
                              Current
                            </Badge>
                          )}
                          {slot.isAutoSave && (
                            <Badge variant="secondary" className="shrink-0 text-xs">
                              Auto
                            </Badge>
                          )}
                        </div>
                        <p className="truncate text-xs text-muted-foreground">
                          {slot.club
                            ? `${slot.club} · Season ${slot.season}`
                            : ''}{' '}
                          {slot.date ? `· ${formatDate(slot.date)}` : ''}
                        </p>
                      </div>
                    ) : (
                      <span className="text-sm text-muted-foreground italic">
                        Empty Slot
                      </span>
                    )}
                  </div>

                  {/* Right: actions */}
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 gap-1 px-2 text-xs"
                      onClick={() => handleSaveClick(index)}
                    >
                      <Save className="h-3 w-3" />
                      Save
                    </Button>
                    {slot && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 gap-1 px-2 text-xs"
                          onClick={() => {
                            setLoadConfirmSlot(index)
                            setLoadConfirmOpen(true)
                          }}
                        >
                          <Upload className="h-3 w-3" />
                          Load
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                          onClick={() => {
                            setDeleteConfirmSlot(index)
                            setDeleteConfirmOpen(true)
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              )
            })}
          </CardContent>
        </Card>
      </motion.div>

      {/* Two column: Backup + Auto-Save */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* File Backup */}
        <motion.div
          custom={2}
          variants={sectionVariants}
          initial="hidden"
          animate="visible"
        >
          <Card className="glass-card h-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Download className="h-4 w-4" style={{ color: primaryColor }} />
                File Backup
              </CardTitle>
              <CardDescription>
                Export or import your full career as a JSON file
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-lg border border-border/40 bg-background/20 p-3 text-xs text-muted-foreground space-y-1">
                <p className="font-medium text-foreground">What&apos;s included:</p>
                <ul className="list-inside list-disc space-y-0.5">
                  <li>Club selection &amp; finances</li>
                  <li>Manager profile &amp; attributes</li>
                  <li>Season stats &amp; transfers</li>
                  <li>All 5 save slots</li>
                  <li>Settings &amp; preferences</li>
                </ul>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1 gap-2"
                  onClick={handleExport}
                >
                  <Download className="h-4 w-4" />
                  Export
                </Button>
                <Button
                  variant="outline"
                  className="flex-1 gap-2"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="h-4 w-4" />
                  Import
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={handleImport}
                />
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Auto-Save */}
        <motion.div
          custom={3}
          variants={sectionVariants}
          initial="hidden"
          animate="visible"
        >
          <Card className="glass-card h-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Clock className="h-4 w-4" style={{ color: primaryColor }} />
                Auto-Save
              </CardTitle>
              <CardDescription>
                Automatically save your career at regular intervals
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex items-center justify-between">
                <Label htmlFor="autosave-toggle" className="cursor-pointer">
                  <span className="font-medium">Enable Auto-Save</span>
                  <p className="text-xs text-muted-foreground">
                    Saves to the auto-save slot periodically
                  </p>
                </Label>
                <Switch
                  id="autosave-toggle"
                  checked={settings?.autoSave ?? false}
                  onCheckedChange={(v) => actions.updateSettings({ autoSave: v })}
                />
              </div>
              <Separator />
              <div
                className={cn(
                  'space-y-3 transition-opacity',
                  !settings?.autoSave && 'opacity-40 pointer-events-none'
                )}
              >
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium">Save Interval</Label>
                  <span className="text-sm font-mono text-muted-foreground">
                    {settings?.autoSaveInterval ?? 5} min
                  </span>
                </div>
                <Slider
                  min={1}
                  max={15}
                  step={1}
                  value={[settings?.autoSaveInterval ?? 5]}
                  onValueChange={([v]) =>
                    actions.updateSettings({ autoSaveInterval: v })
                  }
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>1 min</span>
                  <span>15 min</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Cache Management */}
      <motion.div
        custom={4}
        variants={sectionVariants}
        initial="hidden"
        animate="visible"
      >
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Database className="h-4 w-4" style={{ color: primaryColor }} />
              Cache Management
            </CardTitle>
            <CardDescription>
              Clear cached data to free up space or fix display issues
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between rounded-xl border border-border/40 bg-background/20 p-3">
              <div className="flex items-center gap-3">
                <ImageIcon className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">Image Cache</p>
                  <p className="text-xs text-muted-foreground">
                    Club crests &amp; kit thumbnails · <span className="font-mono">~2.4 MB</span>
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5 text-xs"
                onClick={handleClearImageCache}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </Button>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-border/40 bg-background/20 p-3">
              <div className="flex items-center gap-3">
                <Database className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">Club Database Cache</p>
                  <p className="text-xs text-muted-foreground">
                    Clubs dataset version key · <span className="font-mono">~0.1 KB</span>
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5 text-xs"
                onClick={handleClearClubCache}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Clear &amp; Reload
              </Button>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Danger Zone */}
      <motion.div
        custom={5}
        variants={sectionVariants}
        initial="hidden"
        animate="visible"
      >
        <Card className="border-destructive/40 bg-destructive/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-destructive">
              <AlertTriangle className="h-4 w-4" />
              Danger Zone
            </CardTitle>
            <CardDescription>
              These actions are irreversible. Proceed with caution.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between rounded-xl border border-destructive/20 bg-background/20 p-3">
              <div>
                <p className="text-sm font-medium">Reset Career</p>
                <p className="text-xs text-muted-foreground">
                  Wipes all career progress and returns to club selection
                </p>
              </div>
              <Button
                size="sm"
                variant="destructive"
                className="gap-1.5 text-xs"
                onClick={() => setResetCareerOpen(true)}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Reset
              </Button>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-destructive/20 bg-background/20 p-3">
              <div>
                <p className="text-sm font-medium">Wipe All Local Storage</p>
                <p className="text-xs text-muted-foreground">
                  Deletes everything stored in your browser for this app
                </p>
              </div>
              <Button
                size="sm"
                variant="destructive"
                className="gap-1.5 text-xs"
                onClick={() => setWipeStorageOpen(true)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Wipe All
              </Button>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* ── Dialogs ── */}

      {/* Save Name Modal */}
      <Dialog open={saveModalOpen} onOpenChange={setSaveModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Name this Save</DialogTitle>
            <DialogDescription>
              Give slot {saveModalSlot !== null ? saveModalSlot + 1 : ''} a name
              to remember what&apos;s in it.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="save-name">Save name</Label>
            <Input
              id="save-name"
              value={saveSlotName}
              onChange={(e) => setSaveSlotName(e.target.value)}
              placeholder={`Save ${saveModalSlot !== null ? saveModalSlot + 1 : ''}`}
              onKeyDown={(e) => e.key === 'Enter' && handleSaveConfirm()}
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSaveModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveConfirm} style={{ backgroundColor: primaryColor }}>
              <Save className="mr-1.5 h-4 w-4" />
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Load Confirm */}
      <Dialog open={loadConfirmOpen} onOpenChange={setLoadConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Load Save Slot {loadConfirmSlot !== null ? loadConfirmSlot + 1 : ''}?</DialogTitle>
            <DialogDescription>
              Your current unsaved progress will be lost. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLoadConfirmOpen(false)}>
              Cancel
            </Button>
            <Button variant="default" onClick={handleLoadConfirm}>
              Load
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Slot {deleteConfirmSlot !== null ? deleteConfirmSlot + 1 : ''}?</DialogTitle>
            <DialogDescription>
              This save will be permanently deleted and cannot be recovered.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirmOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteConfirm}>
              <Trash2 className="mr-1.5 h-4 w-4" />
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reset Career Confirm */}
      <Dialog open={resetCareerOpen} onOpenChange={setResetCareerOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset Career?</DialogTitle>
            <DialogDescription>
              All career progress, stats, transfers, and saves will be permanently
              erased. You will be redirected to the club selection screen.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResetCareerOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleResetCareerConfirm}>
              <RefreshCw className="mr-1.5 h-4 w-4" />
              Yes, Reset Career
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Wipe Storage Confirm */}
      <Dialog open={wipeStorageOpen} onOpenChange={setWipeStorageOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Wipe All Local Storage?</DialogTitle>
            <DialogDescription>
              Every piece of data stored by Touchline in your browser — including saves,
              settings, and caches — will be permanently deleted. The page will reload.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setWipeStorageOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleWipeStorageConfirm}>
              <Trash2 className="mr-1.5 h-4 w-4" />
              Wipe Everything
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
