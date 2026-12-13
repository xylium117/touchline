'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Lock, Unlock, Minus, Plus, MousePointer2, Sparkles, Brain, Zap, Target, Users, Heart, Shield, Lightbulb, Settings, ArrowLeftRight, Check, AlertTriangle, TrendingUp, Link, Gem, Star, Hexagon, AlertCircle, Trophy, RotateCcw, Zap as ZapIcon } from 'lucide-react';
import { useGameStore } from '@/store';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Separator } from '@/components/ui/Separator';
import { cn } from '@/lib/utils';
import { ManagementStylePresets } from '@/components/ui/ManagementStylePresets';

interface AttributeAllocatorProps {
  totalPoints: number;
  coachingPoints: number;
  experiencePoints: number;
}

// ============================================
// ATTRIBUTE DEFINITIONS - Deeply tied to License/Experience tiers
// ============================================

interface AttributeDef {
  id: string;
  name: string;
  category: 'coaching' | 'mental';
  subcategory: 'core' | 'specialist' | 'gk';
  icon: React.ComponentType<{ className?: string }>;
  baseCost: number;
  maxTier: number;
  // Tier requirements
  requiredLicenseTier?: number;
  requiredExperienceTier?: number;
  // License/Experience type affinity
  licenseAffinity?: 'national' | 'continental' | 'both' | 'none';
  experienceAffinity?: 'local' | 'regional' | 'national' | 'international' | 'global' | 'none';
  // Synergies
  synergies: string[];
  // Visual
  color: string;
  bgColor: string;
  // Description
  description: string;
}

const ATTRIBUTE_DEFINITIONS: AttributeDef[] = [
  // ========== COACHING (11 attributes) ==========
  {
    id: 'attacking', name: 'Attacking', category: 'coaching', subcategory: 'core', icon: Zap,
    baseCost: 1, maxTier: 8,
    licenseAffinity: 'continental',
    synergies: ['technical', 'setPieces'],
    color: 'text-red-400', bgColor: 'bg-red-400/20',
    description: 'Build-up play, final third patterns, and offensive organization'
  },
  {
    id: 'defending', name: 'Defending', category: 'coaching', subcategory: 'core', icon: Shield,
    baseCost: 1, maxTier: 8,
    licenseAffinity: 'both',
    synergies: ['levelOfDiscipline', 'fitness', 'setPieces'],
    color: 'text-blue-400', bgColor: 'bg-blue-400/20',
    description: 'Defensive shape, pressing triggers, and transitional defense'
  },
  {
    id: 'fitness', name: 'Fitness', category: 'coaching', subcategory: 'core', icon: Heart,
    baseCost: 1, maxTier: 8,
    licenseAffinity: 'national',
    synergies: ['defending', 'motivating', 'workingWithYoungsters'],
    color: 'text-green-400', bgColor: 'bg-green-400/20',
    description: 'Physical conditioning, injury prevention, and match sharpness'
  },
  {
    id: 'tactical', name: 'Tactical', category: 'coaching', subcategory: 'core', icon: Brain,
    baseCost: 1, maxTier: 8,
    licenseAffinity: 'continental',
    synergies: ['technical', 'attacking', 'defending', 'setPieces', 'playerKnowledge'],
    color: 'text-purple-400', bgColor: 'bg-purple-400/20',
    description: 'Game planning, in-match adjustments, and system mastery'
  },
  {
    id: 'mental', name: 'Mentality', category: 'coaching', subcategory: 'core', icon: Brain,
    baseCost: 1, maxTier: 8,
    licenseAffinity: 'both',
    synergies: ['determination', 'adaptability', 'levelOfDiscipline'],
    color: 'text-pink-400', bgColor: 'bg-pink-400/20',
    description: 'Pressure handling, comeback mentality, and consistency'
  },
  {
    id: 'technical', name: 'Technical', category: 'coaching', subcategory: 'core', icon: Sparkles,
    baseCost: 1, maxTier: 8,
    licenseAffinity: 'continental',
    synergies: ['attacking', 'gkDistribution', 'gkHandling', 'tactical'],
    color: 'text-cyan-400', bgColor: 'bg-cyan-400/20',
    description: 'Ball mastery, technique quality, and skill execution'
  },

  // ========== COACHING SPECIALIST (unlocked by license tier & type) ==========
  {
    id: 'setPieces', name: 'Set Pieces', category: 'coaching', subcategory: 'specialist', icon: Target,
    baseCost: 2, maxTier: 7, requiredLicenseTier: 3,
    licenseAffinity: 'continental',
    synergies: ['tactical', 'attacking', 'defending'],
    color: 'text-indigo-400', bgColor: 'bg-indigo-400/20',
    description: 'Corner/FK routines, throw-ins, and penalty organization'
  },
  {
    id: 'workingWithYoungsters', name: 'Working with Youngsters', category: 'coaching', subcategory: 'specialist', icon: Users,
    baseCost: 1, maxTier: 8, requiredLicenseTier: 2,
    licenseAffinity: 'national',
    synergies: ['technical', 'fitness', 'youngsterKnowledge', 'motivating'],
    color: 'text-emerald-400', bgColor: 'bg-emerald-400/20',
    description: 'Academy integration, player pathways, and talent nurturing'
  },

  // GK Specialist (Continental license focus)
  {
    id: 'gkDistribution', name: 'GK Distribution', category: 'coaching', subcategory: 'gk', icon: Target,
    baseCost: 2, maxTier: 6, requiredLicenseTier: 4,
    licenseAffinity: 'continental',
    synergies: ['technical', 'attacking'],
    color: 'text-orange-400', bgColor: 'bg-orange-400/20',
    description: 'Goalkeeper playing out, starting attacks, sweep-keeping'
  },
  {
    id: 'gkHandling', name: 'GK Handling', category: 'coaching', subcategory: 'gk', icon: Settings,
    baseCost: 2, maxTier: 6, requiredLicenseTier: 4,
    licenseAffinity: 'continental',
    synergies: ['technical', 'mental'],
    color: 'text-orange-300', bgColor: 'bg-orange-300/20',
    description: 'Shot handling, aerial command, and box control'
  },
  {
    id: 'gkShotStopping', name: 'GK Shot Stopping', category: 'coaching', subcategory: 'gk', icon: Lightbulb,
    baseCost: 2, maxTier: 6, requiredLicenseTier: 4,
    licenseAffinity: 'continental',
    synergies: ['mental', 'determination', 'defending'],
    color: 'text-amber-400', bgColor: 'bg-amber-400/20',
    description: 'Reflex saves, 1v1s, and shot-stopping technique'
  },

  // ========== MENTAL (7 attributes) ==========
  {
    id: 'adaptability', name: 'Adaptability', category: 'mental', subcategory: 'core', icon: Lightbulb,
    baseCost: 1, maxTier: 8,
    experienceAffinity: 'international',
    synergies: ['tactical', 'technical', 'playerKnowledge'],
    color: 'text-teal-400', bgColor: 'bg-teal-400/20',
    description: 'Tactical flexibility, cultural adjustment, and in-game problem solving'
  },
  {
    id: 'determination', name: 'Determination', category: 'mental', subcategory: 'core', icon: Zap,
    baseCost: 1, maxTier: 8,
    experienceAffinity: 'national',
    synergies: ['mental', 'levelOfDiscipline', 'motivating'],
    color: 'text-orange-400', bgColor: 'bg-orange-400/20',
    description: 'Will to win, perseverance, and mental resilience'
  },
  {
    id: 'playerKnowledge', name: 'Player Knowledge', category: 'mental', subcategory: 'core', icon: Brain,
    baseCost: 1, maxTier: 8,
    experienceAffinity: 'international',
    synergies: ['tactical', 'adaptability', 'peopleManagement', 'youngsterKnowledge'],
    color: 'text-violet-400', bgColor: 'bg-violet-400/20',
    description: 'Understanding player strengths, weaknesses, and personalities'
  },
  {
    id: 'youngsterKnowledge', name: 'Youngster Knowledge', category: 'mental', subcategory: 'core', icon: Users,
    baseCost: 1, maxTier: 8,
    experienceAffinity: 'regional',
    synergies: ['workingWithYoungsters', 'playerKnowledge', 'technical'],
    color: 'text-emerald-400', bgColor: 'bg-emerald-400/20',
    description: 'Youth development insight, talent identification, and academy pathways'
  },
  {
    id: 'peopleManagement', name: 'People Management', category: 'mental', subcategory: 'core', icon: Heart,
    baseCost: 1, maxTier: 8,
    experienceAffinity: 'national',
    synergies: ['playerKnowledge', 'motivating', 'levelOfDiscipline', 'determination'],
    color: 'text-rose-400', bgColor: 'bg-rose-400/20',
    description: 'Player relationships, conflict resolution, and squad harmony'
  },
  {
    id: 'levelOfDiscipline', name: 'Level of Discipline', category: 'mental', subcategory: 'core', icon: Shield,
    baseCost: 1, maxTier: 8,
    experienceAffinity: 'local',
    synergies: ['defending', 'fitness', 'peopleManagement', 'determination'],
    color: 'text-slate-400', bgColor: 'bg-slate-400/20',
    description: 'Standards enforcement, professionalism, and rule adherence'
  },
  {
    id: 'motivating', name: 'Motivating', category: 'mental', subcategory: 'core', icon: Zap,
    baseCost: 1, maxTier: 8,
    experienceAffinity: 'regional',
    synergies: ['peopleManagement', 'fitness', 'determination', 'workingWithYoungsters'],
    color: 'text-yellow-400', bgColor: 'bg-yellow-400/20',
    description: 'Team talks, bounce-back ability, and mental toughness'
  },
]

