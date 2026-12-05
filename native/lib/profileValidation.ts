export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase();
}

export function usernameError(value: string): string | null {
  if (!/^[a-z0-9._]{3,20}$/.test(value)) return 'Use 3–20 lowercase letters, numbers, dots, or underscores.';
  return null;
}

export function toggleInterest(current: string[], topic: string): string[] {
  if (current.includes(topic)) return current.filter((item) => item !== topic);
  return current.length < 10 ? [...current, topic] : current;
}
