'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, User, Award, Target, Settings, Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useGameStore } from '@/store';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { ScrollArea } from '@/components/ui/ScrollArea';
import {
  RadioGroup,
  RadioGroupItem,
} from '@/components/ui/RadioGroup';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/Select';
import { Label } from '@/components/ui/Label';
import { Input } from '@/components/ui/Input';
import { cn } from '@/lib/utils';
import { AttributeAllocator, getManagerAttributeSpend } from '@/components/career/AttributeAllocator';
import { NextButton } from '@/components/ui/NextButton';

const NATIONALITIES = [
  'England', 'Spain', 'Germany', 'France', 'Italy', 'Portugal', 'Brazil', 'Argentina',
  'Netherlands', 'Belgium', 'Croatia', 'Serbia', 'Poland', 'Switzerland', 'Denmark',
  'Sweden', 'Norway', 'Turkey', 'Uruguay', 'Colombia', 'Mexico', 'USA', 'Japan',
  'South Korea', 'Australia', 'Morocco', 'Egypt', 'Nigeria', 'Ghana', 'Ivory Coast',
  'Senegal', 'Cameroon', 'Tunisia', 'Algeria', 'Chile', 'Peru', 'Ecuador', 'Paraguay',
  'Bolivia', 'Venezuela', 'Uruguay', 'Scotland', 'Wales', 'Northern Ireland',
  'Republic of Ireland', 'Austria', 'Czech Republic', 'Hungary', 'Romania', 'Bulgaria',
  'Greece', 'Ukraine', 'Russia', 'Slovakia', 'Slovenia',
];

// Duplicate values in a Radix Select render twice in the trigger, so dedupe first
const NATIONALITY_OPTIONS = Array.from(new Set(NATIONALITIES));

const COACHING_LICENSES = [
  { id: 'none', tier: 1, name: 'None', description: 'No formal coaching qualifications', points: 80, color: 'text-muted-foreground' },
  { id: 'national-c', tier: 2, name: 'National C License', description: 'Basic coaching certification', points: 105, color: 'text-gray-400' },
  { id: 'national-b', tier: 3, name: 'National B License', description: 'Intermediate coaching certification', points: 130, color: 'text-blue-400' },
  { id: 'national-a', tier: 4, name: 'National A License', description: 'Advanced national coaching certification', points: 160, color: 'text-blue-300' },
  { id: 'continental-c', tier: 5, name: 'Continental C License', description: 'Entry-level continental (UEFA/AFC/CONMEBOL) license', points: 195, color: 'text-purple-400' },
  { id: 'continental-b', tier: 6, name: 'Continental B License', description: 'Advanced continental coaching license', points: 230, color: 'text-purple-300' },
  { id: 'continental-a', tier: 7, name: 'Continental A License', description: 'Elite continental coaching license', points: 265, color: 'text-indigo-400' },
  { id: 'pro', tier: 8, name: 'Continental Pro License', description: 'Highest coaching qualification (UEFA Pro)', points: 300, color: 'text-yellow-400' },
];

const PLAYING_EXPERIENCE = [
  { id: 'none', tier: 1, name: 'None', description: 'No professional playing experience', points: 80, color: 'text-muted-foreground' },
  { id: 'sunday', tier: 2, name: 'Sunday League', description: 'Amateur/local league experience', points: 105, color: 'text-gray-400' },
  { id: 'semi-pro', tier: 3, name: 'Semi-Pro', description: 'Part-time professional footballer', points: 130, color: 'text-green-400' },
  { id: 'pro-local', tier: 4, name: 'Pro (Local)', description: 'Professional in domestic league', points: 160, color: 'text-green-300' },
  { id: 'pro-regional', tier: 5, name: 'Pro (Regional)', description: 'Professional in top regional league', points: 195, color: 'text-teal-400' },
  { id: 'pro-national', tier: 6, name: 'Pro (National)', description: 'Professional in top national league', points: 230, color: 'text-teal-300' },
  { id: 'intl-continental', tier: 7, name: 'International (Continental)', description: 'Played in continental competitions', points: 265, color: 'text-cyan-400' },
  { id: 'intl-global', tier: 8, name: 'International (Global)', description: 'World Cup / Champions League experience', points: 300, color: 'text-yellow-400' },
];

type ManagerStep = 'personal' | 'qualifications' | 'experience' | 'attributes';

