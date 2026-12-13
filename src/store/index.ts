import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { api } from '@/lib/api';

// Bump whenever the club records change shape or get new FM ids, so a cached
// club list from an older build is refetched instead of trusted forever
// (without this a browser keeps its old ids and shows the wrong/no crests)
const CLUBS_DATASET_VERSION = 11;

export interface Club {
  id: string;
  name: string;
  shortName: string;
  city: string;
  nation: string;
  reputation: number;
  colors: { primary: string; secondary: string; tertiary: string };
  finances: { balance: number; transferBudget: number; wageBudget: number };
  stadium: { name: string; capacity: number };
  league?: string;
  uniqueId?: number | null;
}

export interface Player {
  id: string;
  firstName: string;
  lastName: string;
  fullName?: string;
  shortName?: string;
  eaId?: number;
  rarity?: string;
  nationality: string;
  dateOfBirth: string;
  position: string;
  allPositions?: string[];
  clubId: string;
  height?: string;
  weight?: string;
  preferredFoot?: string;
  weakFoot?: number;
  skillMoves?: number;
  accelerateType?: string;
  bodyType?: string;
  gender?: string;
  faceStats?: {
    pace: number;
    shooting: number;
    passing: number;
    dribbling: number;
    defending: number;
    physicality: number;
  };
  detailedStats?: Record<string, number>;
  playstylesPlus?: string[];
  playstylesBase?: string[];
  fcIqRoles?: string[];
  form?: number[];
  injuryStatus?: {
    isInjured: boolean;
    name?: string;
    weeks?: number;
    risk?: 'Low' | 'Medium' | 'High';
  };
  marketValueTrend?: 'rising' | 'stable' | 'declining';
  releaseClause?: number;
  squadRole?: string;
  attributes: {
    technical: number;
    mental: number;
    physical: number;
    goalkeeping?: number;
    // Detailed hattrk attributes
    pace?: number;
    finishing?: number;
    shortPassing?: number;
    dribbling?: number;
    defAwareness?: number;
    standingTackle?: number;
    vision?: number;
    crossing?: number;
    longPassing?: number;
    curve?: number;
    agility?: number;
    balance?: number;
    reactions?: number;
    ballControl?: number;
    composure?: number;
    interceptions?: number;
    headingAccuracy?: number;
    slidingTackle?: number;
    jumping?: number;
    stamina?: number;
    strength?: number;
    aggression?: number;
    gkDiving?: number;
    gkReflexes?: number;
    gkPositioning?: number;
    gkHandling?: number;
  };
  value: number;
  wage: number;
  contractUntil: string;
  morale: number;
  condition: number;
  overall?: number;
  age?: number;
}

interface Staff {
  id: string;
  firstName: string;
  lastName: string;
  role: string;
  nationality: string;
  attributes: Record<string, number>;
  contractUntil: string;
}

interface Fixture {
  id: string;
  homeTeamId: string;
  awayTeamId: string;
  date: string;
  competitionId: string;
  status: 'scheduled' | 'finished' | 'live';
  homeScore?: number;
  awayScore?: number;
}

interface Notification {
  id: string;
  type: 'match' | 'transfer' | 'injury' | 'contract' | 'board' | 'youth' | 'staff' | 'general';
  title: string;
  message: string;
  date: string;
  isRead: boolean;
}

interface ManagerProfile {
  firstName: string;
  lastName: string;
  nationality: string;
  dateOfBirth: string;
  preferredFormation: string;
  coachingBadges: string[];
  reputation: number;
  // New onboarding fields
  gender?: 'male' | 'female';
  coachingLicense?: string;
  playingExperience?: string;
  attributes?: Record<string, number>;
  managementStyle?: string;
  tacticalSpecialization?: string;
}

interface Settings {
  theme: 'dark' | 'light' | 'system';
  gameSpeed: number;
  soundEnabled: boolean;
  notificationsEnabled: boolean;
  autoSave: boolean;
  autoSaveInterval: number; // minutes
}

interface SaveSlot {
  index: number;
  name: string;
  club?: string;
  season?: string;
  date: string; // ISO timestamp
  playtime: number; // minutes
  isAutoSave: boolean;
  data?: any; // Full game state snapshot
}

interface GameState {
  careerId: string | null;
  club: Club | null;
  clubs: Club[];
  clubsDatasetVersion: number;
  players: Player[];
  staff: Staff[];
  fixtures: Fixture[];
  results: Fixture[];
  notifications: Notification[];
  currentDate: string;
  season: string;
  gameSpeed: number;
  managerProfile: ManagerProfile;
  settings: Settings;
  initialized: boolean;
  _hasHydrated: boolean;
  // Database loading state
  isLoadingDatabase: boolean;
  databaseLoadError: string | null;
  // Save system
  saveSlots: SaveSlot[];
  currentSaveSlot: number | null;
  autoSaveTimer: ReturnType<typeof setInterval> | null;
  // Onboarding state
  selectedLeagues: string[];
  managerAttributes: Record<string, number>;
  lockedAttributes: string[];
  coachingFocus: number; // 0-100
  managementStyle: string;
  onboardingStep: 'landing' | 'leagues' | 'manager-personal' | 'manager-qualifications' | 'manager-experience' | 'manager-attributes' | 'club' | 'confirm';
}