// ============================================
// SPECIALIZATION SYNERGIES - Each philosophy rewires which attributes reinforce each other
// ============================================

export type Specialization = 'attacking' | 'defending' | 'possession' | 'transition' | 'setpieces' | 'youth' | 'balanced';

const SPECIALIZATION_SYNERGIES: Record<Specialization, Record<string, string[]>> = {
  attacking: {
    attacking: ['technical', 'mental', 'playerKnowledge'],
    technical: ['attacking', 'tactical'],
    mental: ['attacking', 'determination'],
    tactical: ['attacking', 'technical'],
    setPieces: ['attacking', 'tactical'],
  },
  defending: {
    defending: ['levelOfDiscipline', 'fitness', 'tactical'],
    levelOfDiscipline: ['defending', 'mental', 'determination'],
    fitness: ['defending', 'motivating'],
    tactical: ['defending', 'levelOfDiscipline'],
    gkHandling: ['defending', 'gkShotStopping'],
  },
  possession: {
    tactical: ['technical', 'playerKnowledge', 'adaptability'],
    technical: ['tactical', 'attacking'],
    adaptability: ['tactical', 'playerKnowledge'],
    playerKnowledge: ['tactical', 'adaptability'],
    mental: ['technical', 'tactical'],
  },
  transition: {
    fitness: ['attacking', 'defending', 'motivating'],
    attacking: ['defending', 'adaptability'],
    defending: ['attacking', 'fitness'],
    adaptability: ['attacking', 'defending'],
    mental: ['determination', 'motivating'],
  },
  setpieces: {
    setPieces: ['tactical', 'attacking', 'defending', 'gkDistribution'],
    attacking: ['setPieces'],
    defending: ['setPieces'],
    gkDistribution: ['setPieces', 'gkHandling'],
    tactical: ['setPieces'],
  },
  youth: {
    workingWithYoungsters: ['technical', 'motivating', 'youngsterKnowledge', 'fitness'],
    youngsterKnowledge: ['workingWithYoungsters', 'playerKnowledge'],
    technical: ['workingWithYoungsters', 'playerKnowledge'],
    motivating: ['workingWithYoungsters', 'peopleManagement'],
    peopleManagement: ['youngsterKnowledge', 'motivating'],
  },
  balanced: {},
};

// Non-attribute perks granted by each philosophy - these are profile features, not stat points
export const SPECIALIZATION_PERKS: Record<Specialization, { name: string; description: string }[]> = {
  attacking: [
    { name: 'Front-Foot Press', description: '+8% pressing intensity in the opposition half' },
    { name: 'Wide Overloads', description: 'Wide overload and switch-of-play patterns unlocked' },
    { name: 'Late Surge', description: '+10% attacking output after the 75th minute' },
  ],
  defending: [
    { name: 'Low Block Mastery', description: '-8% opposition xG while defending a lead' },
    { name: 'Set-Piece Wall', description: '-12% goals conceded from corners and free kicks' },
    { name: 'Game Management', description: 'Tempo and time-wasting instructions unlocked' },
  ],
  possession: [
    { name: 'Circulation', description: '+6% ball retention under pressure' },
    { name: 'Third-Man Runs', description: 'Third-man combination patterns unlocked' },
    { name: 'Rest Defence', description: '-10% counter-attacks conceded' },
  ],
  transition: [
    { name: 'Verticality', description: '+8% counter-attack speed after a regain' },
    { name: 'Counter-Press', description: 'Immediate press after losing the ball unlocked' },
    { name: 'Direct Outlet', description: 'Long diagonal switches available from deep' },
  ],
  setpieces: [
    { name: 'Routine Library', description: '12 pre-set corner and free-kick routines' },
    { name: 'Aerial Mismatch', description: '+10% attacking headers from set pieces' },
    { name: 'Second Ball', description: '+8% second-ball recoveries after set pieces' },
  ],
  youth: [
    { name: 'Academy Pathway', description: 'Youth prospects train with the first team' },
    { name: 'Loan Network', description: 'Better loan destinations for young squad members' },
    { name: 'Mentor Pairs', description: '+10% youth development rate' },
  ],
  balanced: [
    { name: 'No Specialty', description: 'Every tactical instruction stays open, no perks granted' },
  ],
};

// ============================================
// MANAGEMENT STYLES - Require specific tier combinations
// ============================================

