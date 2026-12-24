import { getSupabaseClient } from '../../lib/supabase/client';
import {
  KNOWHOW_FIELDS, KNOWHOW_TOPIC, LIFE_HELP_TOPICS,
} from '../direction/direction169';

export type Batch169AdminMetrics = {
  lifeHelp: number | null;
  knowhow: number | null;
  eventNews: number | null;
};

/** Count-only admin metrics; unreadable tables stay null. */
export async function getBatch169Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch169AdminMetrics> {
  const countTopics = async (topics: readonly string[]) => {
    const { count, error } = await supabase
      .from('post_topics')
      .select('post_id', { count: 'exact', head: true })
      .in('topic', [...topics]);
    return error ? null : count ?? null;
  };
  const [lifeHelp, knowhow, eventResult] = await Promise.all([
    countTopics(LIFE_HELP_TOPICS),
    countTopics([KNOWHOW_TOPIC, ...KNOWHOW_FIELDS]),
    supabase.from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('type', 'event_news'),
  ]);
  return {
    lifeHelp,
    knowhow,
    eventNews: eventResult.error ? null : eventResult.count ?? null,
  };
}
