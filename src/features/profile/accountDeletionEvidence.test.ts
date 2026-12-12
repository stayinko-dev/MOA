import { describe, expect, it, vi } from 'vitest';
import { loadOwnedReportedMediaPaths, type ReportedMediaEvidencePage } from '../../../supabase/functions/_shared/accountDeletion.ts';

describe('loadOwnedReportedMediaPaths', () => {
  it('pages in bounded batches and returns only rows returned by the owner-scoped lookup', async () => {
    const firstPage = Array.from({ length: 500 }, (_, index) => ({ storage_path: `owner/posts/${index}.webp` }));
    const fetchPage = vi.fn(async (_offset: number, _limit: number, _ownerId: string): Promise<ReportedMediaEvidencePage> => ({ data: null, error: null }))
      .mockResolvedValueOnce({ data: firstPage, error: null })
      .mockResolvedValueOnce({ data: [{ storage_path: 'owner/posts/last.webp' }], error: null });

    const paths = await loadOwnedReportedMediaPaths('owner', fetchPage);

    expect(fetchPage.mock.calls).toEqual([[0, 500, 'owner'], [500, 500, 'owner']]);
    expect(paths.size).toBe(501);
    expect(paths.has('owner/posts/last.webp')).toBe(true);
  });

  it('does not return partial evidence when a database page fails', async () => {
    const fetchPage = vi.fn().mockResolvedValue({ data: null, error: new Error('query failed') });

    await expect(loadOwnedReportedMediaPaths('owner', fetchPage)).rejects.toThrow('query failed');
  });
});
