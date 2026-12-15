import {
  MOTION_STORAGE_KEY, TEXT_SIZE_SCALES, TEXT_SIZE_STORAGE_KEY,
  parseMotionPreference, parseTextSize, resolveMotion,
  type MotionPreference, type ResolvedMotion, type TextSize,
} from '../features/batch/batch27Tools';

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* Private mode: the choice still applies for this session. */
  }
}

export function loadTextSize(): TextSize {
  return parseTextSize(read(TEXT_SIZE_STORAGE_KEY));
}

export function applyTextSize(size: TextSize): void {
  document.documentElement.dataset.textSize = size;
  document.documentElement.style.setProperty(
    '--text-scale', String(TEXT_SIZE_SCALES[size]),
  );
}

export function saveTextSize(size: TextSize): void {
  write(TEXT_SIZE_STORAGE_KEY, size);
  applyTextSize(size);
}

function systemPrefersReducedMotion(): boolean {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function loadMotionPreference(): MotionPreference {
  return parseMotionPreference(read(MOTION_STORAGE_KEY));
}

export function applyMotion(preference: MotionPreference): ResolvedMotion {
  const resolved = resolveMotion(preference, systemPrefersReducedMotion());
  document.documentElement.dataset.motion = resolved;
  document.documentElement.dataset.motionPreference = preference;
  return resolved;
}

export function saveMotionPreference(preference: MotionPreference): ResolvedMotion {
  write(MOTION_STORAGE_KEY, preference);
  return applyMotion(preference);
}

/** For JS-driven scrolling, which CSS scroll-behavior cannot reach:
 * explicit behavior:'smooth' would ignore the motion setting. */
export function preferredScrollBehavior(): ScrollBehavior {
  return document.documentElement.dataset.motion === 'reduce' ? 'auto' : 'smooth';
}

/** Apply stored choices and follow OS motion changes while on "system". */
export function initDisplay(): void {
  applyTextSize(loadTextSize());
  applyMotion(loadMotionPreference());
  if (typeof window.matchMedia !== 'function') return;
  const query = window.matchMedia('(prefers-reduced-motion: reduce)');
  const onChange = () => {
    if (loadMotionPreference() === 'system') applyMotion('system');
  };
  if (typeof query.addEventListener === 'function') {
    query.addEventListener('change', onChange);
  }
}
