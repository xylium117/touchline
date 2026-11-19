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
    // Live game data: never let the browser serve a stale clubs/leagues payload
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

  // Clubs & Players
  getClubs: () => request<any[]>('/clubs'),
  getSquad: (clubName: string) => request<any>(`/clubs/${encodeURIComponent(clubName)}/squad`),
  getPlayer: (playerQuery: string) => request<any>(`/players/${encodeURIComponent(playerQuery)}`),

  // Leagues
  getLeagues: () => request<string[]>('/leagues'),
  getLeagueTable: (leagueName: string) => request<any>(`/leagues/${encodeURIComponent(leagueName)}/table`),

  // Competitions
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
  }) => request<any>('/match/simulate', {
    method: 'POST',
    body: JSON.stringify(data),
  }),

  simulateMatchFast: (data: {
    homeClub: string;
    awayClub: string;
    homeFormation?: string;
    awayFormation?: string;
  }) => request<any>('/match/simulate-fast', {
    method: 'POST',
    body: JSON.stringify(data),
  }),

  // Season
  simulateSeason: (league: string, teams?: string[]) => request<any>('/season/simulate', {
    method: 'POST',
    body: JSON.stringify({ league, teams }),
  }),
};