interface ManagementStyle {
  id: string;
  name: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  bgColor: string;
  // For ManagementStylePresets preview display
  attributes: Record<string, number | undefined>;
  // For allocation logic - weight multipliers
  focus: Record<string, number>;
  // Requirements
  requiredLicenseTier?: number;
  requiredExperienceTier?: number;
  requiredLicenseType?: 'national' | 'continental' | 'any';
  requiredExperienceType?: 'local' | 'regional' | 'national' | 'international' | 'global' | 'any';
}

const MANAGEMENT_STYLES: ManagementStyle[] = [
  {
    id: 'tactician', name: 'Tactician', description: 'Master of strategy and game planning', icon: Brain,
    color: 'text-purple-400', bgColor: 'bg-purple-400/20',
    attributes: { tactical: 19, setPieces: 15, playerKnowledge: 14, adaptability: 13, mental: 12, defending: 9 },
    focus: { tactical: 1.9, setPieces: 1.5, playerKnowledge: 1.4, adaptability: 1.3, mental: 1.2, defending: 0.9 },
    requiredLicenseTier: 5, requiredLicenseType: 'continental'
  },
  {
    id: 'manManager', name: 'Man Manager', description: 'Excels at player relationships and morale', icon: Users,
    color: 'text-rose-400', bgColor: 'bg-rose-400/20',
    attributes: { peopleManagement: 19, motivating: 16, levelOfDiscipline: 14, determination: 12, playerKnowledge: 10, youngsterKnowledge: 8 },
    focus: { peopleManagement: 1.9, motivating: 1.6, levelOfDiscipline: 1.4, determination: 1.2, playerKnowledge: 1, youngsterKnowledge: 0.8 },
    requiredExperienceTier: 5, requiredExperienceType: 'national'
  },
  {
    id: 'developer', name: 'Developer', description: 'Specializes in youth development and technical growth', icon: Sparkles,
    color: 'text-emerald-400', bgColor: 'bg-emerald-400/20',
    attributes: { workingWithYoungsters: 19, youngsterKnowledge: 16, technical: 14, mental: 12, motivating: 10, playerKnowledge: 8 },
    focus: { workingWithYoungsters: 1.9, youngsterKnowledge: 1.6, technical: 1.4, mental: 1.2, motivating: 1, playerKnowledge: 0.8 },
    requiredLicenseTier: 4, requiredExperienceTier: 4, requiredLicenseType: 'national', requiredExperienceType: 'regional'
  },
  {
    id: 'disciplinarian', name: 'Disciplinarian', description: 'Demands structure, fitness and defensive solidity', icon: Shield,
    color: 'text-slate-400', bgColor: 'bg-slate-400/20',
    attributes: { levelOfDiscipline: 19, defending: 16, fitness: 15, determination: 13, mental: 11, tactical: 9 },
    focus: { levelOfDiscipline: 1.9, defending: 1.6, fitness: 1.5, determination: 1.3, mental: 1.1, tactical: 0.9 },
    requiredLicenseTier: 3, requiredExperienceTier: 3
  },
  {
    id: 'attacking', name: 'Attacking', description: 'Prioritizes creative, expansive football', icon: Zap,
    color: 'text-red-400', bgColor: 'bg-red-400/20',
    attributes: { attacking: 19, technical: 16, setPieces: 14, mental: 12, playerKnowledge: 10, fitness: 8 },
    focus: { attacking: 1.9, technical: 1.6, setPieces: 1.4, mental: 1.2, playerKnowledge: 1, fitness: 0.8 },
    requiredExperienceTier: 5, requiredExperienceType: 'international'
  },
  {
    id: 'defensive', name: 'Defensive', description: 'Builds from the back with organization', icon: Shield,
    color: 'text-blue-400', bgColor: 'bg-blue-400/20',
    attributes: { defending: 19, tactical: 15, fitness: 14, levelOfDiscipline: 13, setPieces: 11, mental: 9 },
    focus: { defending: 1.9, tactical: 1.5, fitness: 1.4, levelOfDiscipline: 1.3, setPieces: 1.1, mental: 0.9 },
    requiredLicenseTier: 3, requiredLicenseType: 'national'
  },
  {
    id: 'balanced', name: 'Balanced', description: 'Well-rounded approach across all areas', icon: Settings,
    color: 'text-yellow-400', bgColor: 'bg-yellow-400/20',
    attributes: {},
    focus: {},
    requiredLicenseTier: 1
  },
];

// ============================================
// LICENSE & EXPERIENCE DATA (imported from manager/page.tsx)
// ============================================

const COACHING_LICENSES = [
  { id: 'none', tier: 1, name: 'None', description: 'No formal coaching qualifications', points: 80, type: 'none', color: 'text-muted-foreground' },
  { id: 'national-c', tier: 2, name: 'National C License', description: 'Basic coaching certification', points: 105, type: 'national', color: 'text-gray-400' },
  { id: 'national-b', tier: 3, name: 'National B License', description: 'Intermediate coaching certification', points: 130, type: 'national', color: 'text-blue-400' },
  { id: 'national-a', tier: 4, name: 'National A License', description: 'Advanced national coaching certification', points: 160, type: 'national', color: 'text-blue-300' },
  { id: 'continental-c', tier: 5, name: 'Continental C License', description: 'Entry-level continental (UEFA/AFC/CONMEBOL) license', points: 195, type: 'continental', color: 'text-purple-400' },
  { id: 'continental-b', tier: 6, name: 'Continental B License', description: 'Advanced continental coaching license', points: 230, type: 'continental', color: 'text-purple-300' },
  { id: 'continental-a', tier: 7, name: 'Continental A License', description: 'Elite continental coaching license', points: 265, type: 'continental', color: 'text-indigo-400' },
  { id: 'pro', tier: 8, name: 'Continental Pro License', description: 'Highest coaching qualification (UEFA Pro)', points: 300, type: 'continental', color: 'text-yellow-400' },
];

const PLAYING_EXPERIENCE = [
  { id: 'none', tier: 1, name: 'None', description: 'No professional playing experience', points: 80, type: 'none', color: 'text-muted-foreground' },
  { id: 'sunday', tier: 2, name: 'Sunday League', description: 'Amateur/local league experience', points: 105, type: 'local', color: 'text-gray-400' },
  { id: 'semi-pro', tier: 3, name: 'Semi-Pro', description: 'Part-time professional footballer', points: 130, type: 'local', color: 'text-green-400' },
  { id: 'pro-local', tier: 4, name: 'Pro (Local)', description: 'Professional in domestic league', points: 160, type: 'local', color: 'text-green-300' },
  { id: 'pro-regional', tier: 5, name: 'Pro (Regional)', description: 'Professional in top regional league', points: 195, type: 'regional', color: 'text-teal-400' },
  { id: 'pro-national', tier: 6, name: 'Pro (National)', description: 'Professional in top national league', points: 230, type: 'national', color: 'text-teal-300' },
  { id: 'intl-continental', tier: 7, name: 'International (Continental)', description: 'Played in continental competitions', points: 265, type: 'international', color: 'text-cyan-400' },
  { id: 'intl-global', tier: 8, name: 'International (Global)', description: 'World Cup / Champions League experience', points: 300, type: 'global', color: 'text-yellow-400' },
];

