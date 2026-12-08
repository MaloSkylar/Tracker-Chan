/**
 * A tiny table store that both platforms implement: SQLite on phones, browser storage on web.
 * All app logic lives once in repoImpl.ts on top of this, so the two never drift apart.
 * Rows with a deleted_at value are treated as gone (soft delete, so cloud sync can merge later).
 */
export type Value = string | number | null;
export type Row = Record<string, Value>;

export interface Filter {
  eq?: Record<string, Value>;
  /** Inclusive lower and exclusive upper bound on one column, compared as strings (ISO dates sort correctly). */
  range?: { column: string; from?: string; to?: string };
}

export interface Store {
  all<T extends Row = Row>(table: string, filter?: Filter): Promise<T[]>;
  insert(table: string, row: Row): Promise<void>;
  update(table: string, id: string, patch: Row): Promise<void>;
}

export function matches(row: Row, filter?: Filter): boolean {
  if (row.deleted_at) return false;
  if (filter?.eq) for (const [k, v] of Object.entries(filter.eq)) if (row[k] !== v) return false;
  if (filter?.range) {
    const v = row[filter.range.column];
    if (typeof v !== 'string') return false;
    if (filter.range.from && v < filter.range.from) return false;
    if (filter.range.to && v >= filter.range.to) return false;
  }
  return true;
}
