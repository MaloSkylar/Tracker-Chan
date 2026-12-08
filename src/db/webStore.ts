import { matches, type Filter, type Row, type Store } from './store';

const KEY = 'trackerchan.store.v2';

type Tables = Record<string, Row[]>;

function load(): Tables {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (raw) return JSON.parse(raw) as Tables;
  } catch {
    // corrupted or unavailable storage: start fresh
  }
  return {};
}

/** Browser storage: every table is an array in one JSON document. Fine for one person's data. */
export function createWebStore(): Store {
  const tables = load();
  const save = () => {
    try {
      globalThis.localStorage?.setItem(KEY, JSON.stringify(tables));
    } catch {
      // storage full or blocked: keep working in memory
    }
  };
  const t = (name: string) => (tables[name] ??= []);
  return {
    async all<T extends Row>(table: string, filter?: Filter) {
      return t(table).filter((r) => matches(r, filter)).map((r) => ({ ...r })) as T[];
    },
    async insert(table, row) {
      t(table).push({ ...row });
      save();
    },
    async update(table, id, patch) {
      const row = t(table).find((r) => r.id === id);
      if (row) Object.assign(row, patch);
      save();
    },
  };
}

export const webStoreIsEmpty = () => Object.keys(load()).length === 0;
