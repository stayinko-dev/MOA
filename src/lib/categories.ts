import { POST_TOPICS } from '../features/feed/feedApi';

/** Single category registry (MOAFANS doc): home, explore, compose and
 * profile all read this one list. Canonical values live in POST_TOPICS. */
export const CATEGORIES = POST_TOPICS;
export const LIFE_HELP_CATEGORIES = ['Language help', 'Hospital help', 'Public office', 'Documents', 'Housing help'] as const;
// Batch 185: know-how removed from the screen.
export const KNOWHOW_CATEGORIES = [] as const;
export const INTEREST_CATEGORIES = CATEGORIES.filter(
  (c) => !(LIFE_HELP_CATEGORIES as readonly string[]).includes(c)
    && !(KNOWHOW_CATEGORIES as readonly string[]).includes(c),
);