const STEP_ORDER: ManagerStep[] = ['personal', 'qualifications', 'experience', 'attributes'];
const STEP_LABELS: Record<ManagerStep, string> = {
  personal: 'Personal Details',
  qualifications: 'Coaching Qualifications',
  experience: 'Playing Experience',
  attributes: 'Attribute Allocation',
};

export default function ManagerCreationPage() {
  const router = useRouter();
  const {
    managerProfile,
    managerAttributes,
    managementStyle,
    actions,
    isLoadingDatabase,
  } = useGameStore();
  const [mounted, setMounted] = React.useState(false);
  const [currentStepIndex, setCurrentStepIndex] = React.useState(0);
  const [firstName, setFirstName] = React.useState(managerProfile.firstName || '');
  const [lastName, setLastName] = React.useState(managerProfile.lastName || '');
  const [gender, setGender] = React.useState<'male' | 'female'>('male');
  const [dateOfBirth, setDateOfBirth] = React.useState(managerProfile.dateOfBirth || '1985-06-15');
  const [nationality, setNationality] = React.useState(managerProfile.nationality || 'England');
  const [selectedLicense, setSelectedLicense] = React.useState(managerProfile.coachingLicense || 'pro');
  const [selectedExperience, setSelectedExperience] = React.useState(managerProfile.playingExperience || 'pro-national');

  const [headerCollapsed, setHeaderCollapsed] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  // Collapse the title block on the Attribute Allocation step only
  React.useEffect(() => {
    if (currentStepIndex !== STEP_ORDER.indexOf('attributes')) {
      setHeaderCollapsed(false);
      return;
    }

    const handleScroll = (event: Event) => {
      const target = event.target as HTMLElement | null;
      const top = target && typeof target.scrollTop === 'number' ? target.scrollTop : window.scrollY;
      setHeaderCollapsed(top > 24);
    };
    window.addEventListener('scroll', handleScroll, true);
    return () => window.removeEventListener('scroll', handleScroll, true);
  }, [currentStepIndex]);

  React.useEffect(() => {
    if (mounted && managerProfile.firstName) {
      setFirstName(managerProfile.firstName);
    }
    if (mounted && managerProfile.lastName) {
      setLastName(managerProfile.lastName);
    }
    if (mounted && managerProfile.gender) {
      setGender(managerProfile.gender);
    }
    if (mounted && managerProfile.dateOfBirth) {
      setDateOfBirth(managerProfile.dateOfBirth.split('T')[0]);
    }
    if (mounted && managerProfile.nationality) {
      setNationality(managerProfile.nationality);
    }
    if (mounted && managerProfile.coachingLicense) {
      setSelectedLicense(managerProfile.coachingLicense);
    }
    if (mounted && managerProfile.playingExperience) {
      setSelectedExperience(managerProfile.playingExperience);
    }
  }, [mounted, managerProfile]);

  const currentStep = STEP_ORDER[currentStepIndex];
  const isLastStep = currentStepIndex === STEP_ORDER.length - 1;
  const isFirstStep = currentStepIndex === 0;

  const coachingPoints = COACHING_LICENSES.find(l => l.id === selectedLicense)?.points || 50;
  const experiencePoints = PLAYING_EXPERIENCE.find(e => e.id === selectedExperience)?.points || 50;
  const totalPoints = coachingPoints + experiencePoints;

  const handleBack = () => {
    if (currentStepIndex > 0) {
      setCurrentStepIndex(prev => prev - 1);
      actions.setOnboardingStep(STEP_ORDER[currentStepIndex - 1] as any);
    } else {
      actions.setOnboardingStep('leagues');
      router.push('/career/leagues');
    }
  };

  const handleNext = () => {
    // Save current step data
    if (currentStep === 'personal') {
      actions.setManagerProfileField('firstName', firstName);
      actions.setManagerProfileField('lastName', lastName);
      actions.setManagerProfileField('gender', gender);
      actions.setManagerProfileField('dateOfBirth', dateOfBirth);
      actions.setManagerProfileField('nationality', nationality);
    } else if (currentStep === 'qualifications') {
      actions.setManagerProfileField('coachingLicense', selectedLicense);
    } else if (currentStep === 'experience') {
      actions.setManagerProfileField('playingExperience', selectedExperience);
    }

    if (currentStepIndex < STEP_ORDER.length - 1) {
      setCurrentStepIndex(prev => prev + 1);
      actions.setOnboardingStep(STEP_ORDER[currentStepIndex + 1] as any);
    } else {
      actions.setOnboardingStep('club');
      router.push('/career/club');
    }
  };

  const canProceed = () => {
    switch (currentStep) {
      case 'personal':
        return firstName.trim() && lastName.trim() && dateOfBirth && nationality;
      case 'qualifications':
      case 'experience':
        return true;
      case 'attributes':
        // Spend is cost-based (diminishing returns), not the sum of raw attribute levels
        return (
          getManagerAttributeSpend(managerAttributes, selectedLicense, selectedExperience, managementStyle) <=
          totalPoints
        );
      default:
        return false;
    }
  };

  if (!mounted || isLoadingDatabase) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background relative overflow-hidden">
      {/* Animated background */}
      <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden">
        <motion.div
          className="absolute -top-40 -right-40 h-80 w-80 rounded-full bg-primary/5 blur-3xl"
          animate={{ x: [0, 30, 0], y: [0, -30, 0] }}
          transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute -bottom-40 -left-40 h-80 w-80 rounded-full bg-blue-400/5 blur-3xl"
          animate={{ x: [0, -25, 0], y: [0, 25, 0] }}
          transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut', delay: 3 }}
        />
      </div>

      <main className="flex h-screen flex-col">
        {/* Header with Progress */}
        <motion.header
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="border-b border-border/50 bg-background/80 backdrop-blur-md sticky top-0 z-40"
        >
          <div
            className={cn(
              'flex items-center justify-between overflow-hidden px-6 transition-all duration-300',
              headerCollapsed ? 'h-0 opacity-0' : 'h-16 opacity-100'
            )}
          >
            <Button
              variant="ghost"
              size="icon"
              onClick={handleBack}
              className="h-10 w-10"
              disabled={!isFirstStep && currentStep === 'attributes'}
            >
              <ChevronLeft className="h-5 w-5" />
            </Button>

            <div className="flex-1 text-center">
              <h1 className="font-display text-xl font-bold">Create Manager</h1>
              <p className="text-sm text-muted-foreground">Step {currentStepIndex + 1} of {STEP_ORDER.length}: {STEP_LABELS[currentStep]}</p>
            </div>

            <div className="w-10" />
          </div>

          {/* Step Indicator Bar */}
          <div className="border-t border-border/50 px-6">
            <div className="relative py-4">
              {/* Background line segments - between circles */}
              <div className="absolute top-[32px] h-0.5 bg-border z-0 left-[10%] right-[10%]" />
              {/* Progress fill segments - between completed circles */}
              <div className="absolute top-[32px] h-0.5 bg-primary z-10 left-[10%]"
                   style={{ width: `${80 * (Math.max(0, currentStepIndex - 1) / (STEP_ORDER.length - 1))}%` }} />

              {/* Active step connector - from last completed to current */}
              {currentStepIndex > 0 && (
                <div className="absolute top-[32px] h-0.5 bg-primary z-10"
                     style={{
                       left: `${10 + 80 * ((currentStepIndex - 1) / (STEP_ORDER.length - 1))}%`,
                       width: `${80 / (STEP_ORDER.length - 1)}%`
                     }} />
              )}

              {/* Circles in grid - 4 equal columns */}
              <div className="grid grid-cols-4 relative z-20">
                {STEP_ORDER.map((step, index) => (
                  <motion.div
                    key={step}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: index * 0.05 }}
                    className="flex min-w-0 flex-col items-center gap-1.5"
                  >
                    <div
                      className={cn(
                        'flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition-all mx-auto relative',
                        index < currentStepIndex
                          ? 'bg-primary border-2 border-primary'
                          : index === currentStepIndex
                          ? 'bg-background border-2 border-primary shadow-[0_0_0_4px_rgba(var(--primary),0.2)] before:absolute before:inset-0 before:bg-primary/20 before:rounded-full'
                          : 'bg-muted text-muted-foreground border-2 border-border'
                      )}
                    >
                      {index < currentStepIndex ? (
                        <div className="h-3 w-3 rounded-full bg-primary-foreground" />
                      ) : index === currentStepIndex ? (
                        <span className="text-primary font-bold">{index + 1}</span>
                      ) : (
                        <span>{index + 1}</span>
                      )}
                    </div>
                    <span className={cn(
                      'text-[10px] whitespace-nowrap text-center transition-colors',
                      index === currentStepIndex ? 'text-primary font-medium' : 'text-muted-foreground',
                      headerCollapsed && 'hidden'
                    )}>
                      {STEP_LABELS[step]}
                    </span>
                  </motion.div>
                ))}
              </div>
            </div>
          </div>
        </motion.header>

        {/* Step Content */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex-1 min-h-0 overflow-hidden p-4"
        >
          <div className="h-full min-h-0 flex flex-col">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentStep}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.3 }}
                className={cn(
                  'w-full h-full flex flex-col min-h-0',
                  currentStep === 'attributes' ? '' : 'max-w-2xl mx-auto'
                )}
              >
                {/* Step 1: Personal Details */}
                {currentStep === 'personal' && (
                  <div className="space-y-4">
                    <Card className="glass-card">
                      <CardHeader className="pb-2">
                        <CardTitle className="flex items-center gap-2 text-lg">
                          <User className="h-5 w-5 text-primary" />
                          Personal Details
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4 pt-0">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="space-y-1.5">
                            <Label htmlFor="firstName" className="text-sm">First Name</Label>
                            <Input
                              id="firstName"
                              value={firstName}
                              onChange={e => setFirstName(e.target.value)}
                              placeholder="Alex"
                              autoFocus
                              className="h-9"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label htmlFor="lastName" className="text-sm">Last Name</Label>
                            <Input
                              id="lastName"
                              value={lastName}
                              onChange={e => setLastName(e.target.value)}
                              placeholder="Manager"
                              className="h-9"
                            />
                          </div>
                        </div>

                        <div className="space-y-2">
                          <Label className="text-sm block">Gender</Label>
                          <RadioGroup value={gender} onValueChange={(value: string) => setGender(value as 'male' | 'female')}>
                            <div className="grid gap-2 sm:grid-cols-2">
                              <RadioGroupItem value="male" className="flex items-center justify-center gap-2 p-3 glass rounded-lg border-2 hover:border-primary/50 data-[state=checked]:border-primary data-[state=checked]:bg-primary/5 font-medium">
                                Male
                              </RadioGroupItem>
                              <RadioGroupItem value="female" className="flex items-center justify-center gap-2 p-3 glass rounded-lg border-2 hover:border-primary/50 data-[state=checked]:border-primary data-[state=checked]:bg-primary/5 font-medium">
                                Female
                              </RadioGroupItem>
                            </div>
                          </RadioGroup>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="space-y-1.5">
                            <Label htmlFor="dateOfBirth" className="text-sm">Date of Birth</Label>
                            <Input
                              id="dateOfBirth"
                              type="date"
                              value={dateOfBirth}
                              onChange={e => setDateOfBirth(e.target.value)}
                              max={new Date(Date.now() - 18 * 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]}
                              min={new Date(Date.now() - 70 * 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]}
                              className="h-9"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label htmlFor="nationality" className="text-sm">Nationality</Label>
                            <Select value={nationality} onValueChange={setNationality}>
                              <SelectTrigger id="nationality" className="h-9">
                                <SelectValue placeholder="Select nationality" />
                              </SelectTrigger>
                              <SelectContent position="popper">
                                {NATIONALITY_OPTIONS.map(nation => (
                                  <SelectItem key={nation} value={nation}>
                                    {nation}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                )}

                {/* Step 2: Coaching Qualifications */}
                {currentStep === 'qualifications' && (
                  <div className="flex flex-col h-full">
                    <div className="text-center mb-4 flex-shrink-0">
                      <h2 className="font-display text-xl font-bold">Coaching Qualifications</h2>
                      <p className="text-muted-foreground text-sm mt-0.5">Higher licenses unlock more coaching points for attribute allocation</p>
                    </div>

                    <ScrollArea className="flex-1">
                      <div className="grid gap-2">
                        {COACHING_LICENSES.map((license, index) => (
                          <motion.button
                            key={license.id}
                            layout
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: index * 0.03 }}
                            whileHover={{ y: -2 }}
                            whileTap={{ scale: 0.99 }}
                            onClick={() => setSelectedLicense(license.id)}
                            className={cn(
                              'relative p-3 glass-card transition-all text-left',
                              'hover:border-primary/30 hover:shadow-[0_0_20px_rgba(var(--primary),0.1)]',
                              selectedLicense === license.id
                                ? 'border-2 border-primary bg-primary/5 shadow-[0_0_30px_rgba(var(--primary),0.1)]'
                                : ''
                            )}
                          >
                            <div className="flex items-center gap-3">
                              <div className={cn(
                                'flex h-10 w-10 items-center justify-center rounded-lg text-sm font-bold shrink-0',
                                license.color.replace('text-', 'bg-').replace('-400', '/20').replace('-300', '/20').replace('-400', '/20')
                              )}>
                                <span className={cn('text-xs font-medium', license.color)}>Tier {license.tier}</span>
                              </div>
                              <div className="flex-1 min-w-0">
                                <h3 className="font-medium truncate">{license.name}</h3>
                                <p className="text-xs text-muted-foreground">{license.description}</p>
                              </div>
                            </div>
                            {selectedLicense === license.id && (
                              <motion.div
                                initial={{ opacity: 0, scale: 0.5 }}
                                animate={{ opacity: 1, scale: 1 }}
                                className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground"
                              >
                                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                                  <polyline points="20 6 9 17 4 12" />
                                </svg>
                              </motion.div>
                            )}
                          </motion.button>
                        ))}
                      </div>
                    </ScrollArea>
                  </div>
                )}

                {/* Step 3: Playing Experience */}
                {currentStep === 'experience' && (
                  <div className="flex flex-col h-full">
                    <div className="text-center mb-4 flex-shrink-0">
                      <h2 className="font-display text-xl font-bold">Playing Experience</h2>
                      <p className="text-muted-foreground text-sm mt-0.5">Your career as a player determines mental and technical attribute points</p>
                    </div>

                    <ScrollArea className="flex-1">
                      <div className="grid gap-2">
                        {PLAYING_EXPERIENCE.map((exp, index) => (
                          <motion.button
                            key={exp.id}
                            layout
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: index * 0.03 }}
                            whileHover={{ y: -2 }}
                            whileTap={{ scale: 0.99 }}
                            onClick={() => setSelectedExperience(exp.id)}
                            className={cn(
                              'relative p-3 glass-card transition-all text-left',
                              'hover:border-success/30 hover:shadow-[0_0_20px_rgba(var(--success),0.1)]',
                              selectedExperience === exp.id
                                ? 'border-2 border-success bg-success/5 shadow-[0_0_30px_rgba(var(--success),0.1)]'
                                : ''
                            )}
                          >
                            <div className="flex items-center gap-3">
                              <div className={cn(
                                'flex h-10 w-10 items-center justify-center rounded-lg text-sm font-bold shrink-0',
                                exp.color.replace('text-', 'bg-').replace('-400', '/20').replace('-300', '/20')
                              )}>
                                <span className={cn('text-xs font-medium', exp.color)}>Tier {exp.tier}</span>
                              </div>
                              <div className="flex-1 min-w-0">
                                <h3 className="font-medium truncate">{exp.name}</h3>
                                <p className="text-xs text-muted-foreground">{exp.description}</p>
                              </div>
                            </div>
                            {selectedExperience === exp.id && (
                              <motion.div
                                initial={{ opacity: 0, scale: 0.5 }}
                                animate={{ opacity: 1, scale: 1 }}
                                className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-success text-success-foreground"
                              >
                                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                                  <polyline points="20 6 9 17 4 12" />
                                </svg>
                              </motion.div>
                            )}
                          </motion.button>
                        ))}
                      </div>
                    </ScrollArea>
                  </div>
                )}

                {/* Step 4: Attribute Allocation */}
                {currentStep === 'attributes' && (
                  <AttributeAllocator
                    totalPoints={totalPoints}
                    coachingPoints={coachingPoints}
                    experiencePoints={experiencePoints}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>

        {/* Navigation Buttons - Compact */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="border-t border-border/50 bg-background/80 backdrop-blur-md sticky bottom-0 z-30"
        >
          <div className="px-4 py-3">
            <div className="flex items-center justify-between gap-3 max-w-4xl mx-auto">
              <NextButton
                variant="secondary"
                onClick={handleBack}
                disabled={currentStep === 'attributes'}
                className="h-9 px-4"
                icon={<ChevronLeft className="h-4 w-4" />}
                iconPosition="left"
              >
                Back
              </NextButton>

              <NextButton
                variant={isLastStep ? 'start' : 'continue'}
                onClick={handleNext}
                disabled={!canProceed()}
                className="h-9 px-4"
                icon={<ChevronRight className="h-4 w-4" />}
                iconPosition="right"
              >
                {isLastStep ? 'Start Career' : 'Continue'}
              </NextButton>
            </div>
          </div>
        </motion.div>
      </main>
    </div>
  );
}