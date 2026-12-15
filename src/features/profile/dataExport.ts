export const DATA_EXPORT_LIMIT = 1000;

export type ExportSection = {
  status: 'ok' | 'unavailable';
  count: number;
  truncated: boolean;
  rows: Record<string, unknown>[];
};

export type MoaDataExport = {
  format: 'moa-data-export';
  version: 1;
  exportedAt: string;
  account: { id: string; email: string | null; createdAt: string | null };
  notes: string[];
  sections: Record<string, ExportSection>;
};

export function makeExportSection(
  rows: Record<string, unknown>[] | null,
  limit = DATA_EXPORT_LIMIT,
): ExportSection {
  if (!rows) return { status: 'unavailable', count: 0, truncated: false, rows: [] };
  const kept = rows.slice(0, limit);
  return {
    status: 'ok',
    count: kept.length,
    truncated: rows.length > limit,
    rows: kept,
  };
}

/** Message bodies are deliberately excluded; only metadata is exported. */
export function messageMetadata(
  rows: Record<string, unknown>[],
): Record<string, unknown>[] {
  return rows.map((row) => ({
    id: row.id ?? null,
    conversation_id: row.conversation_id ?? null,
    sender_id: row.sender_id ?? null,
    created_at: row.created_at ?? null,
  }));
}

export function exportFileName(exportedAt: string): string {
  const day = exportedAt.slice(0, 10) || 'export';
  return `moa-my-data-${day}.json`;
}

export function buildDataExport(input: {
  exportedAt: string;
  account: MoaDataExport['account'];
  sections: Record<string, ExportSection>;
}): MoaDataExport {
  return {
    format: 'moa-data-export',
    version: 1,
    exportedAt: input.exportedAt,
    account: input.account,
    notes: [
      'Message bodies are excluded; message metadata only.',
      'Media files are referenced by storage path, not embedded.',
      'Sections marked unavailable could not be read, usually because a migration is not applied yet.',
      `Each section contains at most ${DATA_EXPORT_LIMIT} rows; truncated=true means older rows were left out.`,
    ],
    sections: input.sections,
  };
}