type GameActions = {
  setCareerId: (id: string | null) => void;
  initializeGame: () => void;
  initializeCareer: (club: Club, managerProfile: ManagerProfile, squadData: any) => void;
  advanceWeek: () => void;
  setCurrentDate: (dateIso: string) => void;
  addFixture: (fixture: Fixture) => void;
  simulateMatch: (fixtureId: string, precomputedSnap?: any) => Promise<void>;
  setGameSpeed: (speed: number) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  dismissNotification: (id: string) => void;
  updateSettings: (settings: Partial<Settings>) => void;
  saveCareer: () => void;
  loadCareer: () => void;
  setHasHydrated: (hasHydrated: boolean) => void;
  // New database actions
  loadFullDatabase: () => Promise<void>;
  loadClubSquad: (clubName: string) => Promise<{ club: Club; players: Player[]; staff: Staff[] } | null>;
  refreshSquad: () => Promise<void>;
  startCareerWithClub: (clubId: string, managerProfile: ManagerProfile) => Promise<void>;
  generateFixturesForLeague: (leagueName: string, clubId: string) => Fixture[];
  // Save system actions
  saveToSlot: (slotIndex: number, name?: string, isAutoSave?: boolean) => void;
  loadFromSlot: (slotIndex: number) => void;
  deleteSlot: (slotIndex: number) => void;
  resetCareer: () => void;
  exportSave: () => void;
  importSave: (file: File) => Promise<void>;
  initializeSaveSystem: () => void;
  startAutoSave: () => void;
  stopAutoSave: () => void;
  getSavePreview: (slotIndex: number) => SaveSlot | null;
  // Onboarding actions
  setSelectedLeagues: (leagues: string[]) => void;
  selectClub: (club: Club | null) => void;
  setManagerAttribute: (attribute: string, value: number) => void;
  toggleAttributeLock: (attribute: string) => void;
  setCoachingFocus: (focus: number) => void;
  setManagementStyle: (style: string) => void;
  setOnboardingStep: (step: GameState['onboardingStep']) => void;
  setManagerProfileField: <K extends keyof ManagerProfile>(field: K, value: ManagerProfile[K]) => void;
  applyManagementStylePreset: (style: string) => void;
  redistributeAttributes: () => void;
};

type GameStore = GameState & { actions: GameActions };

// Helper: Generate date of birth from age
function generateDOB(age: number): string {
  const year = new Date().getFullYear() - age;
  const month = 1 + Math.floor(Math.random() * 12);
  const day = 1 + Math.floor(Math.random() * 28);
  return new Date(year, month - 1, day).toISOString();
}

// Helper: Convert hattrk player to futbol player format
function convertHattrkPlayer(apiPlayer: any, clubId: string): Player {
  const attrs = apiPlayer.attributes || {};
  const overall = apiPlayer.overall || 60;
  const age = apiPlayer.age || 25;
  const isGK = apiPlayer.position === 'GK';

  // Check if API returned detailedStats (camelCase, already 0-99 from database.csv)
  const detailed = apiPlayer.detailedStats || {};
  const faceStats = apiPlayer.faceStats || {};

  // Helper to get stat from detailedStats (camelCase) or fall back to attrs (snake_case)
  // detailedStats are already 0-99 scale from CSV
  const getDetailed = (camelKey: string, snakeKey: string, fallback: number) => {
    if (detailed[camelKey] !== undefined && detailed[camelKey] !== null) {
      return Math.max(1, Math.min(99, Math.round(detailed[camelKey])));
    }
    if (attrs[snakeKey] !== undefined && attrs[snakeKey] !== null) {
      // attrs from hattrk API are 0-20 scale, convert to 0-99
      return Math.max(1, Math.min(99, Math.round(attrs[snakeKey] * 5)));
    }
    // faceStats are already 0-99
    if (faceStats[camelKey.toLowerCase()] !== undefined) {
      return Math.max(1, Math.min(99, Math.round(faceStats[camelKey.toLowerCase()])));
    }
    return fallback;
  };

  // Calculate base attributes from available detailed stats (0-99)
  const technical = Math.round((
    getDetailed('dribbling', 'stat_dribbling', 50) +
    getDetailed('shortPassing', 'stat_short_passing', 50) +
    getDetailed('finishing', 'stat_finishing', 50) +
    getDetailed('longPassing', 'stat_long_passing', 50) +
    getDetailed('vision', 'stat_vision', 50) +
    getDetailed('ballControl', 'stat_ball_control', 50) +
    getDetailed('curve', 'stat_curve', 50) +
    getDetailed('crossing', 'stat_crossing', 50)
  ) / 8);

  const mental = Math.round((
    getDetailed('defensiveAwareness', 'stat_defensive_awareness', 50) +
    getDetailed('vision', 'stat_vision', 50) +
    getDetailed('composure', 'stat_composure', 50) +
    getDetailed('interceptions', 'stat_interceptions', 50) +
    getDetailed('headingAccuracy', 'stat_heading_accuracy', 50) +
    getDetailed('defensiveAwareness', 'stat_defensive_awareness', 50) +
    getDetailed('reactions', 'stat_reactions', 50) +
    getDetailed('aggression', 'stat_aggression', 50)
  ) / 8);

  const physical = Math.round((
    getDetailed('sprintSpeed', 'stat_sprint_speed', 50) +
    getDetailed('acceleration', 'stat_acceleration', 50) +
    getDetailed('jumping', 'stat_jumping', 50) +
    getDetailed('stamina', 'stat_stamina', 50) +
    getDetailed('strength', 'stat_strength', 50) +
    getDetailed('balance', 'stat_balance', 50) +
    getDetailed('agility', 'stat_agility', 50)
  ) / 7);

  const goalkeeping = isGK ? Math.round((
    getDetailed('gkDiving', 'gk_diving', overall) +
    getDetailed('gkReflexes', 'gk_reflexes', overall) +
    getDetailed('gkPositioning', 'gk_positioning', overall) +
    getDetailed('gkHandling', 'gk_handling', overall)
  ) / 4) : undefined;

  const firstName = apiPlayer.firstName || apiPlayer.name?.split(' ')[0] || 'Player';
  const lastName = apiPlayer.lastName || apiPlayer.name?.split(' ').slice(1).join(' ') || '';

  return {
    id: apiPlayer.id || `${clubId}-${firstName}-${lastName}`.toLowerCase().replace(/\s+/g, '-'),
    firstName,
    lastName,
    nationality: apiPlayer.nationality || apiPlayer.nation || 'England',
    dateOfBirth: apiPlayer.dateOfBirth || generateDOB(age),
    position: apiPlayer.position || 'CM',
    clubId,
    attributes: {
      technical: Math.max(1, Math.min(99, technical)),
      mental: Math.max(1, Math.min(99, mental)),
      physical: Math.max(1, Math.min(99, physical)),
      goalkeeping: goalkeeping ? Math.max(1, Math.min(99, goalkeeping)) : undefined,
      // Use detailedStats directly (already 0-99 from CSV)
      pace: getDetailed('sprintSpeed', 'stat_sprint_speed', physical),
      finishing: getDetailed('finishing', 'stat_finishing', technical),
      shortPassing: getDetailed('shortPassing', 'stat_short_passing', technical),
      dribbling: getDetailed('dribbling', 'stat_dribbling', technical),
      defAwareness: getDetailed('defensiveAwareness', 'stat_defensive_awareness', mental),
      standingTackle: getDetailed('standingTackle', 'stat_standing_tackle', physical),
      vision: getDetailed('vision', 'stat_vision', mental),
      crossing: getDetailed('crossing', 'stat_crossing', technical),
      longPassing: getDetailed('longPassing', 'stat_long_passing', technical),
      curve: getDetailed('curve', 'stat_curve', technical),
      agility: getDetailed('agility', 'stat_agility', physical),
      balance: getDetailed('balance', 'stat_balance', physical),
      reactions: getDetailed('reactions', 'stat_reactions', mental),
      ballControl: getDetailed('ballControl', 'stat_ball_control', technical),
      composure: getDetailed('composure', 'stat_composure', mental),
      interceptions: getDetailed('interceptions', 'stat_interceptions', mental),
      headingAccuracy: getDetailed('headingAccuracy', 'stat_heading_accuracy', physical),
      slidingTackle: getDetailed('slidingTackle', 'stat_sliding_tackle', physical),
      jumping: getDetailed('jumping', 'stat_jumping', physical),
      stamina: getDetailed('stamina', 'stat_stamina', physical),
      strength: getDetailed('strength', 'stat_strength', physical),
      aggression: getDetailed('aggression', 'stat_aggression', mental),
      gkDiving: isGK ? getDetailed('gkDiving', 'gk_diving', goalkeeping || 50) : undefined,
      gkReflexes: isGK ? getDetailed('gkReflexes', 'gk_reflexes', goalkeeping || 50) : undefined,
      gkPositioning: isGK ? getDetailed('gkPositioning', 'gk_positioning', goalkeeping || 50) : undefined,
      gkHandling: isGK ? getDetailed('gkHandling', 'gk_handling', goalkeeping || 50) : undefined,
    },
    value: apiPlayer.value || Math.round(100000 + overall * 100000 + Math.random() * 50000000),
    wage: apiPlayer.wage || Math.round(5000 + overall * 2000 + Math.random() * 200000),
    contractUntil: apiPlayer.contractUntil || new Date(new Date().getFullYear() + 1 + Math.floor(Math.random() * 4), 5, 30).toISOString(),
    morale: apiPlayer.morale || 50 + Math.floor(Math.random() * 50),
    condition: apiPlayer.condition || 70 + Math.floor(Math.random() * 30),
    overall,
    age,
    fullName: apiPlayer.fullName || `${firstName} ${lastName}`.trim(),
    shortName: apiPlayer.shortName || apiPlayer.player_name || apiPlayer.commonName || null,
    eaId: apiPlayer.eaId,
    rarity: apiPlayer.rarity,
    allPositions: apiPlayer.allPositions || (apiPlayer.position ? [apiPlayer.position] : ['CM']),
    height: apiPlayer.height,
    weight: apiPlayer.weight,
    preferredFoot: apiPlayer.preferredFoot || 'Right',
    weakFoot: apiPlayer.weakFoot || 3,
    skillMoves: apiPlayer.skillMoves || 3,
    accelerateType: apiPlayer.accelerateType,
    bodyType: apiPlayer.bodyType,
    gender: apiPlayer.gender || 'Male',
    faceStats: apiPlayer.faceStats,
    detailedStats: apiPlayer.detailedStats,
    playstylesPlus: apiPlayer.playstylesPlus,
    playstylesBase: apiPlayer.playstylesBase,
    fcIqRoles: apiPlayer.fcIqRoles,
  };
}

