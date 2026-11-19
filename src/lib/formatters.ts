import playerShortNamesMap from '@/data/player_short_names.json';

const shortNamesMap: Record<string, string> = playerShortNamesMap;

export function getPlayerDisplayName(player?: {
  shortName?: string | null;
  fullName?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  name?: string | null;
} | null): string {
  if (!player) return 'Player';

  const full = (player.fullName || `${player.firstName || ''} ${player.lastName || ''}`.trim() || player.name || '').trim();
  const rawShort = player.shortName?.trim();

  // 1. If we have a mapped canonical football name for full or short name
  // e.g. 'Marc Cucurella Saseta' -> 'Marc Cucurella', or 'cucurella' -> 'Marc Cucurella'
  if (full && shortNamesMap[full.toLowerCase()]) {
    return shortNamesMap[full.toLowerCase()];
  }
  if (rawShort && shortNamesMap[rawShort.toLowerCase()]) {
    return shortNamesMap[rawShort.toLowerCase()];
  }

  const combined = `${player.firstName || ''} ${player.lastName || ''}`.trim().toLowerCase();
  if (combined && shortNamesMap[combined]) {
    return shortNamesMap[combined];
  }

  // 2. If shortName exists:
  // If shortName is a single word (like 'Cucurella' or 'Asencio'), and full contains a first name before it:
  if (rawShort) {
    const sWords = rawShort.split(' ').filter(Boolean);
    const fWords = full.split(' ').filter(Boolean);
    if (sWords.length === 1 && fWords.length >= 2) {
      const single = sWords[0].toLowerCase();
      const firstWord = fWords[0].toLowerCase();
      // If it's not a first-name mononym (e.g. Endrick, Rodrygo) and matches a later surname in full, prepend first name
      if (single !== firstWord && fWords.map(w => w.toLowerCase()).includes(single)) {
        return `${fWords[0]} ${rawShort}`;
      }
    }
    return rawShort;
  }

  // 3. Fallback for Spanish/Portuguese 3+ word legal names:
  // e.g. Thiago Pitarch Pinar -> Thiago Pitarch
  const parts = full.split(' ').filter(Boolean);
  if (parts.length >= 3) {
    const twoWord = `${parts[0]} ${parts[1]}`;
    if (shortNamesMap[twoWord.toLowerCase()]) {
      return shortNamesMap[twoWord.toLowerCase()];
    }
    return twoWord;
  }

  return full || 'Player';
}

export function formatCurrency(value: number): string {
  if (value >= 1e9) {
    const billions = value / 1e9;
    return '€' + billions.toFixed(1).replace(/\.0$/, '') + 'B';
  }
  if (value >= 1e6) {
    const millions = value / 1e6;
    return '€' + millions.toFixed(1).replace(/\.0$/, '') + 'M';
  }
  if (value >= 1e3) {
    const thousands = value / 1e3;
    return '€' + thousands.toFixed(1).replace(/\.0$/, '') + 'K';
  }
  return '€' + value;
}

