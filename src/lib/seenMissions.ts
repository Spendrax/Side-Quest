// Missions this phone has already announced as "NEW QUEST" (kept per phone).
const KEY = "sidequest.seen";

export function readSeen(): Set<number> {
  try {
    return new Set(JSON.parse(localStorage.getItem(KEY) ?? "[]") as number[]);
  } catch {
    return new Set();
  }
}

export function markSeen(ids: number[]) {
  try {
    // Only the newest 200 are needed; older missions are gone from the list anyway.
    localStorage.setItem(KEY, JSON.stringify([...readSeen(), ...ids].slice(-200)));
  } catch {
    /* private mode: the tag just shows again next time */
  }
}