// Helper: Generate staff for a club
function generateStaff(clubId: string, clubName: string): Staff[] {
  const FIRST_NAMES = ['James', 'Thomas', 'William', 'Alexander', 'Michael', 'Daniel', 'David', 'Christopher', 'Matthew', 'Anthony', 'Marcus', 'Oliver', 'Harry', 'Jack', 'Charlie', 'George', 'Alfie', 'Noah', 'Leo', 'Oscar', 'Lucas', 'Finley', 'Max', 'Theo', 'Edward', 'Henry', 'Joshua', 'Freddie', 'Archie', 'Isaac'];
  const LAST_NAMES = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez', 'Hernandez', 'Lopez', 'Gonzalez', 'Wilson', 'Anderson', 'Thomas', 'Taylor', 'Moore', 'Jackson', 'Martin', 'Lee', 'Perez', 'Thompson', 'White', 'Harris', 'Sanchez', 'Clark', 'Ramirez', 'Lewis', 'Robinson'];
  const NATIONALITIES = ['England', 'Spain', 'Germany', 'France', 'Italy', 'Portugal', 'Brazil', 'Argentina', 'Netherlands', 'Belgium', 'Croatia', 'Serbia', 'Poland', 'Switzerland', 'Denmark', 'Sweden', 'Norway', 'Turkey', 'Uruguay', 'Colombia'];

  const roles = ['Assistant Manager', 'Goalkeeping Coach', 'Fitness Coach', 'Physiotherapist', 'Scout', 'Youth Coach'];
  return roles.map((role, i) => ({
    id: `staff-${clubId}-${i}`,
    firstName: FIRST_NAMES[Math.floor(Math.random() * FIRST_NAMES.length)],
    lastName: LAST_NAMES[Math.floor(Math.random() * LAST_NAMES.length)],
    role,
    nationality: NATIONALITIES[Math.floor(Math.random() * NATIONALITIES.length)],
    attributes: {
      coaching: 10 + Math.floor(Math.random() * 10),
      tactical: 10 + Math.floor(Math.random() * 10),
      motivation: 10 + Math.floor(Math.random() * 10),
    },
    contractUntil: new Date(new Date().getFullYear() + 2 + Math.floor(Math.random() * 3), 5, 30).toISOString(),
  }));
}

