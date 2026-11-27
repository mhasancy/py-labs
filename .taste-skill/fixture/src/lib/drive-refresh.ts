/** Same-tab invalidation only. No identifiers, file contents or persistent data. */
let revision = 0;
let refreshedRevision = 0;
const listeners = new Set<() => void>();

export function markDriveDirty(): void {
  revision++;
  for (const listener of listeners) {
    try { listener(); } catch { /* Saving a file must not fail because a view cannot refresh. */ }
  }
}

export function subscribeDriveChanges(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Refresh at most once per successful save revision, and only on Drive. */
export function refreshDriveIfDirty(pathname: string, refresh: () => void): boolean {
  if (pathname.replace(/\/$/, "") !== "/files" || revision === refreshedRevision) return false;
  const before = refreshedRevision;
  const selected = revision;
  refreshedRevision = selected;
  try { refresh(); }
  catch (error) {
    if (refreshedRevision === selected) refreshedRevision = before;
    throw error;
  }
  return true;
}
