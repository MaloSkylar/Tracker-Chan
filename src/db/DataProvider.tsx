import { SQLiteProvider, useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useMemo, type ReactNode } from 'react';

import { migrate } from './migrations';
import { RepoContext } from './repo';
import { sampleMeds } from './sample';
import { createSqliteRepo } from './sqliteRepo';

async function onInit(db: SQLiteDatabase) {
  await migrate(db);
  if (__DEV__) {
    const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM medications');
    if ((row?.n ?? 0) === 0) {
      const repo = createSqliteRepo(db);
      for (const [med, schedule] of sampleMeds) await repo.addMedication(med, schedule);
    }
  }
}

function Inner({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const repo = useMemo(() => createSqliteRepo(db), [db]);
  return <RepoContext.Provider value={repo}>{children}</RepoContext.Provider>;
}

export function DataProvider({ children }: { children: ReactNode }) {
  return (
    <SQLiteProvider databaseName="trackerchan.db" onInit={onInit}>
      <Inner>{children}</Inner>
    </SQLiteProvider>
  );
}