export function formatDate(date: Date | string): string {
  const d = new Date(date);
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTime(date: Date | string): string {
  const d = new Date(date);
  return d.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateTime(date: Date | string): string {
  return `${formatDate(date)} ${formatTime(date)}`;
}

export function getAge(birthDate: Date | string): number {
  const today = new Date();
  const birth = new Date(birthDate);
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age;
}

export function getContractStatus(endDate: Date | string): 'expiring' | 'active' | 'expired' {
  const today = new Date();
  const end = new Date(endDate);
  const diffMonths = (end.getFullYear() - today.getFullYear()) * 12 + (end.getMonth() - today.getMonth());

  if (diffMonths < 0) return 'expired';
  if (diffMonths <= 6) return 'expiring';
  return 'active';
}

export function getRelativeTime(date: Date | string): string {
  const now = new Date();
  const then = new Date(date);
  const diffMs = now.getTime() - then.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatDate(date);
}

export function formatPlayerValue(value: number): string {
  if (value >= 1e6) return `€${(value / 1e6).toFixed(1)}M`;
  if (value >= 1e3) return `€${(value / 1e3).toFixed(0)}K`;
  return `€${value}`;
}

export function formatWage(wage: number): string {
  if (wage >= 1e3) return `€${(wage / 1e3).toFixed(1)}K/wk`;
  return `€${wage}/wk`;
}

export function getPositionColor(position: string): string {
  const pos = (position || '').toUpperCase().trim();
  if (pos === 'GK') return 'text-amber-400';
  if (['CB', 'DC', 'SW', 'LB', 'RB', 'LWB', 'RWB', 'DL', 'DR'].includes(pos)) return 'text-blue-400';
  if (['CDM', 'DM', 'CM', 'MC'].includes(pos)) return 'text-emerald-400';
  if (['LM', 'RM', 'ML', 'MR', 'CAM', 'AM'].includes(pos)) return 'text-purple-400';
  if (['LW', 'RW', 'ST', 'CF'].includes(pos)) return 'text-rose-400';
  return 'text-muted-foreground';
}

export function getPositionBadgeClass(position: string): string {
  const pos = (position || '').toUpperCase().trim();
  if (pos === 'GK') {
    return 'bg-amber-500/15 text-amber-300 border-amber-500/30 font-semibold';
  }
  if (['CB', 'DC', 'SW'].includes(pos)) {
    return 'bg-blue-500/15 text-blue-300 border-blue-500/30 font-semibold';
  }
  if (['LB', 'RB', 'LWB', 'RWB', 'DL', 'DR'].includes(pos)) {
    return 'bg-sky-500/15 text-sky-300 border-sky-500/30 font-semibold';
  }
  if (['CDM', 'DM'].includes(pos)) {
    return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30 font-semibold';
  }
  if (['CM', 'MC'].includes(pos)) {
    return 'bg-green-500/15 text-green-300 border-green-500/30 font-semibold';
  }
  if (['LM', 'RM', 'ML', 'MR'].includes(pos)) {
    return 'bg-teal-500/15 text-teal-300 border-teal-500/30 font-semibold';
  }
  if (['CAM', 'AM'].includes(pos)) {
    return 'bg-violet-500/15 text-violet-300 border-violet-500/30 font-semibold';
  }
  if (['LW', 'RW'].includes(pos)) {
    return 'bg-orange-500/15 text-orange-300 border-orange-500/30 font-semibold';
  }
  if (['ST', 'CF'].includes(pos)) {
    return 'bg-rose-500/15 text-rose-300 border-rose-500/30 font-semibold';
  }
  return 'bg-muted text-muted-foreground border-border';
}

export function getAttributeColor(value: number): string {
  if (value > 20) {
    if (value >= 85) return 'text-emerald-400';
    if (value >= 78) return 'text-green-400';
    if (value >= 70) return 'text-yellow-400';
    if (value >= 60) return 'text-orange-400';
    return 'text-rose-400';
  }
  if (value >= 17) return 'text-emerald-400';
  if (value >= 14) return 'text-green-400';
  if (value >= 11) return 'text-yellow-400';
  if (value >= 8) return 'text-orange-400';
  return 'text-rose-400';
}

export function getAttributeHex(value: number): string {
  if (value > 20) {
    if (value >= 85) return '#34d399';
    if (value >= 78) return '#4ade80';
    if (value >= 70) return '#facc15';
    if (value >= 60) return '#fb923c';
    return '#f87171';
  }
  if (value >= 17) return '#34d399';
  if (value >= 14) return '#4ade80';
  if (value >= 11) return '#facc15';
  if (value >= 8) return '#fb923c';
  return '#f87171';
}

export function getAttributeBgClass(value: number): string {
  if (value > 20) {
    if (value >= 85) return 'bg-emerald-500/10 border-emerald-500/30';
    if (value >= 78) return 'bg-green-500/10 border-green-500/30';
    if (value >= 70) return 'bg-yellow-500/10 border-yellow-500/30';
    if (value >= 60) return 'bg-orange-500/10 border-orange-500/30';
    return 'bg-rose-500/10 border-rose-500/30';
  }
  if (value >= 17) return 'bg-emerald-500/10 border-emerald-500/30';
  if (value >= 14) return 'bg-green-500/10 border-green-500/30';
  if (value >= 11) return 'bg-yellow-500/10 border-yellow-500/30';
  if (value >= 8) return 'bg-orange-500/10 border-orange-500/30';
  return 'bg-rose-500/10 border-rose-500/30';
}

const COUNTRY_CODE_MAP: Record<string, string> = {
  'afghanistan': 'af',
  'albania': 'al',
  'algeria': 'dz',
  'andorra': 'ad',
  'angola': 'ao',
  'antigua & barbuda': 'ag',
  'argentina': 'ar',
  'armenia': 'am',
  'australia': 'au',
  'austria': 'at',
  'azerbaijan': 'az',
  'barbados': 'bb',
  'belarus': 'by',
  'belgium': 'be',
  'benin': 'bj',
  'bolivia': 'bo',
  'bosnia herzegovina': 'ba',
  'bosnia and herzegovina': 'ba',
  'brazil': 'br',
  'bulgaria': 'bg',
  'burkina faso': 'bf',
  'burundi': 'bi',
  'cameroon': 'cm',
  'canada': 'ca',
  'cape verde islands': 'cv',
  'cape verde': 'cv',
  'car': 'cf',
  'central african republic': 'cf',
  'chad': 'td',
  'chile': 'cl',
  'china pr': 'cn',
  'china': 'cn',
  'chinese taipei': 'tw',
  'colombia': 'co',
  'comoros': 'km',
  'congo': 'cg',
  'costa rica': 'cr',
  'croatia': 'hr',
  'cuba': 'cu',
  'cyprus': 'cy',
  'czech republic': 'cz',
  'czechia': 'cz',
  'denmark': 'dk',
  'dr congo': 'cd',
  'dominican republic': 'do',
  'ecuador': 'ec',
  'egypt': 'eg',
  'el salvador': 'sv',
  'england': 'gb-eng',
  'equatorial guinea': 'gq',
  'eritrea': 'er',
  'estonia': 'ee',
  'faroe islands': 'fo',
  'finland': 'fi',
  'france': 'fr',
  'fyr macedonia': 'mk',
  'north macedonia': 'mk',
  'gabon': 'ga',
  'gambia': 'gm',
  'georgia': 'ge',
  'germany': 'de',
  'ghana': 'gh',
  'greece': 'gr',
  'grenada': 'gd',
  'guatemala': 'gt',
  'guinea': 'gn',
  'guinea bissau': 'gw',
  'guyana': 'gy',
  'haiti': 'ht',
  'honduras': 'hn',
  'hong kong': 'hk',
  'hungary': 'hu',
  'iceland': 'is',
  'india': 'in',
  'indonesia': 'id',
  'iran': 'ir',
  'iraq': 'iq',
  'israel': 'il',
  'italy': 'it',
  'ivory coast': 'ci',
  "côte d'ivoire": 'ci',
  'jamaica': 'jm',
  'japan': 'jp',
  'jordan': 'jo',
  'kazakhstan': 'kz',
  'kenya': 'ke',
  'korea republic': 'kr',
  'south korea': 'kr',
  'kosovo': 'xk',
  'latvia': 'lv',
  'lebanon': 'lb',
  'liberia': 'lr',
  'libya': 'ly',
  'lithuania': 'lt',
  'luxemburg': 'lu',
  'luxembourg': 'lu',
  'madagascar': 'mg',
  'malawi': 'mw',
  'mali': 'ml',
  'malta': 'mt',
  'mauritania': 'mr',
  'mexico': 'mx',
  'moldova': 'md',
  'montenegro': 'me',
  'morocco': 'ma',
  'mozambique': 'mz',
  'namibia': 'na',
  'netherlands': 'nl',
  'netherlands antilles': 'cw',
  'new caledonia': 'nc',
  'new zealand': 'nz',
  'niger': 'ne',
  'nigeria': 'ng',
  'northern ireland': 'gb-nir',
  'norway': 'no',
  'pakistan': 'pk',
  'palestinian authority': 'ps',
  'palestine': 'ps',
  'panama': 'pa',
  'paraguay': 'py',
  'peru': 'pe',
  'philippines': 'ph',
  'poland': 'pl',
  'portugal': 'pt',
  'republic of ireland': 'ie',
  'ireland': 'ie',
  'romania': 'ro',
  'russia': 'ru',
  'saudi arabia': 'sa',
  'scotland': 'gb-sct',
  'senegal': 'sn',
  'serbia': 'rs',
  'sierra leone': 'sl',
  'slovakia': 'sk',
  'slovenia': 'si',
  'somalia': 'so',
  'south africa': 'za',
  'spain': 'es',
  'st kitts nevis': 'kn',
  'st lucia': 'lc',
  'suriname': 'sr',
  'sweden': 'se',
  'switzerland': 'ch',
  'syria': 'sy',
  'tanzania': 'tz',
  'thailand': 'th',
  'togo': 'tg',
  'trinidad & tobago': 'tt',
  'tunisia': 'tn',
  'türkiye': 'tr',
  'turkey': 'tr',
  'uganda': 'ug',
  'ukraine': 'ua',
  'united arab emirates': 'ae',
  'united states': 'us',
  'usa': 'us',
  'uruguay': 'uy',
  'uzbekistan': 'uz',
  'vanuatu': 'vu',
  'venezuela': 've',
  'wales': 'gb-wls',
  'zambia': 'zm',
  'zimbabwe': 'zw',
};

export function getCountryFlagUrl(nationality?: string): string | null {
  if (!nationality) return null;
  const clean = nationality.trim().toLowerCase();
  const code = COUNTRY_CODE_MAP[clean];
  if (!code) return null;
  return `https://flagcdn.com/w40/${code}.png`;
}

