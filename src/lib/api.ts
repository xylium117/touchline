const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api/match-engine';

interface RequestOptions extends RequestInit {
  params?: Record<string, string>;
}

async function request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const { params, ...fetchOptions } = options;

  let url = `${API_BASE}${endpoint}`;
  if (params) {
    const searchParams = new URLSearchParams(params);
    url += `?${searchParams.toString()}`;
  }

  const response = await fetch(url, {
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      ...fetchOptions.headers,
    },
    ...fetchOptions,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'Unknown error' }));
    throw new Error(error.detail || `HTTP error ${response.status}`);
  }

  return response.json();
}

export const api = {
  // Health
  health: () => request<{ status: string; service: string }>('/health'),

  // Legacy Clubs, Players & Leagues
  getClubs: () => request<any[]>('/clubs'),
  getSquad: (clubName: string) => request<any>(`/clubs/${encodeURIComponent(clubName)}/squad`),
  getPlayer: (playerQuery: string) => request<any>(`/players/${encodeURIComponent(playerQuery)}`),
  getLeagues: () => request<string[]>('/leagues'),
  getLeagueTable: (leagueName: string) => request<any>(`/leagues/${encodeURIComponent(leagueName)}/table`),
  getCompetitions: () => request<any[]>('/competitions'),

  // Match Simulation
  simulateMatch: (data: {
    homeClub: string;
    awayClub: string;
    homeFormation?: string;
    awayFormation?: string;
    homeTactics?: Record<string, any>;
    awayTactics?: Record<string, any>;
    venue?: string;
    competition?: string;
    savecard?: boolean;
  }) => request<any>('/match/simulate', { method: 'POST', body: JSON.stringify(data) }),

  simulateMatchFast: (data: {
    homeClub: string;
    awayClub: string;
    homeFormation?: string;
    awayFormation?: string;
  }) => request<any>('/match/simulate-fast', { method: 'POST', body: JSON.stringify(data) }),

  simulateSeason: (league: string, teams?: string[]) =>
    request<any>('/season/simulate', { method: 'POST', body: JSON.stringify({ league, teams }) }),

  // Persistent Careers
  listCareers: () => request<{ careers: any[] }>('/careers'),
  createCareer: (data: {
    name?: string;
    clubName: string;
    managerFirstName: string;
    managerLastName: string;
    managerNationality?: string;
    preferredFormation?: string;
    tacticalStyle?: string;
    coachingLicense?: string;
    managerAttributes?: Record<string, number>;
    seed?: number;
  }) => request<any>('/careers', { method: 'POST', body: JSON.stringify(data) }),
  getCareerOverview: (careerId: string) => request<any>(`/careers/${careerId}`),
  deleteCareer: (careerId: string) => request<any>(`/careers/${careerId}`, { method: 'DELETE' }),

  // Simulation Orchestrator
  advanceCareer: (careerId: string, days = 1) =>
    request<any>(`/sim/${careerId}/advance`, { method: 'POST', body: JSON.stringify({ days }) }),
  getComputeCapabilities: () => request<any>('/sim/compute'),

  // Transfers & Market
  getTransfersOverview: (careerId: string) => request<any>(`/careers/${careerId}/transfers`),
  makeTransferOffer: (careerId: string, data: {
    playerId: string;
    fee: number;
    wageOffer: number;
    transferType?: string;
    contractYears?: number;
    sellOnPct?: number;
  }) => request<any>(`/careers/${careerId}/transfers/offer`, { method: 'POST', body: JSON.stringify(data) }),
  searchMarketPlayers: (careerId: string, params: Record<string, string>) =>
    request<{ items: any[]; total: number; page: number; pageSize: number }>(`/careers/${careerId}/market/players`, { params }),
  addToShortlist: (careerId: string, playerId: string, priority = 'medium') =>
    request<any>(`/careers/${careerId}/shortlist`, { method: 'POST', body: JSON.stringify({ playerId, priority }) }),
  removeFromShortlist: (careerId: string, playerId: string) =>
    request<any>(`/careers/${careerId}/shortlist/${encodeURIComponent(playerId)}`, { method: 'DELETE' }),
  getPlayerProfile: (careerId: string, playerId: string) =>
    request<any>(`/careers/${careerId}/players/${encodeURIComponent(playerId)}/profile`),

  // Staff
  getStaffOverview: (careerId: string, role = 'all') =>
    request<{ currentStaff: any[]; availableStaff: any[] }>(`/careers/${careerId}/staff`, { params: { role } }),
  hireStaff: (careerId: string, staffId: string, weeklyWage: number, years = 3, offeredRole?: string) =>
    request<any>(`/careers/${careerId}/staff/hire`, { method: 'POST', body: JSON.stringify({ staffId, weeklyWage, years, offeredRole }) }),
  releaseStaff: (careerId: string, staffId: string) =>
    request<any>(`/careers/${careerId}/staff/${encodeURIComponent(staffId)}`, { method: 'DELETE' }),
  assignStaff: (careerId: string, staffId: string, assignment: string) =>
    request<any>(`/careers/${careerId}/staff/${encodeURIComponent(staffId)}/assign`, { method: 'POST', body: JSON.stringify({ assignment }) }),

  // Facilities & Finances & Contracts
  getFacilities: (careerId: string) => request<{ facilities: any[] }>(`/careers/${careerId}/facilities`),
  upgradeFacility: (careerId: string, facilityType: string) =>
    request<any>(`/careers/${careerId}/facilities/${encodeURIComponent(facilityType)}/upgrade`, { method: 'POST' }),
  getFinances: (careerId: string) => request<any>(`/careers/${careerId}/finances`),
  getContracts: (careerId: string) => request<any>(`/careers/${careerId}/contracts`),
  renewContract: (careerId: string, data: { entityType?: string; entityId: string; weeklyWage: number; years?: number }) =>
    request<any>(`/careers/${careerId}/contracts/renew`, { method: 'POST', body: JSON.stringify(data) }),

  // Training, Scouting, Youth
  getTraining: (careerId: string) => request<any>(`/careers/${careerId}/training`),
  updateTraining: (careerId: string, data: { focus: string; intensity: string; playerId?: string }) =>
    request<any>(`/careers/${careerId}/training`, { method: 'POST', body: JSON.stringify(data) }),
  getScouting: (careerId: string) => request<any>(`/careers/${careerId}/scouting`),
  createScouting: (careerId: string, data: { scoutId: string; scope: string; target: string }) =>
    request<any>(`/careers/${careerId}/scouting`, { method: 'POST', body: JSON.stringify(data) }),
  getYouth: (careerId: string) => request<{ youthPlayers: any[] }>(`/careers/${careerId}/youth`),
  promoteYouth: (careerId: string, playerId: string) =>
    request<any>(`/careers/${careerId}/youth/${encodeURIComponent(playerId)}/promote`, { method: 'POST' }),

  // Career & World
  getCareerProfile: (careerId: string) => request<any>(`/careers/${careerId}/career/profile`),
  getCareerHistory: (careerId: string) => request<any>(`/careers/${careerId}/career/history`),
  getAchievements: (careerId: string) => request<{ achievements: any[] }>(`/careers/${careerId}/career/achievements`),
  getJobOffers: (careerId: string) => request<{ vacancies: any[]; managerReputation: number }>(`/careers/${careerId}/career/offers`),
  applyForJob: (careerId: string, vacancyId: string) =>
    request<any>(`/careers/${careerId}/career/offers/${encodeURIComponent(vacancyId)}/apply`, { method: 'POST' }),
  getWorldLeagues: (careerId: string) => request<{ leagues: any[] }>(`/careers/${careerId}/world/leagues`),
  getWorldLeagueStandings: (careerId: string, leagueId: string) =>
    request<any>(`/careers/${careerId}/world/leagues/${encodeURIComponent(leagueId)}/standings`),
  getWorldCompetitions: (careerId: string) => request<any>(`/careers/${careerId}/world/competitions`),
  getWorldClubs: (careerId: string, params: Record<string, string>) =>
    request<{ items: any[]; total: number; page: number; pageSize: number }>(`/careers/${careerId}/world/clubs`, { params }),
  getWorldClubDetail: (careerId: string, clubId: string) =>
    request<any>(`/careers/${careerId}/world/clubs/${encodeURIComponent(clubId)}`),
  getWorldNations: (careerId: string) => request<{ nations: any[] }>(`/careers/${careerId}/world/nations`),
  getHallOfFame: (careerId: string) => request<any>(`/careers/${careerId}/world/hall-of-fame`),
  predictMatch: (careerId: string, homeClubId: string, awayClubId: string) =>
    request<any>(`/careers/${careerId}/analytics/predict`, { params: { homeClubId, awayClubId } }),

  // Gameplay Depth Systems
  getSquadOperations: (careerId: string) => request<any>(`/careers/${careerId}/squad/operations`),
  setSquadCaptain: (careerId: string, playerId: string, isVice = false) =>
    request<any>(`/careers/${careerId}/squad/captain`, { method: 'POST', body: JSON.stringify({ playerId, isVice }) }),
  setSquadNumber: (careerId: string, playerId: string, number: number) =>
    request<any>(`/careers/${careerId}/squad/number`, { method: 'POST', body: JSON.stringify({ playerId, number }) }),
  setSquadRole: (careerId: string, playerId: string, role: string) =>
    request<any>(`/careers/${careerId}/squad/role`, { method: 'POST', body: JSON.stringify({ playerId, role }) }),

  getTrainingSchedule: (careerId: string) => request<any>(`/careers/${careerId}/training/schedule`),
  updateTrainingSlot: (careerId: string, data: { dayOfWeek: string; sessionSlot?: string; category: string; intensity: string }) =>
    request<any>(`/careers/${careerId}/training/schedule`, { method: 'POST', body: JSON.stringify(data) }),
  getDevelopmentReports: (careerId: string) => request<{ reports: any[] }>(`/careers/${careerId}/training/reports`),

  enquirePlayer: (careerId: string, playerId: string) =>
    request<any>(`/careers/${careerId}/transfers/enquire`, { method: 'POST', body: JSON.stringify({ playerId }) }),
  counterTransferOffer: (careerId: string, transferId: string, fee: number) =>
    request<any>(`/careers/${careerId}/transfers/${encodeURIComponent(transferId)}/counter`, { method: 'POST', body: JSON.stringify({ fee }) }),
  submitPersonalTerms: (careerId: string, transferId: string, data: { weeklyWage: number; contractYears?: number; squadRole?: string; signingBonus?: number; agentFee?: number; releaseClause?: number }) =>
    request<any>(`/careers/${careerId}/transfers/${encodeURIComponent(transferId)}/personal-terms`, { method: 'POST', body: JSON.stringify(data) }),
  getScoutingAssignments: (careerId: string) =>
    request<any>(`/careers/${careerId}/scouting/assignments`),
  createScoutingAssignment: (careerId: string, data: { scoutId: string; position?: string; maxAge?: number; minOvr?: number; maxValue?: number; nationality?: string }) =>
    request<any>(`/careers/${careerId}/scouting/assignments`, { method: 'POST', body: JSON.stringify(data) }),

  getBoard: (careerId: string) => request<any>(`/careers/${careerId}/board`),
  requestBoardAction: (careerId: string, requestType: string) =>
    request<any>(`/careers/${careerId}/board/request`, { method: 'POST', body: JSON.stringify({ requestType }) }),
  adjustBudgetSplit: (careerId: string, transferToWageDelta: number) =>
    request<any>(`/careers/${careerId}/finances/budget-split`, { method: 'POST', body: JSON.stringify({ transferToWageDelta }) }),

  getNewsFeed: (careerId: string) => request<{ articles: any[]; interviews: any[] }>(`/careers/${careerId}/news`),
  markNewsRead: (careerId: string, newsId: string) =>
    request<any>(`/careers/${careerId}/news/${encodeURIComponent(newsId)}/read`, { method: 'POST' }),
  answerInterview: (careerId: string, interviewId: string, optionId: string) =>
    request<any>(`/careers/${careerId}/media/interviews/${encodeURIComponent(interviewId)}/answer`, { method: 'POST', body: JSON.stringify({ optionId }) }),

  // Tactics Persistence, Validation & Analytics
  listTactics: (careerId: string) => request<{ tactics: any[] }>(`/careers/${careerId}/tactics`),
  saveTactics: (careerId: string, payload: Record<string, any>) =>
    request<any>(`/careers/${careerId}/tactics`, { method: 'POST', body: JSON.stringify(payload) }),
  validateTactics: (careerId: string, payload: Record<string, any>) =>
    request<{ valid: boolean; errors: string[]; warnings: string[] }>(`/careers/${careerId}/tactics/validate`, { method: 'POST', body: JSON.stringify(payload) }),
  getTacticalFeedback: (careerId: string, matchId: string) =>
    request<any>(`/careers/${careerId}/tactics/feedback/${encodeURIComponent(matchId)}`),

  getTeamAnalytics: (careerId: string, clubId = 'user', venue = 'all') =>
    request<any>(`/careers/${careerId}/analytics/team/${encodeURIComponent(clubId)}`, { params: { venue } }),
  getTeamAdvancedAnalytics: (careerId: string, clubId = 'user', venue = 'all') =>
    request<any>(`/careers/${careerId}/analytics/team/${encodeURIComponent(clubId)}/advanced`, { params: { venue } }),
  getAnalyticsMetrics: (careerId: string, category = 'all') =>
    request<{ metrics: any[]; categories: string[] }>(`/careers/${careerId}/analytics/metrics`, { params: { category } }),
  validateAnalyticsIntegrity: (careerId: string) =>
    request<{ valid: boolean; checksRun: number; errors: string[] }>(`/careers/${careerId}/analytics/validate`),

  // Complete 16-Domain Statistics
  getFullTeamStats: (careerId: string, clubId = 'user', venue = 'all') =>
    request<any>(`/careers/${careerId}/stats/team/${encodeURIComponent(clubId)}`, { params: { venue } }),
  getFullPlayerStats: (careerId: string, playerId: string) =>
    request<any>(`/careers/${careerId}/stats/player/${encodeURIComponent(playerId)}`),
  getFullMatchStats: (careerId: string, matchId: string) =>
    request<any>(`/careers/${careerId}/stats/match/${encodeURIComponent(matchId)}`),
  getFullCompetitionLeaderboards: (careerId: string, compId: string) =>
    request<any>(`/careers/${careerId}/stats/competition/${encodeURIComponent(compId)}/leaderboards`),
  getFullClubOperationsStats: (careerId: string, clubId = 'user') =>
    request<any>(`/careers/${careerId}/stats/club/${encodeURIComponent(clubId)}/operations`),
  getFullAllTimeRecords: (careerId: string) =>
    request<any>(`/careers/${careerId}/stats/records`),

  // World Simulation, AI Club Strategy, Inbox & Checkpoints
  getWorldHealth: (careerId: string) => request<any>(`/careers/${careerId}/world/health`),
  getClubStrategy: (careerId: string, clubId = 'user') =>
    request<any>(`/careers/${careerId}/world/club-strategy/${encodeURIComponent(clubId)}`),
  getInbox: (careerId: string) => request<{ messages: any[]; unreadCount: number }>(`/careers/${careerId}/inbox`),
  markInboxRead: (careerId: string, msgId: string) =>
    request<any>(`/careers/${careerId}/inbox/${encodeURIComponent(msgId)}/read`, { method: 'POST' }),
  createCheckpoint: (careerId: string) =>
    request<any>(`/careers/${careerId}/simulation/checkpoint`, { method: 'POST' }),
  listCheckpoints: (careerId: string) =>
    request<{ checkpoints: any[] }>(`/careers/${careerId}/simulation/checkpoints`),
  restoreCheckpoint: (careerId: string, checkpointId: string) =>
    request<any>(`/careers/${careerId}/simulation/checkpoints/${encodeURIComponent(checkpointId)}/restore`, { method: 'POST' }),
  getCompetitionBracket: (careerId: string, compId: string) =>
    request<any>(`/careers/${careerId}/competitions/${encodeURIComponent(compId)}/bracket`),
  getCompetitionGroups: (careerId: string, compId: string) =>
    request<any>(`/careers/${careerId}/competitions/${encodeURIComponent(compId)}/groups`),
  getNationalTeams: (careerId: string) =>
    request<{ nationalTeams: any[] }>(`/careers/${careerId}/world/national-teams`),
  startLiveMatch: (careerId: string, fixtureId?: string) =>
    request<any>(`/sim/${careerId}/matches/live/start`, { method: 'POST', body: JSON.stringify({ fixtureId }) }),
  simulateNextMatch: (careerId: string, fixtureId?: string) =>
    request<any>(`/sim/${careerId}/matches/sim-next`, { method: 'POST', body: JSON.stringify({ fixtureId }) }),
  arrangeFriendly: (careerId: string, opponentClubId: string, matchDate?: string) => {
    const qs = new URLSearchParams({ opponentClubId });
    if (matchDate) qs.set('matchDate', matchDate);
    return request<any>(`/careers/${careerId}/friendlies/arrange?${qs.toString()}`, { method: 'POST' });
  },
  stepLiveMatch: (careerId: string, sessionId: string, minutes = 5, until?: 'ht' | 'ft') =>
    request<any>(`/sim/${careerId}/matches/live/${encodeURIComponent(sessionId)}/step`, { method: 'POST', body: JSON.stringify({ minutes, until }) }),
  changeLiveTactics: (careerId: string, sessionId: string, patch: { side?: string; formation?: string; mentality?: string; pressingTrigger?: string; passingDirectness?: string }) =>
    request<any>(`/sim/${careerId}/matches/live/${encodeURIComponent(sessionId)}/tactics`, { method: 'POST', body: JSON.stringify(patch) }),
  makeLiveSubstitution: (careerId: string, sessionId: string, data: { side?: string; playerOut: string; playerIn: string }) =>
    request<any>(`/sim/${careerId}/matches/live/${encodeURIComponent(sessionId)}/substitute`, { method: 'POST', body: JSON.stringify(data) }),
  getPlayerAnalytics: (careerId: string, playerId: string) =>
    request<any>(`/careers/${careerId}/analytics/player/${encodeURIComponent(playerId)}`),
  getMatchAnalytics: (careerId: string, matchId: string) =>
    request<any>(`/careers/${careerId}/analytics/match/${encodeURIComponent(matchId)}`),
  comparePlayersAnalytics: (careerId: string, playerIds: string[]) =>
    request<{ players: any[] }>(`/careers/${careerId}/analytics/compare/players`, { params: { playerIds: playerIds.join(',') } }),
  getCompetitionAnalytics: (careerId: string, competitionId: string) =>
    request<any>(`/careers/${careerId}/analytics/competition/${encodeURIComponent(competitionId)}`),

  // Advanced AI Intelligence Engine (/api/intelligence/*)
  getIntelligenceStatus: (careerId: string) =>
    request<any>('/api/intelligence/status', { params: { careerId } }),
  triggerIntelligenceTraining: (careerId: string) =>
    request<any>('/api/intelligence/training/runs', { method: 'POST', params: { careerId } }),
  getIntelligenceAgents: (careerId: string, runCouncil = false) =>
    request<any>('/api/intelligence/agents', { params: { careerId, runCouncil: String(runCouncil) } }),
  getIntelligenceAgentDecisions: (careerId: string, agentId = 'all') =>
    request<{ decisions: any[] }>(`/api/intelligence/agents/${encodeURIComponent(agentId)}/decisions`, { params: { careerId } }),
  getIntelligenceRecruitment: (careerId: string, position = 'all') =>
    request<any>('/api/intelligence/clubs/user/recruitment', { params: { careerId, position } }),
  getIntelligenceClubEval: (careerId: string) =>
    request<any>('/api/intelligence/clubs/user/evaluation', { params: { careerId } }),
  getIntelligenceCompetitionForecast: (careerId: string, competitionId = 'eng_1') =>
    request<any>('/api/intelligence/competitions/forecast', { params: { careerId, competitionId } }),
  getIntelligenceEvaluationReports: (careerId: string) =>
    request<any>('/api/intelligence/evaluation/reports', { params: { careerId } }),
  recommendIntelligenceTactics: (careerId: string, opponentClubId?: string) =>
    request<any>('/api/intelligence/tactics/recommend', {
      method: 'POST',
      body: JSON.stringify({ careerId, opponentClubId }),
    }),
  evaluateIntelligenceTactics: (careerId: string, tactics?: Record<string, any>) =>
    request<any>('/api/intelligence/tactics/evaluate', {
      method: 'POST',
      body: JSON.stringify({ careerId, tactics }),
    }),
};