// Helper: Generate future league fixtures starting August 17 (after July–mid-Aug preseason)
function generateFixturesForLeague(clubId: string, clubs: Club[], clubLeague?: string): Fixture[] {
  const fixtures: Fixture[] = [];

  // Get clubs in the same league
  const leagueClubs = clubLeague
    ? clubs.filter(c => c.league === clubLeague && c.id !== clubId)
    : clubs.filter(c => c.id !== clubId).slice(0, 19);

  if (leagueClubs.length === 0) return fixtures;

  // League kicks off August 17, 2024; July 1 – Aug 16 is Preseason (no scheduled matches except user-arranged friendlies)
  const intlBreaks: Array<[number, number, number]> = [
    [9, 2, 11],
    [10, 7, 16],
    [11, 11, 20],
    [3, 17, 26],
  ];
  let cursor = new Date('2024-08-17T15:00:00.000Z');
  const nextLeagueDate = () => {
    while (intlBreaks.some(([m, d1, d2]) => cursor.getUTCMonth() + 1 === m && cursor.getUTCDate() >= d1 && cursor.getUTCDate() <= d2)) {
      cursor = new Date(cursor.getTime() + 7 * 24 * 60 * 60 * 1000);
    }
    const iso = cursor.toISOString();
    cursor = new Date(cursor.getTime() + 7 * 24 * 60 * 60 * 1000);
    return iso;
  };

  // First half (home/away alternating) + second half return fixtures — NO fake past results
  leagueClubs.forEach((opponent, i) => {
    const isHomeFirst = i % 2 === 0;
    fixtures.push({
      id: `fixture-${clubId}-leg1-${i}`,
      homeTeamId: isHomeFirst ? clubId : opponent.id,
      awayTeamId: isHomeFirst ? opponent.id : clubId,
      date: nextLeagueDate(),
      competitionId: clubLeague || 'league',
      status: 'scheduled',
    });
  });

  leagueClubs.forEach((opponent, i) => {
    const isHomeFirst = i % 2 === 0;
    fixtures.push({
      id: `fixture-${clubId}-leg2-${i}`,
      homeTeamId: isHomeFirst ? opponent.id : clubId,
      awayTeamId: isHomeFirst ? clubId : opponent.id,
      date: nextLeagueDate(),
      competitionId: clubLeague || 'league',
      status: 'scheduled',
    });
  });

  return fixtures.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
}

// Helper: Generate sample notifications
function generateNotifications(): Notification[] {
  const types: Notification['type'][] = ['match', 'transfer', 'injury', 'contract', 'board', 'youth', 'staff', 'general'];
  const titles = {
    match: ['Match Result', 'Upcoming Fixture', 'Team News'],
    transfer: ['Transfer Offer', 'Contract Negotiation', 'Scout Report'],
    injury: ['Injury Update', 'Player Recovery', 'Training Injury'],
    contract: ['Contract Expiring', 'New Contract Offered', 'Contract Rejected'],
    board: ['Board Meeting', 'Budget Update', 'Expectations Review'],
    youth: ['Youth Intake', 'Youth Player Promotion', 'Youth Tournament'],
    staff: ['Staff Resignation', 'New Staff Hired', 'Staff Contract'],
    general: ['Media Interview', 'Fan Feedback', 'Stadium Update'],
  };

  return Array.from({ length: 8 }, (_, i) => {
    const type = types[i % types.length];
    const titleOptions = titles[type];
    return {
      id: `notification-${i}`,
      type,
      title: titleOptions[Math.floor(Math.random() * titleOptions.length)],
      message: `This is a sample ${type} notification message for demonstration purposes.`,
      date: new Date(Date.now() - i * 24 * 60 * 60 * 1000).toISOString(),
      isRead: i > 2,
    };
  });
}

