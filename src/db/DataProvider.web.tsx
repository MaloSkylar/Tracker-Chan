import { useMemo, type ReactNode } from 'react';

import { RepoContext } from './repo';
import { createRepo } from './repoImpl';
import { sampleMeds } from './sample';
import { createWebStore, webStoreIsEmpty } from './webStore';

/**
 * Web storage: browser storage behind the same Repo as phones, so screens don't know the difference.
 * Cloud sync will replace this for signed-in users.
 */
function createWebRepo() {
  const fresh = webStoreIsEmpty();
  const repo = createRepo(createWebStore());
  // Sample meds on first visit so testing on the web doesn't start empty.
  if (fresh) void (async () => { for (const [med, schedule] of sampleMeds) await repo.addMedication(med, schedule); })();
  return repo;
}

export function DataProvider({ children }: { children: ReactNode }) {
  const repo = useMemo(() => createWebRepo(), []);
  return <RepoContext.Provider value={repo}>{children}</RepoContext.Provider>;
}
