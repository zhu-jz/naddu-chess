import type { StoredPreferences, TimeCategory } from './types';

const STORAGE_KEY = 'naddu_timed_chess_v1';

const EMPTY_RECORDS: Record<TimeCategory, { wins: number; draws: number; losses: number }> = {
  Bullet: { wins: 0, draws: 0, losses: 0 },
  Blitz: { wins: 0, draws: 0, losses: 0 },
  Rapid: { wins: 0, draws: 0, losses: 0 },
  Classical: { wins: 0, draws: 0, losses: 0 },
  Custom: { wins: 0, draws: 0, losses: 0 },
};

export const DEFAULT_PREFERENCES: StoredPreferences = {
  timeControlId: '5+3',
  customMinutes: 5,
  customIncrementSec: 2,
  customMode: 'fischer',
  customMovetimeSec: 10,
  sideChoice: 'w',
  strengthId: 'full',
  soundEnabled: true,
  showEvalBar: true,
  records: EMPTY_RECORDS,
};

export function loadPreferences(): StoredPreferences {
  if (typeof window === 'undefined') return DEFAULT_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<StoredPreferences>;
    return {
      ...DEFAULT_PREFERENCES,
      ...parsed,
      records: {
        ...EMPTY_RECORDS,
        ...(parsed.records || {}),
      },
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(prefs: StoredPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore quota errors in restricted browsers
  }
}
