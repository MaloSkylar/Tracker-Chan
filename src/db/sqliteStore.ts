import type { SQLiteDatabase } from 'expo-sqlite';

import type { Filter, Row, Store } from './store';

const ident = (s: string) => {
  if (!/^[a-z_]+$/.test(s)) throw new Error(`Bad identifier: ${s}`);
  return s;
};

export function createSqliteStore(db: SQLiteDatabase): Store {
  return {
    async all<T extends Row>(table: string, filter?: Filter) {
      const where = ['deleted_at IS NULL'];
      const args: (string | number | null)[] = [];
      for (const [k, v] of Object.entries(filter?.eq ?? {})) {
        if (v === null) where.push(`${ident(k)} IS NULL`);
        else {
          where.push(`${ident(k)} = ?`);
          args.push(v);
        }
      }
      if (filter?.range?.from) {
        where.push(`${ident(filter.range.column)} >= ?`);
        args.push(filter.range.from);
      }
      if (filter?.range?.to) {
        where.push(`${ident(filter.range.column)} < ?`);
        args.push(filter.range.to);
      }
      return db.getAllAsync<T>(`SELECT * FROM ${ident(table)} WHERE ${where.join(' AND ')}`, args);
    },
    async insert(table, row) {
      const keys = Object.keys(row).map(ident);
      await db.runAsync(
        `INSERT INTO ${ident(table)} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`,
        Object.values(row),
      );
    },
    async update(table, id, patch) {
      const keys = Object.keys(patch).map(ident);
      if (!keys.length) return;
      await db.runAsync(
        `UPDATE ${ident(table)} SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`,
        [...Object.values(patch), id],
      );
    },
  };
}
