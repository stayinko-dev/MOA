/**
 * Seed (sample) content templates for the admin seed tool.
 *
 * Seed rows are REAL rows an admin creates on purpose so a fresh MOAFANS
 * never opens on a blank screen — but they are never disguised as
 * member activity: every title carries a "[Sample]"/"[샘플]" prefix,
 * the description says an admin made it, counts stay real (the host is
 * the only member until people actually join), and the rows are
 * flagged is_seed in the database
 * (supabase/migrations/20261215_seed_empty_states_unit.sql) so the
 * admin dashboard can split seed vs. real in its statistics. Before
 * that migration is applied the title prefix is the marker, which is
 * why the prefix is part of the template and not optional.
 */

export type SeedKind = 'group' | 'meetup' | 'challenge';

export const SEED_PREFIXES = ['[Sample]', '[샘플]'] as const;

export function isSeedTitle(title: string): boolean {
  return SEED_PREFIXES.some((prefix) => title.trim().startsWith(prefix));
}

export type SeedTemplate = {
  kind: SeedKind;
  topic: string;
  title: string;
  description: string;
  /** Challenge only: the daily check-in goal. */
  dailyGoal?: string;
  /** Meetup only. */
  location?: string;
  capacity?: number;
};

const TEMPLATES: Record<'en' | 'ko', Record<SeedKind, SeedTemplate>> = {
  en: {
    group: {
      kind: 'group',
      topic: 'Books',
      title: '[Sample] Yeonnam Readers',
      description:
        'A sample group created by the MOAFANS team so you can see how groups work. '
        + 'It is a real group — join, say hello, and post on the board. '
        + 'Sample groups are labeled and can be removed by an admin at any time.',
    },
    meetup: {
      kind: 'meetup',
      topic: 'Books',
      title: '[Sample] Saturday morning silent reading',
      description:
        'A sample meetup created by the MOAFANS team. Bring any book: we read '
        + 'quietly for an hour, then share one line that stayed with us. '
        + 'RSVPs here are real, so only tap going if you plan to come.',
      location: 'Yeonnam Book Lounge, 2F',
      capacity: 8,
    },
    challenge: {
      kind: 'challenge',
      topic: 'Fitness',
      title: '[Sample] 14-day morning walk',
      description:
        'A sample challenge created by the MOAFANS team so you can try daily '
        + 'check-ins. Join and check in each day you walk — your streak '
        + 'and progress are counted for real.',
      dailyGoal: 'Walk for 20 minutes and check in',
    },
  },
  ko: {
    group: {
      kind: 'group',
      topic: 'Books',
      title: '[샘플] 연남 독서 모임',
      description:
        '그룹이 어떻게 동작하는지 보여 주려고 MOAFANS 운영팀이 만든 샘플 그룹이에요. '
        + '실제 그룹이라 가입해서 인사하고 게시판에 글을 쓸 수 있어요. '
        + '샘플 그룹은 표기가 붙어 있고 관리자가 언제든 지울 수 있어요.',
    },
    meetup: {
      kind: 'meetup',
      topic: 'Books',
      title: '[샘플] 토요일 아침 조용한 독서',
      description:
        'MOAFANS 운영팀이 만든 샘플 모임이에요. 아무 책이나 가져오세요. '
        + '한 시간 조용히 읽고, 마음에 남은 한 줄을 나눠요. '
        + '참석 신청은 실제 기록이라 올 계획일 때만 눌러 주세요.',
      location: '연남 북라운지 2층',
      capacity: 8,
    },
    challenge: {
      kind: 'challenge',
      topic: 'Fitness',
      title: '[샘플] 14일 아침 산책',
      description:
        '매일 인증이 어떻게 동작하는지 보여 주려고 MOAFANS 운영팀이 만든 샘플 챌린지예요. '
        + '참가해서 산책한 날마다 인증하면 연속 기록과 진행률이 실제로 쌓여요.',
      dailyGoal: '20분 산책하고 인증하기',
    },
  },
};

export function seedTemplate(kind: SeedKind, locale: string): SeedTemplate {
  return TEMPLATES[locale.startsWith('ko') ? 'ko' : 'en'][kind];
}

/** Next Saturday 10:00 local time, at least 2 days out, as an ISO string. */
export function nextSeedMeetupStart(now = new Date()): string {
  const start = new Date(now);
  start.setHours(10, 0, 0, 0);
  // 6 = Saturday. Keep it at least two days ahead so it never reads as
  // already started when an admin seeds on a Friday night.
  let add = (6 - start.getDay() + 7) % 7;
  if (add < 2) add += 7;
  start.setDate(start.getDate() + add);
  return start.toISOString();
}

/** Challenge window: starts tomorrow, runs 14 days (inclusive). */
export function seedChallengeWindow(now = new Date()): { startsOn: string; endsOn: string } {
  const day = (offset: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() + offset);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };
  return { startsOn: day(1), endsOn: day(14) };
}

/**
 * Real (non-seed) count for the dashboard. Null when either side is
 * unavailable, never a fake zero; clamped so a stale total cannot go
 * negative.
 */
export function realCount(total: number | null, seed: number | null): number | null {
  if (total === null || seed === null) return null;
  return Math.max(0, total - seed);
}
