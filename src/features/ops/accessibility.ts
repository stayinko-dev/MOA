/**
 * Accessibility audit record for the admin operations tab.
 * The checklist mirrors what this unit enforces in code (focus trap,
 * 44px targets, contrast tokens, form error links); an admin marks a
 * manual pass (keyboard-only + screen reader) and the date is kept on
 * this device, like the smoke-check record.
 */
export const LAST_A11Y_KEY = 'moa-last-accessibility-check';

export type AccessibilityCheckId =
  | 'keyboard' | 'focusVisible' | 'screenReader' | 'touchTargets'
  | 'contrast' | 'textScaling' | 'formErrors' | 'modalTrap';

export const ACCESSIBILITY_CHECKS: AccessibilityCheckId[] = [
  'keyboard', 'focusVisible', 'screenReader', 'touchTargets',
  'contrast', 'textScaling', 'formErrors', 'modalTrap',
];

export type LastAccessibilityCheck = { at: string; checks: AccessibilityCheckId[] };

export function parseLastAccessibilityCheck(
  raw: string | null,
): LastAccessibilityCheck | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<LastAccessibilityCheck>;
    if (typeof parsed.at !== 'string' || Number.isNaN(Date.parse(parsed.at))) return null;
    const checks = Array.isArray(parsed.checks)
      ? parsed.checks.filter((id): id is AccessibilityCheckId =>
        ACCESSIBILITY_CHECKS.includes(id as AccessibilityCheckId))
      : [];
    return { at: parsed.at, checks };
  } catch {
    return null;
  }
}

/** WCAG relative-luminance contrast ratio for two #rrggbb colors. */
export function contrastRatio(foreground: string, background: string): number {
  const luminance = (hex: string) => {
    const channels = [1, 3, 5].map((index) => {
      const value = parseInt(hex.slice(index, index + 2), 16) / 255;
      return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  };
  const [lighter, darker] = [luminance(foreground), luminance(background)]
    .sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}
