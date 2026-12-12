const evidenceFields = new Set(['storage_path', 'avatar_path', 'cover_path', 'cover_image_path', 'image_path', 'video_path']);

function collectFromValue(value: unknown, userPrefix: string, output: Set<string>) {
  if (Array.isArray(value)) {
    for (const entry of value) collectFromValue(entry, userPrefix, output);
    return;
  }
  if (!value || typeof value !== 'object') return;
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (evidenceFields.has(key) && typeof entry === 'string' && entry.startsWith(`${userPrefix}/`)) output.add(entry);
    else collectFromValue(entry, userPrefix, output);
  }
}

export function collectReportedMediaPaths(snapshots: unknown[], userId: string): Set<string> {
  const paths = new Set<string>();
  for (const snapshot of snapshots) collectFromValue(snapshot, userId, paths);
  return paths;
}

export type ReportedMediaEvidencePage = {
  data: { storage_path: string }[] | null;
  error: unknown | null;
};

export async function loadOwnedReportedMediaPaths(
  ownerId: string,
  fetchPage: (offset: number, limit: number, ownerId: string) => PromiseLike<ReportedMediaEvidencePage>,
): Promise<Set<string>> {
  const paths = new Set<string>();
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await fetchPage(offset, 500, ownerId);
    if (error) throw error;
    for (const row of data ?? []) paths.add(row.storage_path);
    if ((data?.length ?? 0) < 500) return paths;
  }
}