// ============================================
// CORE LOGIC FUNCTIONS
// ============================================

// Diminishing returns cost curve - scales with tier
function getPointCost(currentValue: number, baseCost: number, multiplier: number = 1): number {
  if (currentValue >= 20) return 999;
  const tier = Math.floor(currentValue / 3);
  return Math.ceil(baseCost * (tier + 1) * multiplier);
}

// Max value for attribute based on license/experience tier AND type affinity
function getMaxValueForAttribute(
  attr: AttributeDef,
  licenseTier: number,
  licenseType: string,
  experienceTier: number,
  experienceType: string
): number {
  // Check tier requirements
  if (attr.category === 'coaching' && attr.requiredLicenseTier && licenseTier < attr.requiredLicenseTier) return 0;
  if (attr.category === 'mental' && attr.requiredExperienceTier && experienceTier < attr.requiredExperienceTier) return 0;

  // The tier is the hard ceiling (tier 1 = 6, tier 8 = 20); specialists and GK can cap lower.
  // Affinity only makes points cheaper - it never raises the configured maximum.
  const tier = attr.category === 'coaching' ? licenseTier : experienceTier;
  return Math.min(tier * 2 + 4, attr.maxTier * 2 + 4, 20);
}

// Synergy bonus from related attributes
interface SynergySource {
  name: string;
  pct: number;
}

// Which related attributes feed this one, expressed as a share of the 0-20 scale
function getSynergyBreakdown(
  attrId: string,
  attributes: Record<string, number>,
  synergies?: Record<string, string[]>
): SynergySource[] {
  const attr = ATTRIBUTE_DEFINITIONS.find(a => a.id === attrId);
  const related = synergies?.[attrId] ?? attr?.synergies;
  if (!related || related.length === 0) return [];

  const sources: SynergySource[] = [];
  for (const id of related) {
    const value = attributes[id] || 0;
    const name = ATTRIBUTE_DEFINITIONS.find(a => a.id === id)?.name ?? id;
    if (value >= 17) sources.push({ name, pct: 7.5 });
    else if (value >= 14) sources.push({ name, pct: 5 });
    else if (value >= 10) sources.push({ name, pct: 2.5 });
  }
  return sources;
}

function getSynergyBonus(
  attrId: string,
  attributes: Record<string, number>,
  synergies?: Record<string, string[]>
): number {
  const attr = ATTRIBUTE_DEFINITIONS.find(a => a.id === attrId);
  const related = synergies?.[attrId] ?? attr?.synergies;
  if (!related || related.length === 0) return 0;

  let bonus = 0;
  for (const synergyId of related) {
    const synergyValue = attributes[synergyId] || 0;
    if (synergyValue >= 17) bonus += 1.5;
    else if (synergyValue >= 14) bonus += 1;
    else if (synergyValue >= 10) bonus += 0.5;
  }
  return Math.min(bonus, 4);
}

// Style multiplier for attribute
function getStyleMultiplier(attrId: string, styleId: string): number {
  const style = MANAGEMENT_STYLES.find(s => s.id === styleId);
  if (!style?.focus) return 1;
  return style.focus[attrId as keyof typeof style.focus] || 1;
}

// Affinity bonus: license/experience type matches attribute affinity
function getAffinityMultiplier(attr: AttributeDef, licenseType: string, experienceType: string): number {
  let mult = 1;
  if (attr.category === 'coaching' && attr.licenseAffinity) {
    if (attr.licenseAffinity === licenseType) mult *= 0.7; // 30% cheaper
    else if (attr.licenseAffinity === 'both' && licenseType !== 'none') mult *= 0.85;
  }
  if (attr.category === 'mental' && attr.experienceAffinity) {
    const expOrder = ['none', 'local', 'regional', 'national', 'international', 'global'];
    const attrIdx = expOrder.indexOf(attr.experienceAffinity);
    const playerIdx = expOrder.indexOf(experienceType);
    if (playerIdx >= attrIdx) mult *= 0.7; // 30% cheaper if experience meets/exceeds
    else if (playerIdx === attrIdx - 1) mult *= 0.85;
  }
  return mult;
}

// Check if management style is available
function isStyleAvailable(
  style: ManagementStyle,
  licenseTier: number,
  licenseType: string,
  experienceTier: number,
  experienceType: string
): boolean {
  // Maxed licence and experience unlock every preset
  if (licenseTier >= 8 && experienceTier >= 8) return true;
  if (style.requiredLicenseTier && licenseTier < style.requiredLicenseTier) return false;
  if (style.requiredExperienceTier && experienceTier < style.requiredExperienceTier) return false;
  if (style.requiredLicenseType && style.requiredLicenseType !== 'any' && licenseType !== style.requiredLicenseType) return false;
  if (style.requiredExperienceType && style.requiredExperienceType !== 'any' && experienceType !== style.requiredExperienceType) return false;
  return true;
}

// Calculate coaching budget allocation based on focus slider
function calculateCategoryBudgets(coachingPoints: number, experiencePoints: number, focus: number) {
  // The two sources add up to a single pool; the focus slider splits that pool
  const total = coachingPoints + experiencePoints;
  const coachingBudget = Math.round((total * focus) / 100);
  return { coachingBudget, mentalBudget: total - coachingBudget };
}

// Get attribute definitions grouped by category
function getAttributesByCategory(category: 'coaching' | 'mental', subcategory?: string) {
  return ATTRIBUTE_DEFINITIONS.filter(a =>
    a.category === category && (!subcategory || a.subcategory === subcategory)
  );
}

// ============================================
// BUDGET MATH - shared by init, presets and redistribution so spend never exceeds the budget
// ============================================

function computeAttributeCost(
  attrId: string,
  currentValue: number,
  licenseType: string,
  experienceType: string,
  styleId: string
): number {
  const attr = ATTRIBUTE_DEFINITIONS.find(a => a.id === attrId);
  if (!attr) return 0;
  const styleMult = getStyleMultiplier(attrId, styleId);
  const affinityMult = getAffinityMultiplier(attr, licenseType, experienceType);
  return getPointCost(currentValue, attr.baseCost, styleMult * affinityMult);
}

function computeSpend(
  values: Record<string, number>,
  licenseType: string,
  experienceType: string,
  styleId: string,
  ids?: string[]
): number {
  const pool = ids ? ATTRIBUTE_DEFINITIONS.filter(a => ids.includes(a.id)) : ATTRIBUTE_DEFINITIONS;
  return pool.reduce((sum, attr) => {
    let cost = 0;
    for (let i = 0; i < (values[attr.id] || 0); i++) {
      cost += computeAttributeCost(attr.id, i, licenseType, experienceType, styleId);
    }
    return sum + cost;
  }, 0);
}

