/** Preserve total unread count even when the visible feed is truncated. */
export function remainingUnread(total: number, items: Array<{ id: number; isRead: boolean }>, readIds: readonly number[], clearedIds: readonly number[], allRead: boolean, allCleared: boolean): number {
  if (allRead || allCleared) return 0;
  const changed = new Set([...readIds, ...clearedIds]);
  return Math.max(0, total - items.filter(item => !item.isRead && changed.has(item.id)).length);
}