// Create actions outside the store for stable references
const createActions = (set: any, get: any): GameActions => ({
  setCareerId: (id: string | null) => {
    set((draft: any) => {
      draft.careerId = id;
    });
  },

  initializeGame: () => {
    const state = get();
    if (state.initialized) return;

    // Use first club from loaded database or fallback
    const club = state.clubs.length > 0 ? state.clubs[0] : null;
    if (!club) return;

    const players: Player[] = [];
    const staff = generateStaff(club.id, club.name);
    const allFixtures = generateFixturesForLeague(club.id, state.clubs, club.league);
    const fixtures = allFixtures.filter(f => f.status === 'scheduled');
    const results = allFixtures.filter(f => f.status === 'finished');
    const notifications = generateNotifications();

    set((draft: any) => {
      draft.club = club;
      draft.players = players;
      draft.staff = staff;
      draft.fixtures = fixtures;
      draft.results = results;
      draft.notifications = notifications;
      draft.initialized = true;
    });
  },

  initializeCareer: (club: Club, managerProfile: ManagerProfile, squadData: any) => {
    // Convert API squad data to Player format
    const players: Player[] = (squadData.players || []).map((p: any, i: number) =>
      convertHattrkPlayer(p, club.id)
    );

    // Generate staff if not provided
    const staff: Staff[] = generateStaff(club.id, club.name);

    // Generate fixtures for the club
    const allFixtures = generateFixturesForLeague(club.id, get().clubs, club.league);
    const fixtures = allFixtures.filter(f => f.status === 'scheduled');
    const results = allFixtures.filter(f => f.status === 'finished');
    const notifications = generateNotifications();

    set((draft: any) => {
      draft.club = club;
      draft.players = players;
      draft.staff = staff;
      draft.fixtures = fixtures;
      draft.results = [];
      draft.notifications = notifications;
      draft.managerProfile = managerProfile;
      draft.initialized = true;
      // Always begin at start of Preseason (July 1, 2024)
      draft.currentDate = '2024-07-01T09:00:00.000Z';
      draft.season = '2024/25';
    });
  },

  setCurrentDate: (dateIso: string) => {
    set((draft: any) => {
      draft.currentDate = dateIso;
    });
  },

  addFixture: (fixture: Fixture) => {
    set((draft: any) => {
      draft.fixtures.push(fixture);
      draft.fixtures.sort((a: Fixture, b: Fixture) => new Date(a.date).getTime() - new Date(b.date).getTime());
    });
  },

  advanceWeek: () => {
    set((draft: any) => {
      const currentDate = new Date(draft.currentDate);
      currentDate.setDate(currentDate.getDate() + 7);
      draft.currentDate = currentDate.toISOString();

      // Only resolve fixtures scheduled on or before the new currentDate (never play August league matches in July preseason!)
      while (draft.fixtures.length > 0 && new Date(draft.fixtures[0].date).getTime() <= currentDate.getTime()) {
        const fixture = draft.fixtures.shift()!;
        const homeScore = Math.floor(Math.random() * 4);
        const awayScore = Math.floor(Math.random() * 4);
        draft.results.unshift({
          ...fixture,
          status: 'finished',
          homeScore,
          awayScore,
        });

        const isHome = fixture.homeTeamId === draft.club?.id;
        const ourScore = isHome ? homeScore : awayScore;
        const theirScore = isHome ? awayScore : homeScore;
        const result = ourScore > theirScore ? 'won' : ourScore === theirScore ? 'drew' : 'lost';

        draft.notifications.unshift({
          id: `notification-${Date.now()}-${fixture.id}`,
          type: 'match',
          title: 'Match Result',
          message: `${draft.club?.name} ${result} ${ourScore}-${theirScore}`,
          date: fixture.date,
          isRead: false,
        });
      }
    });
  },

  setGameSpeed: (speed: number) => {
    set((draft: any) => {
      draft.gameSpeed = Math.max(0, Math.min(3, speed));
    });
  },

  markNotificationRead: (id: string) => {
    set((draft: any) => {
      const notification = draft.notifications.find((n: any) => n.id === id);
      if (notification) notification.isRead = true;
    });
  },

  markAllNotificationsRead: () => {
    set((draft: any) => {
      draft.notifications.forEach((n: any) => n.isRead = true);
    });
  },

  dismissNotification: (id: string) => {
    set((draft: any) => {
      draft.notifications = draft.notifications.filter((n: any) => n.id !== id);
    });
  },

  updateSettings: (newSettings: Partial<Settings>) => {
    set((draft: any) => {
      Object.assign(draft.settings, newSettings);
    });
  },

  saveCareer: () => {
    console.log('Career saved');
  },

  loadCareer: () => {
    console.log('Career loaded');
  },

  simulateMatch: async (fixtureId: string, precomputedSnap?: any) => {
    const state = get();
    const fixture = state.fixtures.find((f: Fixture) => f.id === fixtureId) || state.results.find((f: Fixture) => f.id === fixtureId);
    if (!fixture) return;

    const homeClub = state.clubs.find((c: Club) => c.id === fixture.homeTeamId);
    const awayClub = state.clubs.find((c: Club) => c.id === fixture.awayTeamId);
    if (!homeClub || !awayClub) return;

    try {
      const { api } = await import('@/lib/api');
      let snap = precomputedSnap;
      if (!snap && state.careerId) {
        snap = await api.simulateNextMatch(state.careerId, fixtureId);
      }

      let result: any;
      if (snap) {
        const s = snap.summary || {};
        const st = s.stats || {};
        result = {
          homeScore: snap.homeScore ?? s.homeScore ?? 0,
          awayScore: snap.awayScore ?? s.awayScore ?? 0,
          homeXG: snap.homeXG ?? st.xG?.home ?? s.homeXG ?? 0,
          awayXG: snap.awayXG ?? st.xG?.away ?? s.awayXG ?? 0,
          homePossession: snap.possession?.home ?? st.possession?.home ?? 50,
          awayPossession: snap.possession?.away ?? st.possession?.away ?? 50,
          homeShots: st.shots?.home ?? st.home?.shots ?? 0,
          awayShots: st.shots?.away ?? st.away?.shots ?? 0,
          homeShotsTarget: st.shotsOnTarget?.home ?? st.home?.shotsOnTarget ?? 0,
          awayShotsTarget: st.shotsOnTarget?.away ?? st.away?.shotsOnTarget ?? 0,
          homeCorners: st.corners?.home ?? st.home?.corners ?? 0,
          awayCorners: st.corners?.away ?? st.away?.corners ?? 0,
          homeFouls: st.fouls?.home ?? st.home?.fouls ?? 0,
          awayFouls: st.fouls?.away ?? st.away?.fouls ?? 0,
          events: s.events || [],
          playerRatings: s.playerRatings || null,
        };
      } else {
        const raw = await api.simulateMatch({
          homeClub: homeClub.name,
          awayClub: awayClub.name,
          homeFormation: '4-3-3',
          awayFormation: '4-3-3',
        });
        result = {
          homeScore: raw.homeScore,
          awayScore: raw.awayScore,
          homeXG: (raw as any).homeXG ?? 0,
          awayXG: (raw as any).awayXG ?? 0,
          homePossession: (raw as any).possession?.home ?? 50,
          awayPossession: (raw as any).possession?.away ?? 50,
          homeShots: (raw as any).stats?.home?.shots ?? 0,
          awayShots: (raw as any).stats?.away?.shots ?? 0,
          homeShotsTarget: (raw as any).stats?.home?.shotsOnTarget ?? 0,
          awayShotsTarget: (raw as any).stats?.away?.shotsOnTarget ?? 0,
          homeCorners: (raw as any).stats?.home?.corners ?? 0,
          awayCorners: (raw as any).stats?.away?.corners ?? 0,
          homeFouls: (raw as any).stats?.home?.fouls ?? 0,
          awayFouls: (raw as any).stats?.away?.fouls ?? 0,
          events: (raw as any).events || [],
          playerRatings: (raw as any).playerRatings || null,
        };
      }

      set((draft: any) => {
        draft.fixtures = draft.fixtures.filter((f: any) => f.id !== fixtureId);
        draft.results.unshift({
          ...fixture,
          ...result,
          homeTeam: { id: homeClub.id, name: homeClub.name },
          awayTeam: { id: awayClub.id, name: awayClub.name },
          status: 'finished',
        });

        const isHome = fixture.homeTeamId === draft.club?.id;
        const ourScore = isHome ? result.homeScore : result.awayScore;
        const theirScore = isHome ? result.awayScore : result.homeScore;
        const resultText = ourScore > theirScore ? 'won' : ourScore === theirScore ? 'drew' : 'lost';

        draft.notifications.unshift({
          id: `notification-${Date.now()}`,
          type: 'match',
          title: 'Match Result',
          message: `${draft.club?.name} ${resultText} ${ourScore}-${theirScore}`,
          date: fixture.date || draft.currentDate,
          isRead: false,
        });
      });
    } catch (error) {
      console.error('Match simulation failed:', error);
    }
  },

  setHasHydrated: (hasHydrated: boolean) => {
    set((draft: any) => {
      draft._hasHydrated = hasHydrated;
    });
  },

  // New: Load full database from FastAPI
  loadFullDatabase: async () => {
    const state = get();
    // Refetch when the cached clubs predate league data, FM ids or this dataset version,
    // otherwise the league filter and club crests work off stale records
    if (
      state.clubs.length > 0 &&
      state.clubsDatasetVersion === CLUBS_DATASET_VERSION &&
      state.clubs.every((c: { league?: string }) => !!c.league && 'uniqueId' in c)
    )
      return;

    set((draft: any) => {
      draft.isLoadingDatabase = true;
      draft.databaseLoadError = null;
    });

    try {
      const { api } = await import('@/lib/api');
      const clubsData = await api.getClubs();

      // Map API clubs to our Club interface
      const clubs: Club[] = clubsData.map((c: any) => ({
        id: c.id,
        name: c.name,
        shortName: c.shortName || c.name.substring(0, 3).toUpperCase(),
        city: c.city || 'Unknown',
        nation: c.nation || 'Unknown',
        reputation: c.reputation || 70,
        colors: c.colors || { primary: '#1a1a2e', secondary: '#ffffff', tertiary: '#e8e8e8' },
        finances: c.finances || { balance: 100000000, transferBudget: 50000000, wageBudget: 150000000 },
        stadium: c.stadium || { name: `${c.name} Stadium`, capacity: 30000 },
        league: c.league,
        uniqueId: c.uniqueId ?? null,
      }));

      set((draft: any) => {
        draft.clubs = clubs;
        draft.clubsDatasetVersion = CLUBS_DATASET_VERSION;
        draft.isLoadingDatabase = false;
      });

      // Carry corrected ids, colors, and league over to the club of an existing career, which
      // otherwise keeps the stale record it was saved with
      const current = get().club;
      if (current) {
        const match = clubs.find(c => c.id === current.id || c.name === current.name);
        if (match) {
          const needsUniqueId = match.uniqueId && match.uniqueId !== current.uniqueId;
          // Only overwrite colors when the fresh record has real colors (not the gray fallback)
          const freshHasColors = match.colors && match.colors.primary !== '#1a1a2e';
          const needsColors = freshHasColors && (
            !current.colors ||
            current.colors.primary === '#1a1a2e' ||
            current.colors.primary === current.colors.secondary
          );
          const needsLeague = match.league && !current.league;
          const needsStadium = match.stadium?.name && current.stadium?.name !== match.stadium.name;

          if (needsUniqueId || needsColors || needsLeague || needsStadium) {
            set((draft: any) => {
              if (needsUniqueId) draft.club.uniqueId = match.uniqueId;
              if (needsColors)   draft.club.colors   = match.colors;
              if (needsLeague)   draft.club.league   = match.league;
              if (needsStadium)  draft.club.stadium  = match.stadium;
            });
          }
        }
      }

      // Old builds auto-started a career with clubs[0]. A real career always has a manager
      // name, so drop that phantom club and land the player back on onboarding.
      const afterLoad = get();
      if (afterLoad.club && !afterLoad.managerProfile?.firstName) {
        set((draft: any) => {
          draft.club = null;
          draft.initialized = false;
          draft.players = [];
          draft.staff = [];
          draft.fixtures = [];
          draft.results = [];
        });
      }

      // Do NOT auto-start a career here: a club only exists once the player picks one,
      // which is what keeps the app on onboarding with no sidebar until then.
    } catch (error) {
      console.error('Failed to load full database:', error);
      set((draft: any) => {
        draft.isLoadingDatabase = false;
        draft.databaseLoadError = error instanceof Error ? error.message : 'Failed to load database';
      });
    }
  },

  // Reload the current club's squad from the database and replace stale persisted players
  refreshSquad: async () => {
    const club = get().club;
    if (!club) return;
    const data = await get().actions.loadClubSquad(club.name);
    if (data?.players?.length) {
      set({ players: data.players });
    }
  },

  // New: Load club squad from FastAPI
  loadClubSquad: async (clubName: string) => {
    try {
      const { api } = await import('@/lib/api');
      const squadData = await api.getSquad(clubName);

      if (!squadData || !squadData.players) {
        return null;
      }

      // Find the club in our loaded database
      const club = get().clubs.find((c: Club) => c.name === clubName || c.name === squadData.club?.name);
      const clubId = club?.id || squadData.club?.id || clubName.toLowerCase().replace(/\s+/g, '-');

      // Convert players
      const players: Player[] = squadData.players.map((p: any) => convertHattrkPlayer(p, clubId));

      // Generate staff
      const staff = generateStaff(clubId, clubName);

      // Return club data (use API club data if available, otherwise find in loaded clubs)
      const clubData: Club = club || {
        id: clubId,
        name: squadData.club?.name || clubName,
        shortName: squadData.club?.shortName || clubName.substring(0, 3).toUpperCase(),
        city: squadData.club?.city || 'Unknown',
        nation: squadData.club?.nation || 'Unknown',
        reputation: squadData.club?.reputation || 70,
        colors: squadData.club?.colors || { primary: '#1a1a2e', secondary: '#ffffff', tertiary: '#e8e8e8' },
        finances: squadData.club?.finances || { balance: 100000000, transferBudget: 50000000, wageBudget: 150000000 },
        stadium: squadData.club?.stadium || { name: `${clubName} Stadium`, capacity: 30000 },
        league: squadData.club?.league,
        uniqueId: squadData.club?.uniqueId ?? null,
      };

      return { club: clubData, players, staff };
    } catch (error) {
      console.error('Failed to load club squad:', error);
      return null;
    }
  },

  // New: Start career with selected club
  startCareerWithClub: async (clubId: string, managerProfile: ManagerProfile) => {
    const state = get();
    const club = state.clubs.find((c: Club) => c.id === clubId);

    if (!club) {
      console.error('Club not found:', clubId);
      return;
    }

    set((draft: any) => {
      draft.isLoadingDatabase = true;
      draft.databaseLoadError = null;
    });

    try {
      // Create persistent backend career on FastAPI/SQLite and store careerId
      try {
        const created = await api.createCareer({
          name: `${club.name} Career`,
          clubName: club.name,
          managerFirstName: managerProfile.firstName || 'Manager',
          managerLastName: managerProfile.lastName || 'One',
          managerNationality: managerProfile.nationality || 'England',
          preferredFormation: managerProfile.preferredFormation || '4-3-3',
          tacticalStyle: (managerProfile as any).tacticalStyle || 'Balanced',
          coachingLicense: managerProfile.coachingLicense || 'Continental Pro',
        });
        if (created?.career_id) {
          set((draft: any) => {
            draft.careerId = created.career_id;
          });
        }
      } catch (backendErr) {
        console.warn('Backend career creation skipped:', backendErr);
      }

      // Load the full squad for this club
      const squadData = await get().actions.loadClubSquad(club.name);

      if (squadData) {
        set((draft: any) => {
          draft.isLoadingDatabase = false;
        });

        // Initialize career with loaded data
        get().actions.initializeCareer(squadData.club, managerProfile, {
          players: squadData.players,
          staff: squadData.staff
        });
      } else {
        // Fallback: initialize with empty squad
        set((draft: any) => {
          draft.isLoadingDatabase = false;
        });
        get().actions.initializeCareer(club, managerProfile, { players: [], staff: [] });
      }
    } catch (error) {
      console.error('Failed to start career:', error);
      set((draft: any) => {
        draft.isLoadingDatabase = false;
        draft.databaseLoadError = error instanceof Error ? error.message : 'Failed to start career';
      });
    }
  },

  // New: Generate fixtures for a specific league
  generateFixturesForLeague: (leagueName: string, clubId: string) => {
    const clubs = get().clubs;
    return generateFixturesForLeague(clubId, clubs, leagueName);
  },

  // Save system actions
  initializeSaveSystem: () => {
    const state = get();
    // Initialize save slots from localStorage if not already initialized
    if (state.saveSlots.length === 0) {
      const savedSlots = localStorage.getItem('futbol-save-slots');
      if (savedSlots) {
        try {
          const parsed = JSON.parse(savedSlots);
          set((draft: any) => {
            draft.saveSlots = parsed;
          });
        } catch (e) {
          // Initialize empty slots
          set((draft: any) => {
            draft.saveSlots = Array.from({ length: 5 }, (_, i) => ({
              index: i,
              name: `Slot ${i + 1}`,
              date: '',
              playtime: 0,
              isAutoSave: false,
            }));
          });
        }
      } else {
        // Initialize empty slots
        set((draft: any) => {
          draft.saveSlots = Array.from({ length: 5 }, (_, i) => ({
            index: i,
            name: `Slot ${i + 1}`,
            date: '',
            playtime: 0,
            isAutoSave: false,
          }));
        });
      }
    }

    // Start auto-save if enabled and game is running
    if (state.settings.autoSave && state.gameSpeed > 0 && state.initialized) {
      get().actions.startAutoSave();
    }
  },

  saveToSlot: (slotIndex: number, name?: string, isAutoSave: boolean = false) => {
    const state = get();
    if (!state.initialized || !state.club) return;

    const playtime = isAutoSave
      ? state.saveSlots[slotIndex]?.playtime || 0
      : (state.saveSlots[slotIndex]?.playtime || 0) + 5; // Add 5 min for manual save

    const saveData = {
      club: state.club,
      clubs: state.clubs,
      players: state.players,
      staff: state.staff,
      fixtures: state.fixtures,
      results: state.results,
      notifications: state.notifications,
      currentDate: state.currentDate,
      season: state.season,
      gameSpeed: state.gameSpeed,
      managerProfile: state.managerProfile,
      settings: state.settings,
      initialized: state.initialized,
    };

    const saveSlot: SaveSlot = {
      index: slotIndex,
      name: name || (isAutoSave ? 'Auto Save' : `Slot ${slotIndex + 1}`),
      club: state.club.name,
      season: state.season,
      date: new Date().toISOString(),
      playtime,
      isAutoSave,
      data: saveData,
    };

    set((draft: any) => {
      draft.saveSlots[slotIndex] = saveSlot;
      draft.currentSaveSlot = slotIndex;
    });

    // Persist save slots to localStorage
    localStorage.setItem('futbol-save-slots', JSON.stringify(get().saveSlots));

    if (!isAutoSave) {
      console.log(`Game saved to slot ${slotIndex + 1}`);
    }
  },

  loadFromSlot: (slotIndex: number) => {
    const state = get();
    const slot = state.saveSlots[slotIndex];
    if (!slot || !slot.data) return;

    set((draft: any) => {
      Object.assign(draft, slot.data);
      draft.currentSaveSlot = slotIndex;
      draft.initialized = true;
    });

    console.log(`Game loaded from slot ${slotIndex + 1}`);
  },

  deleteSlot: (slotIndex: number) => {
    set((draft: any) => {
      draft.saveSlots[slotIndex] = {
        index: slotIndex,
        name: `Slot ${slotIndex + 1}`,
        date: '',
        playtime: 0,
        isAutoSave: false,
      };
      if (draft.currentSaveSlot === slotIndex) {
        draft.currentSaveSlot = null;
      }
    });
    localStorage.setItem('futbol-save-slots', JSON.stringify(get().saveSlots));
  },

  resetCareer: () => {
    set((draft: any) => {
      // Reset all game state to initial values
      draft.club = null;
      draft.players = [];
      draft.staff = [];
      draft.fixtures = [];
      draft.results = [];
      draft.notifications = [];
      draft.currentDate = new Date().toISOString();
      draft.season = '2024/25';
      draft.gameSpeed = 1;
      draft.managerProfile = {
        firstName: 'Alex',
        lastName: 'Manager',
        nationality: 'England',
        dateOfBirth: '1985-06-15',
        preferredFormation: '4-3-3',
        coachingBadges: ['UEFA Pro License'],
        reputation: 75,
      };
      draft.initialized = false;
      draft.currentSaveSlot = null;

      // Clear all save slots
      draft.saveSlots = Array.from({ length: 5 }, (_, i) => ({
        index: i,
        name: `Slot ${i + 1}`,
        date: '',
        playtime: 0,
        isAutoSave: false,
      }));
    });

    // Clear localStorage
    localStorage.removeItem('futbol-career');
    localStorage.removeItem('futbol-career-v2');
    localStorage.removeItem('futbol-save-slots');

    // Stop auto-save timer
    const state = get();
    if (state.autoSaveTimer) {
      clearInterval(state.autoSaveTimer);
      set((draft: any) => {
        draft.autoSaveTimer = null;
      });
    }
  },

  exportSave: () => {
    const state = get();
    if (!state.initialized || !state.club) return;

    const data = JSON.stringify({
      club: state.club,
      clubs: state.clubs,
      players: state.players,
      staff: state.staff,
      fixtures: state.fixtures,
      results: state.results,
      notifications: state.notifications,
      currentDate: state.currentDate,
      season: state.season,
      managerProfile: state.managerProfile,
      settings: state.settings,
      initialized: state.initialized,
      saveSlots: state.saveSlots,
      currentSaveSlot: state.currentSaveSlot,
    }, null, 2);

    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `futbol-save-${state.club.name}-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  },

  importSave: async (file: File) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const data = JSON.parse(event.target?.result as string);

          // Validate save data
          if (!data.club || !data.players) {
            throw new Error('Invalid save file format');
          }

          set((draft: any) => {
            Object.assign(draft, data);
            draft.initialized = true;
          });

          // Also restore save slots if present
          if (data.saveSlots) {
            localStorage.setItem('futbol-save-slots', JSON.stringify(data.saveSlots));
            set((draft: any) => {
              draft.saveSlots = data.saveSlots;
              draft.currentSaveSlot = data.currentSaveSlot;
            });
          }

          console.log('Save imported successfully');
          resolve();
        } catch (err) {
          console.error('Failed to import save:', err);
          reject(err);
        }
      };
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsText(file);
    });
  },

  startAutoSave: () => {
    const state = get();
    if (state.autoSaveTimer) {
      clearInterval(state.autoSaveTimer);
    }

    const intervalMs = (state.settings.autoSaveInterval || 5) * 60 * 1000;

    const timer = setInterval(() => {
      const currentState = get();
      if (currentState.settings.autoSave && currentState.gameSpeed > 0 && currentState.initialized) {
        currentState.actions.saveToSlot(0, 'Auto Save', true);
      } else {
        clearInterval(timer);
      }
    }, intervalMs);

    set((draft: any) => {
      draft.autoSaveTimer = timer;
    });
  },

  stopAutoSave: () => {
    const state = get();
    if (state.autoSaveTimer) {
      clearInterval(state.autoSaveTimer);
      set((draft: any) => {
        draft.autoSaveTimer = null;
      });
    }
  },

  getSavePreview: (slotIndex: number) => {
    const state = get();
    return state.saveSlots[slotIndex] || null;
  },

  // Onboarding actions
  setSelectedLeagues: (leagues: string[]) => {
    set((draft: any) => {
      draft.selectedLeagues = leagues;
    });
  },

  selectClub: (club: Club | null) => {
    set((draft: any) => {
      draft.club = club;
    });
  },

  setManagerAttribute: (attribute: string, value: number) => {
    set((draft: any) => {
      draft.managerAttributes[attribute] = value;
    });
  },

  toggleAttributeLock: (attribute: string) => {
    set((draft: any) => {
      const index = draft.lockedAttributes.indexOf(attribute);
      if (index >= 0) {
        draft.lockedAttributes.splice(index, 1);
      } else {
        draft.lockedAttributes.push(attribute);
      }
    });
  },

  setCoachingFocus: (focus: number) => {
    set((draft: any) => {
      draft.coachingFocus = Math.max(0, Math.min(100, focus));
    });
  },

  setManagementStyle: (style: string) => {
    set((draft: any) => {
      draft.managementStyle = style;
    });
  },

  setOnboardingStep: (step: GameState['onboardingStep']) => {
    set((draft: any) => {
      draft.onboardingStep = step;
    });
  },

  setManagerProfileField: <K extends keyof ManagerProfile>(field: K, value: ManagerProfile[K]) => {
    set((draft: any) => {
      draft.managerProfile[field] = value;
    });
  },

  applyManagementStylePreset: (style: string) => {
    // This will be implemented in the AttributeAllocator component
    set((draft: any) => {
      draft.managementStyle = style;
    });
  },

  redistributeAttributes: () => {
    // This will be implemented in the AttributeAllocator component
  },
});

export const useGameStore = create<GameStore>()(
  persist(
    immer((set, get) => {
      const actions = createActions(set, get);
      return {
        careerId: null,
        club: null,
        clubs: [],
        clubsDatasetVersion: 0,
        players: [],
        staff: [],
        fixtures: [],
        results: [],
        notifications: [],
        currentDate: '2024-07-01T09:00:00.000Z',
        season: '2024/25',
        gameSpeed: 1,
        managerProfile: {
          firstName: 'Alex',
          lastName: 'Manager',
          nationality: 'England',
          dateOfBirth: '1985-06-15',
          preferredFormation: '4-3-3',
          coachingBadges: ['UEFA Pro License'],
          reputation: 75,
        },
        settings: {
          theme: 'dark',
          gameSpeed: 1,
          soundEnabled: true,
          notificationsEnabled: true,
          autoSave: true,
          autoSaveInterval: 5,
        },
        initialized: false,
        _hasHydrated: false,
        isLoadingDatabase: false,
        databaseLoadError: null,
        // Save system
        saveSlots: Array.from({ length: 5 }, (_, i) => ({
          index: i,
          name: `Slot ${i + 1}`,
          date: '',
          playtime: 0,
          isAutoSave: false,
        })),
        currentSaveSlot: null,
        autoSaveTimer: null,
        // Onboarding state
        selectedLeagues: [],
        managerAttributes: {},
        lockedAttributes: [],
        coachingFocus: 50,
        managementStyle: 'balanced',
        onboardingStep: 'landing',
        actions,
      };
    }),
    {
      name: 'futbol-career-v3',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        club: state.club,
        clubs: state.clubs,
        clubsDatasetVersion: state.clubsDatasetVersion,
        players: state.players,
        staff: state.staff,
        fixtures: state.fixtures,
        results: state.results,
        notifications: state.notifications,
        currentDate: state.currentDate,
        season: state.season,
        gameSpeed: state.gameSpeed,
        managerProfile: state.managerProfile,
        selectedLeagues: state.selectedLeagues,
        settings: state.settings,
        initialized: state.initialized,
        // Save system
        saveSlots: state.saveSlots,
        currentSaveSlot: state.currentSaveSlot,
      }),
      onRehydrateStorage: () => (state, error) => {
        if (state) {
          state.actions.setHasHydrated(true);
          // Initialize save system
          state.actions.initializeSaveSystem();
          // Load full database on startup
          if (!error) {
            state.actions.loadFullDatabase();
          }
        }
      },
    }
  )
);