// Shave points off the highest attributes until the allocation fits the budget
function trimToBudget(
  values: Record<string, number>,
  budget: number,
  licenseType: string,
  experienceType: string,
  styleId: string,
  lockedIds: string[],
  ids?: string[]
): Record<string, number> {
  const next = { ...values };
  const pool = ids ? ATTRIBUTE_DEFINITIONS.filter(a => ids.includes(a.id)) : ATTRIBUTE_DEFINITIONS;
  let guard = 0;
  while (guard < 500 && computeSpend(next, licenseType, experienceType, styleId, ids) > budget) {
    guard++;
    let target: string | null = null;
    let highest = 0;
    for (const attr of pool) {
      if (lockedIds.includes(attr.id)) continue;
      const v = next[attr.id] || 0;
      if (v > highest) {
        highest = v;
        target = attr.id;
      }
    }
    if (!target) break;
    next[target] = highest - 1;
  }
  return next;
}

// Cost-based spend for an allocation, using the same economy as the allocator UI
export function getManagerAttributeSpend(
  attributes: Record<string, number>,
  licenseId?: string,
  experienceId?: string,
  styleId?: string
): number {
  const license = COACHING_LICENSES.find(l => l.id === licenseId) || COACHING_LICENSES[0];
  const experience = PLAYING_EXPERIENCE.find(e => e.id === experienceId) || PLAYING_EXPERIENCE[0];
  return computeSpend(attributes, license.type, experience.type, styleId || '');
}

