import { collectReportedMediaPaths } from './accountDeletion.ts';

Deno.test('collects only the account media paths present in safety snapshots', () => {
  const userId = 'user-1';
  const paths = collectReportedMediaPaths([{
    post: { body: 'reported text' },
    media: [
      { storage_path: 'user-1/posts/p1/evidence.webp' },
      { storage_path: 'user-10/posts/p2/unrelated.webp' },
      { video_path: 'user-1/posts/p3/evidence.mp4' },
      { public_url: 'https://cdn.example/user-1/file.webp' },
    ],
  }], userId);

  if (paths.size !== 2 || !paths.has('user-1/posts/p1/evidence.webp') || !paths.has('user-1/posts/p3/evidence.mp4')) {
    throw new Error(`Unexpected preserved paths: ${JSON.stringify([...paths])}`);
  }
});

Deno.test('returns an empty set when reports do not reference the account media', () => {
  const paths = collectReportedMediaPaths([{ media: [{ storage_path: 'another-user/posts/file.webp' }] }], 'user-1');
  if (paths.size !== 0) throw new Error(`Unexpected preserved paths: ${JSON.stringify([...paths])}`);
});
