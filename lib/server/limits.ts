// Kept in memory, on globalThis because Next.js can load this module more than once.
const shared = globalThis as unknown as { recentUses?: Map<string, number[]> };
const uses = (shared.recentUses ??= new Map<string, number[]>());

const MAX_KEYS = 10_000;

/** Counts a use of `key`. False when it has already been used `max` times in the last `ms`. */
export function allow(key: string, max: number, ms: number): boolean {
  const now = Date.now();
  const recent = (uses.get(key) ?? []).filter((time) => time > now - ms);
  if (recent.length >= max) return false;
  recent.push(now);
  // Moving the key to the end keeps the least recently used first, ready to be dropped.
  uses.delete(key);
  uses.set(key, recent);
  if (uses.size > MAX_KEYS) uses.delete(uses.keys().next().value!);
  return true;
}