export function AttributeAllocator({ totalPoints, coachingPoints, experiencePoints }: AttributeAllocatorProps) {
  const {
    managerAttributes,
    lockedAttributes,
    coachingFocus,
    managementStyle,
    actions,
    managerProfile,
  } = useGameStore();

  const selectedLicense = COACHING_LICENSES.find(l => l.id === managerProfile.coachingLicense) || COACHING_LICENSES[0];
  const selectedExperience = PLAYING_EXPERIENCE.find(e => e.id === managerProfile.playingExperience) || PLAYING_EXPERIENCE[0];

  const licenseTier = selectedLicense.tier;
  const licenseType = selectedLicense.type;
  const experienceTier = selectedExperience.tier;
  const experienceType = selectedExperience.type;

  // Initialize local state with SMART DEFAULTS based on license/experience
  const [localAttributes, setLocalAttributes] = React.useState<Record<string, number>>(() => {
    const stored = { ...managerAttributes };
    ATTRIBUTE_DEFINITIONS.forEach(attr => {
      if (stored[attr.id] === undefined) {
        const maxVal = getMaxValueForAttribute(attr, licenseTier, licenseType, experienceTier, experienceType);
        if (maxVal === 0) {
          stored[attr.id] = 0;
        } else if (attr.subcategory === 'core') {
          // Core attributes get base allocation based on tier
          const tierFactor = attr.category === 'coaching' ? licenseTier : experienceTier;
          stored[attr.id] = Math.min(Math.floor(maxVal * 0.4) + tierFactor, maxVal);
        } else if (attr.subcategory === 'gk') {
          stored[attr.id] = Math.min(5, maxVal);
        } else {
          // Specialist starts lower
          stored[attr.id] = Math.min(3, maxVal);
        }
      }
    });
    return trimToBudget(stored, totalPoints, licenseType, experienceType, managementStyle, lockedAttributes);
  });

  const [localLocked, setLocalLocked] = React.useState<string[]>(lockedAttributes);
  const [localFocus, setLocalFocus] = React.useState(coachingFocus);
  const [showPresetApplied, setShowPresetApplied] = React.useState<string | null>(null);
  const [selectedSpecialization, setSelectedSpecialization] = React.useState<Specialization>(() => {
    const stored = managerProfile.tacticalSpecialization as Specialization | undefined;
    return stored && stored in SPECIALIZATION_SYNERGIES ? stored : 'balanced';
  });
  const [hoveredAttr, setHoveredAttr] = React.useState<string | null>(null);
  const [showUnlockHint, setShowUnlockHint] = React.useState<string | null>(null);

  // Budget HUD appears once the stats card scrolls out of view
  const statsRef = React.useRef<HTMLDivElement>(null);
  const [statsVisible, setStatsVisible] = React.useState(true);

  React.useEffect(() => {
    const el = statsRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      entries => setStatsVisible(entries[0]?.isIntersecting ?? true),
      { rootMargin: '-48px 0px 0px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Persist the allocation so later steps and the confirm screen see the real values
  React.useEffect(() => {
    Object.entries(localAttributes).forEach(([id, v]) => actions.setManagerAttribute(id, v));
  }, [localAttributes]);

  // Calculate budgets
  const { coachingBudget, mentalBudget } = calculateCategoryBudgets(coachingPoints, experiencePoints, localFocus);

  const coachingAttrs = ATTRIBUTE_DEFINITIONS.filter(a => a.category === 'coaching');
  const mentalAttrs = ATTRIBUTE_DEFINITIONS.filter(a => a.category === 'mental');

  const getAttributeCost = (attrId: string, currentValue: number) =>
    computeAttributeCost(attrId, currentValue, licenseType, experienceType, managementStyle);

  const costOf = (attrId: string, value: number) => {
    let cost = 0;
    for (let i = 0; i < value; i++) cost += getAttributeCost(attrId, i);
    return cost;
  };

  const getEffectiveMax = (attr: AttributeDef) =>
    getMaxValueForAttribute(attr, licenseTier, licenseType, experienceTier, experienceType);

  const coachingAllocated = coachingAttrs.reduce((sum, a) => sum + (localAttributes[a.id] || 0), 0);
  const mentalAllocated = mentalAttrs.reduce((sum, a) => sum + (localAttributes[a.id] || 0), 0);
  const totalAllocated = coachingAllocated + mentalAllocated;

  const coachingSpent = coachingAttrs.reduce((sum, a) => {
    let cost = 0;
    for (let i = 0; i < (localAttributes[a.id] || 0); i++) {
      cost += getAttributeCost(a.id, i);
    }
    return sum + cost;
  }, 0);

  const mentalSpent = mentalAttrs.reduce((sum, a) => {
    let cost = 0;
    for (let i = 0; i < (localAttributes[a.id] || 0); i++) {
      cost += getAttributeCost(a.id, i);
    }
    return sum + cost;
  }, 0);

  const totalSpent = coachingSpent + mentalSpent;
  const isOverBudget = totalSpent > totalPoints;
  const remainingPoints = totalPoints - totalSpent;

  // Keep every category inside the pool set by the Coaching Focus slider
  React.useEffect(() => {
    const coachingIds = coachingAttrs.map(a => a.id);
    const mentalIds = mentalAttrs.map(a => a.id);
    setLocalAttributes(prev => {
      // Never let a stored value sit above the tier ceiling
      const capped: Record<string, number> = { ...prev };
      for (const attr of ATTRIBUTE_DEFINITIONS) {
        const maxVal = getMaxValueForAttribute(attr, licenseTier, licenseType, experienceTier, experienceType);
        if ((capped[attr.id] || 0) > maxVal) capped[attr.id] = maxVal;
      }
      let next = capped;
      if (computeSpend(next, licenseType, experienceType, managementStyle) > totalPoints) {
        next = trimToBudget(next, totalPoints, licenseType, experienceType, managementStyle, localLocked);
      }
      next = trimToBudget(next, coachingBudget, licenseType, experienceType, managementStyle, localLocked, coachingIds);
      next = trimToBudget(next, mentalBudget, licenseType, experienceType, managementStyle, localLocked, mentalIds);
      return next;
    });
  }, [totalPoints, coachingBudget, mentalBudget, licenseTier, experienceTier, licenseType, experienceType, managementStyle]);

  // Check if attribute is available
  const isAttributeAvailable = (attr: AttributeDef) =>
    getEffectiveMax(attr) > 0;

  const handleAttributeChange = (attributeId: string, newValue: number) => {
    if (localLocked.includes(attributeId)) return;
    const attr = ATTRIBUTE_DEFINITIONS.find(a => a.id === attributeId)!;
    const maxVal = getEffectiveMax(attr);
    if (newValue < 0 || newValue > maxVal) return;

    const oldValue = localAttributes[attributeId] || 0;
    let additionalCost = 0;

    if (newValue > oldValue) {
      for (let i = oldValue; i < newValue; i++) {
        additionalCost += getAttributeCost(attributeId, i);
      }
    } else {
      for (let i = newValue; i < oldValue; i++) {
        additionalCost -= getAttributeCost(attributeId, i);
      }
    }

    const categoryBudget = attr.category === 'coaching' ? coachingBudget : mentalBudget;
    const categorySpent = attr.category === 'coaching' ? coachingSpent : mentalSpent;

    if (totalSpent + additionalCost > totalPoints) return;
    if (categorySpent + additionalCost > categoryBudget) return;

    setLocalAttributes(prev => ({ ...prev, [attributeId]: newValue }));
  };

  const handleLockToggle = (attributeId: string) => {
    setLocalLocked(prev =>
      prev.includes(attributeId)
        ? prev.filter(a => a !== attributeId)
        : [...prev, attributeId]
    );
    actions.toggleAttributeLock(attributeId);
  };

  const handleFocusChange = (newFocus: number) => {
    // Only re-splits the pool. Attribute values are never auto-assigned here -
    // they change with +/- or by applying a management style preset.
    setLocalFocus(newFocus);
  };

  // Smart redistribution respecting locks, affinities, and tier limits
  const redistributeUnlocked = (
    focus: number,
    weights?: Record<string, number>,
    targets?: Record<string, number | undefined>
  ) => {
    const { coachingBudget: newCoachingBudget, mentalBudget: newMentalBudget } =
      calculateCategoryBudgets(coachingPoints, experiencePoints, focus);

    const unlockedCoaching = coachingAttrs.filter(a =>
      !localLocked.includes(a.id) && isAttributeAvailable(a)
    );
    const unlockedMental = mentalAttrs.filter(a =>
      !localLocked.includes(a.id) && isAttributeAvailable(a)
    );

    // Points already committed to locked attributes come out of the pool first
    const lockedCoachingSpend = coachingAttrs
      .filter(a => localLocked.includes(a.id))
      .reduce((sum, a) => sum + costOf(a.id, localAttributes[a.id] || 0), 0);
    const lockedMentalSpend = mentalAttrs
      .filter(a => localLocked.includes(a.id))
      .reduce((sum, a) => sum + costOf(a.id, localAttributes[a.id] || 0), 0);

    // Distribute by spending budget proportionally with affinity awareness
    const newValues: Record<string, number> = {};

    distributeByBudget(unlockedCoaching, Math.max(0, newCoachingBudget - lockedCoachingSpend), newValues, weights, targets);
    distributeByBudget(unlockedMental, Math.max(0, newMentalBudget - lockedMentalSpend), newValues, weights, targets);

    setLocalAttributes(prev =>
      trimToBudget({ ...prev, ...newValues }, totalPoints, licenseType, experienceType, managementStyle, localLocked)
    );
  };

  // Spend toward a style's target profile, richest target first, so a preset lands on a
  // readable shape (one or two peaks, a clear tail) instead of a flat spread.
  const distributeByBudget = (
    attrs: AttributeDef[],
    budget: number,
    output: Record<string, number>,
    weights?: Record<string, number>,
    targets?: Record<string, number | undefined>
  ) => {
    if (attrs.length === 0) return;

    attrs.forEach(attr => {
      output[attr.id] = 0;
    });

    let remainingBudget = budget;

    const buyToward = (targetOf: (attr: AttributeDef) => number) => {
      while (remainingBudget > 0) {
        let chosen: AttributeDef | null = null;
        let chosenCost = 0;
        let chosenScore = -Infinity;
        let chosenWeight = -Infinity;

        for (const attr of attrs) {
          const current = output[attr.id] || 0;
          const goal = targetOf(attr);
          if (current >= goal || current >= getEffectiveMax(attr)) continue;
          const cost = getAttributeCost(attr.id, current);
          if (cost > remainingBudget) continue;

          // Furthest from its goal goes first, which makes the strongest targets climb
          const score = (goal - current) / goal;
          const weight = weights?.[attr.id] ?? 1;
          if (score > chosenScore || (score === chosenScore && weight > chosenWeight)) {
            chosen = attr;
            chosenCost = cost;
            chosenScore = score;
            chosenWeight = weight;
          }
        }

        if (!chosen) break;

        output[chosen.id] = (output[chosen.id] || 0) + 1;
        remainingBudget -= chosenCost;
      }
    };

    // 1) The style's own areas, up toward their targets
    buyToward(attr => targets?.[attr.id] ?? 0);
    // 2) Grow the whole profile in steps until the pool is spent, so a maxed licence and
    //    experience lift every attribute instead of stranding points in low tail goals.
    //    Unlisted attributes get a slightly different floor so the tail stays readable.
    for (let round = 0; round < 24 && remainingBudget > 0; round++) {
      const factor = 1 + 0.12 * (round + 1);
      buyToward(attr => {
        const base = targets?.[attr.id] ?? 5 + (attr.id.charCodeAt(0) % 4);
        return Math.min(getEffectiveMax(attr), Math.ceil(base * factor));
      });
    }
  };

  const handlePresetApply = (styleId: string) => {
    const style = MANAGEMENT_STYLES.find(s => s.id === styleId);
    if (!style) return;

    // Check requirements
    if (!isStyleAvailable(style, licenseTier, licenseType, experienceTier, experienceType)) return;

    // Apply focus and redistribute
    const focusMap: Record<string, number> = {
      tactician: 75, manManager: 25, developer: 50, disciplinarian: 65,
      attacking: 60, defensive: 65, balanced: 50
    };
    const newFocus = focusMap[styleId] || 50;
    setLocalFocus(newFocus);

    // Presets are the only control that auto-allocates; the style weights shape the allocation
    redistributeUnlocked(newFocus, style.focus, style.attributes);

    actions.setManagementStyle(styleId);
    setShowPresetApplied(style.name);
    setTimeout(() => setShowPresetApplied(null), 2000);
  };

  // Specialization records the tactical identity and its perks - it never assigns points
  const handleSpecializationChange = (spec: typeof selectedSpecialization) => {
    setSelectedSpecialization(spec);
    actions.setManagerProfileField('tacticalSpecialization', spec);
  };

  const handleRedistribute = () => {
    redistributeUnlocked(localFocus);
  };

  const handleLockAll = () => {
    const allIds = ATTRIBUTE_DEFINITIONS.filter(a => isAttributeAvailable(a)).map(a => a.id);
    setLocalLocked(allIds);
    allIds.forEach(attr => actions.toggleAttributeLock(attr));
  };

  const handleClearAll = () => {
    const cleared: Record<string, number> = {};
    ATTRIBUTE_DEFINITIONS.forEach(attr => {
      cleared[attr.id] = 0;
    });
    setLocalAttributes(cleared);
  };

  const handleUnlockAll = () => {
    setLocalLocked([]);
    ATTRIBUTE_DEFINITIONS.forEach(attr => {
      if (lockedAttributes.includes(attr.id)) {
        actions.toggleAttributeLock(attr.id);
      }
    });
  };

  // Validation: check if we meet minimum for license
  const licenseReq = COACHING_LICENSES.find(l => l.id === managerProfile.coachingLicense);
  const expReq = PLAYING_EXPERIENCE.find(e => e.id === managerProfile.playingExperience);

  // Synergies follow the chosen tactical specialization
  const specSynergies = SPECIALIZATION_SYNERGIES[selectedSpecialization];

  const SPEC_OPTIONS: Array<{ id: Specialization; label: string }> = [
    { id: 'balanced', label: 'Balanced' },
    { id: 'attacking', label: 'Attacking' },
    { id: 'defending', label: 'Defending' },
    { id: 'possession', label: 'Possession' },
    { id: 'transition', label: 'Transition' },
    { id: 'setpieces', label: 'Set Pieces' },
    { id: 'youth', label: 'Youth Dev' },
  ];

  const renderAttrList = (list: AttributeDef[], budget: number, spent: number) => (
    <div className="space-y-2.5">
      {list.map((attr, idx) => {
        const val = localAttributes[attr.id] || 0;
        const maxVal = getMaxValueForAttribute(attr, licenseTier, licenseType, experienceTier, experienceType);
        const nextCost = getAttributeCost(attr.id, val);
        const aff = getAffinityMultiplier(attr, licenseType, experienceType);
        const synBonus = getSynergyBonus(attr.id, localAttributes, specSynergies);
        const synSources: SynergySource[] = [];
        return (
          <AttributeBar
            key={attr.id}
            attribute={attr}
            value={val}
            effectiveValue={Math.min(20, val + synBonus)}
            synergyBonus={synBonus}
            synergySources={synSources}
            maxValue={maxVal}
            nextCost={nextCost}
            locked={localLocked.includes(attr.id)}
            affinityMultiplier={aff}
            onChange={(nv) => handleAttributeChange(attr.id, nv)}
            onLockToggle={() => handleLockToggle(attr.id)}
            totalSpent={coachingSpent + mentalSpent}
            totalPoints={totalPoints}
            budget={budget}
            spentInCategory={spent}
            index={idx}
          />
        );
      })}
    </div>
  );

  const totalSpentAll = coachingSpent + mentalSpent;

  return (
    <div className="h-full min-h-0 flex flex-col">
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-4 sm:px-6 py-4 space-y-5 max-w-6xl mx-auto w-full">
        {/* Sticky Glass Budget & Focus HUD */}
        <div
          ref={statsRef}
          className="sticky top-0 z-20 rounded-3xl border border-white/15 bg-card/80 backdrop-blur-2xl p-4 sm:p-5 shadow-2xl space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-2">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Points Left</p>
                <p className={cn('font-display text-2xl font-bold font-num', remainingPoints < 0 ? 'text-rose-400' : 'text-emerald-400')}>
                  {remainingPoints} <span className="text-xs font-normal text-muted-foreground">/ {totalPoints}</span>
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">License</p>
                <p className="font-semibold">{licenseReq?.name} (T{licenseReq?.tier})</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Experience</p>
                <p className="font-semibold">{expReq?.name} (T{expReq?.tier})</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="outline" onClick={handleRedistribute}>
                <ArrowLeftRight className="h-3.5 w-3.5" /> Auto-Balance
              </Button>
              <Button size="sm" variant="outline" onClick={handleUnlockAll}>
                <Unlock className="h-3.5 w-3.5" /> Unlock All
              </Button>
              <Button size="sm" variant="ghost" onClick={handleClearAll}>
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </Button>
            </div>
          </div>

          {/* Focus Split Slider & Specialization Pills */}
          <div className="grid gap-4 md:grid-cols-12 items-center pt-2 border-t border-white/10">
            <div className="md:col-span-5 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-emerald-400">Coaching {localFocus}% ({coachingSpent}/{coachingBudget})</span>
                <span className="font-semibold text-sky-400">Mental {100 - localFocus}% ({mentalSpent}/{mentalBudget})</span>
              </div>
              <input
                type="range"
                min={20}
                max={80}
                value={localFocus}
                onChange={(e) => handleFocusChange(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>

            <div className="md:col-span-7 flex flex-wrap items-center gap-1.5 justify-end">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground mr-1">Identity:</span>
              {SPEC_OPTIONS.map((sp) => {
                const active = selectedSpecialization === sp.id;
                return (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => handleSpecializationChange(sp.id)}
                    className={cn(
                      'rounded-full px-3 py-1 text-xs font-medium border transition-all cursor-pointer',
                      active
                        ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300 shadow-sm'
                        : 'border-white/10 bg-white/[0.03] text-muted-foreground hover:text-foreground hover:bg-white/[0.08]'
                    )}
                  >
                    {sp.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Preset Strip */}
        <div className="rounded-2xl border border-white/10 bg-card/50 backdrop-blur-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <Sparkles className="h-3.5 w-3.5 text-emerald-400" /> Management Archetypes
            </div>
            {showPresetApplied && (
              <Badge variant="outline" className="text-[11px] border-emerald-500/40 text-emerald-400">
                Applied {showPresetApplied}
              </Badge>
            )}
          </div>
          <ManagementStylePresets
            styles={MANAGEMENT_STYLES}
            activeStyle={managementStyle}
            lockedAttributes={localLocked}
            onApply={handlePresetApply}
          />
        </div>

        {/* Two-Column Frosted Glass Attribute Grid */}
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-3xl border border-white/10 bg-card/55 backdrop-blur-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="font-display text-lg font-bold">Coaching Attributes</h3>
                <p className="text-xs text-muted-foreground">On-pitch training, tactics &amp; technical mastery</p>
              </div>
              <Badge variant="outline" className="font-num border-emerald-500/30 text-emerald-400">
                {coachingSpent} / {coachingBudget} pts
              </Badge>
            </div>
            {renderAttrList(coachingAttrs, coachingBudget, coachingSpent)}
          </div>

          <div className="rounded-3xl border border-white/10 bg-card/55 backdrop-blur-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="font-display text-lg font-bold">Mental &amp; Leadership</h3>
                <p className="text-xs text-muted-foreground">Man-management, motivation, scouting &amp; discipline</p>
              </div>
              <Badge variant="outline" className="font-num border-sky-500/30 text-sky-400">
                {mentalSpent} / {mentalBudget} pts
              </Badge>
            </div>
            {renderAttrList(mentalAttrs, mentalBudget, mentalSpent)}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================
// AttributeBar Component - Single vertical bar with drag, lock, affinity indicator
// ============================================

interface AttributeBarProps {
  attribute: AttributeDef;
  value: number;
  effectiveValue: number;
  synergyBonus: number;
  synergySources: SynergySource[];
  maxValue: number;
  nextCost: number;
  locked: boolean;
  affinityMultiplier: number;
  onChange: (newValue: number) => void;
  onLockToggle: () => void;
  totalSpent: number;
  totalPoints: number;
  budget: number;
  spentInCategory: number;
  index: number;
}

function AttributeBar({
  attribute,
  value,
  effectiveValue,
  synergyBonus,
  synergySources,
  maxValue,
  nextCost,
  locked,
  affinityMultiplier,
  onChange,
  onLockToggle,
  totalSpent,
  totalPoints,
  budget,
  spentInCategory,
  index,
}: AttributeBarProps) {
  // The bar always renders the full 0-20 range, so a tier cap looks capped, not full
  const MAX_SCALE = 20;
  const percentage = Math.min(100, (value / MAX_SCALE) * 100);
  const capPercentage = Math.min(100, (maxValue / MAX_SCALE) * 100);
  const isOverBudget = totalSpent > totalPoints;
  const canIncrease =
    value < maxValue &&
    !locked &&
    totalSpent + nextCost <= totalPoints &&
    spentInCategory + nextCost <= budget;
  const canDecrease = value > 0 && !locked;
  const isNearMax = value >= maxValue * 0.85;
  const isLow = value <= maxValue * 0.25 && value > 0;
  const hasAffinity = affinityMultiplier < 1;

  const Icon = attribute.icon;
  const categoryColor = attribute.color;
  const categoryBgColor = attribute.bgColor;
  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.03 }}
      className="p-3 glass-card relative group"
    >
      <div className="flex items-start gap-2.5">
        {/* Lock/Unlock Toggle */}
        <button
          onClick={onLockToggle}
          className={cn(
            'flex-shrink-0 flex h-8 w-8 items-center justify-center rounded-lg transition-colors',
            locked
              ? 'bg-primary/20 text-primary hover:bg-primary/30'
              : 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground'
          )}
          aria-label={locked ? 'Unlock attribute' : 'Lock attribute'}
        >
          {locked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
        </button>

        {/* Attribute Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-primary/10">
              <Icon className={cn('h-3.5 w-3.5', categoryColor)} />
            </div>
            <span className="font-medium text-sm truncate">{attribute.name}</span>
            {hasAffinity && (
              <Badge variant="secondary" className="text-[10px] bg-green-500/20 text-green-400">
                Affinity
              </Badge>
            )}
            {locked && (
              <Badge variant="secondary" className="text-[10px]">Locked</Badge>
            )}
          </div>
          <p className="text-[11px] leading-tight text-muted-foreground mt-0.5 line-clamp-1" title={attribute.description}>{attribute.description}</p>

          {/* Cost & Affinity Info */}
          <div className="flex items-center gap-1.5 mt-1 text-[11px] text-muted-foreground flex-wrap">
            <span>{value >= maxValue ? (maxValue >= 20 ? 'Maxed out' : 'At tier cap') : `Next: ${nextCost} pts`}</span>
            <Separator orientation="vertical" className="h-3" />
            <span>Max: {maxValue}/20</span>
            {synergySources.map(source => (
              <span key={source.name} className="text-green-400">
                +{source.pct}% {source.name}
              </span>
            ))}
            {hasAffinity && (
              <>
                <Separator orientation="vertical" className="h-3" />
                <span className="text-green-400">{Math.round((1 - affinityMultiplier) * 100)}% cheaper</span>
              </>
            )}
          </div>
        </div>

                {/* Level gauge + / - controls */}
        <div className="flex flex-shrink-0 flex-col items-center gap-1.5">
          <div
            className={cn(
              'relative h-[72px] w-3 overflow-hidden rounded-full bg-muted/40 shadow-inner ring-1 ring-inset ring-border/50',
              locked && 'opacity-60'
            )}
          >
            {/* Everything above the current cap is unreachable - hatched out */}
            <div
              className="absolute inset-x-0 top-0 bg-[repeating-linear-gradient(135deg,hsl(var(--muted-foreground)/0.22)_0,hsl(var(--muted-foreground)/0.22)_1px,transparent_1px,transparent_4px)]"
              style={{ height: `${Math.max(0, 100 - capPercentage)}%` }}
            />
            {/* Level ticks every 5 points (5/10/15 on the 20 scale) */}
            {[25, 50, 75].map(tick => (
              <div
                key={tick}
                className="absolute inset-x-0 h-px bg-background/50"
                style={{ bottom: `${tick}%` }}
              />
            ))}
            {/* Filled portion */}
            <motion.div
              className="absolute bottom-0 w-full rounded-full bg-gradient-to-t from-primary/35 via-primary/65 to-primary shadow-[0_0_10px_hsl(var(--primary)/0.5)]"
              initial={false}
              animate={{ height: `${percentage}%` }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
            />
            {/* Synergy bonus indicator */}
            {synergyBonus > 0 && (
              <motion.div
                className="absolute w-full rounded-full bg-gradient-to-t from-green-400/20 to-green-400/70"
                style={{
                  bottom: `${percentage}%`,
                  height: `${Math.min(100 - percentage, (synergyBonus / MAX_SCALE) * 100)}%`,
                }}
                animate={{ opacity: [0.35, 0.9, 0.35] }}
                transition={{ duration: 1500, repeat: Infinity }}
              />
            )}
            {/* Tier cap edge - the most this attribute can reach right now */}
            <div
              className="absolute inset-x-0 h-[2px] bg-yellow-400/80 shadow-[0_0_8px_hsl(48_96%_53%/0.7)]"
              style={{ bottom: `${capPercentage}%` }}
            />
          </div>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => onChange(value - 1)}
              disabled={!canDecrease}
              className="flex h-5 w-5 items-center justify-center rounded-md bg-muted/60 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
              aria-label={`Decrease ${attribute.name}`}
            >
              <Minus className="h-3 w-3" />
            </button>
            <span className="w-5 text-center text-[11px] font-mono tabular-nums text-primary">{value}</span>
            <button
              type="button"
              onClick={() => onChange(value + 1)}
              disabled={!canIncrease}
              title={canIncrease ? `+1 for ${nextCost} pts` : undefined}
              className="flex h-5 w-5 items-center justify-center rounded-md bg-primary/20 text-primary transition-colors hover:bg-primary/30 disabled:cursor-not-allowed disabled:opacity-40"
              aria-label={`Increase ${attribute.name}`}
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
