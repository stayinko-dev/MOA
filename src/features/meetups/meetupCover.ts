/**
 * Default photo for a meetup/community card when no cover was uploaded.
 * Sample meetups and real meetups without a cover still show a calm,
 * topic-matched photo instead of a text-only row. Images are generated
 * assets bundled with the app (public/assets), so no external copyright
 * or hotlink is involved.
 */
const asset = (path: string) => `${import.meta.env.BASE_URL}assets/${path}`;

const TOPIC_PHOTOS: Record<string, string> = {
  Books: 'samples/reading.svg',
  Cafes: 'samples/shop.svg',
  Running: 'samples/running.svg',
  Cooking: 'samples/cooking.svg',
  'Cooking know-how': 'samples/cooking.svg',
  Photography: 'samples/hiking.svg',
  Movies: 'samples/reading.svg',
  Music: 'home-card-language.svg',
  Hiking: 'samples/hiking.svg',
  'Language exchange': 'home-card-language.svg',
  'Language help': 'home-card-language.svg',
  'Language know-how': 'home-card-language.svg',
  Travel: 'samples/hiking.svg',
  Art: 'home-card-ballet.svg',
  Fitness: 'samples/yoga.svg',
  Pets: 'samples/hiking.svg',
  Volunteering: 'samples/shop.svg',
  'Hospital help': 'samples/shop.svg',
  'Public office': 'samples/shop.svg',
  Documents: 'samples/reading.svg',
  'Housing help': 'samples/shop.svg',
  'Know-how': 'home-card-cooking.svg',
  Ballet: 'samples/ballet.svg',
  Yoga: 'samples/yoga.svg',
  'Life skills': 'samples/cooking.svg',
};

/** Cover to show on a card: the uploaded cover, else the topic photo. */
export function meetupCoverUrl(
  coverUrl: string | null | undefined,
  topic: string | null | undefined,
): string {
  if (coverUrl) return coverUrl;
  return asset(TOPIC_PHOTOS[topic ?? ''] ?? 'samples/shop.svg');
}
