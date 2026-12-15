import { describe, expect, it } from 'vitest';
import {
  buildDataExport, exportFileName, makeExportSection, messageMetadata,
} from './dataExport';

describe('data export', () => {
  it('marks a missing table unavailable, not empty', () => {
    expect(makeExportSection(null)).toEqual({
      status: 'unavailable', count: 0, truncated: false, rows: [],
    });
    expect(makeExportSection([]).status).toBe('ok');
  });

  it('caps rows and reports truncation honestly', () => {
    const rows = Array.from({ length: 5 }, (_, i) => ({ id: String(i) }));
    const section = makeExportSection(rows, 3);
    expect(section.count).toBe(3);
    expect(section.truncated).toBe(true);
    expect(makeExportSection(rows.slice(0, 3), 3).truncated).toBe(false);
  });

  it('strips message bodies down to metadata', () => {
    const rows = messageMetadata([{
      id: 'm1', conversation_id: 'c1', sender_id: 'u1',
      body: 'secret text', created_at: '2026-12-15T00:00:00Z',
    }]);
    expect(rows).toEqual([{
      id: 'm1', conversation_id: 'c1', sender_id: 'u1',
      created_at: '2026-12-15T00:00:00Z',
    }]);
    expect(JSON.stringify(rows)).not.toContain('secret text');
  });

  it('builds a versioned export with exclusion notes', () => {
    const data = buildDataExport({
      exportedAt: '2026-12-15T01:02:03.000Z',
      account: { id: 'u1', email: 'a@example.com', createdAt: null },
      sections: { posts: makeExportSection([{ id: 'p1' }]) },
    });
    expect(data.format).toBe('moa-data-export');
    expect(data.version).toBe(1);
    expect(data.sections.posts.count).toBe(1);
    expect(data.notes.join(' ')).toContain('Message bodies are excluded');
    expect(exportFileName(data.exportedAt)).toBe('moa-my-data-2026-12-15.json');
  });
});
