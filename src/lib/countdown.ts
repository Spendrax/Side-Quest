// Time left before a deadline: "2 h 15 min left", "8 min left", or "Late".
export function countdown(dueIso: string, now = Date.now()) {
  const mins = Math.round((new Date(dueIso).getTime() - now) / 60_000);
  if (mins < 0) return { text: "Late", late: true };
  if (mins < 60) return { text: `${mins} min left`, late: false };
  const h = Math.floor(mins / 60);
  if (h < 24) return { text: `${h} h ${mins % 60} min left`, late: false };
  return { text: `${Math.floor(h / 24)} d ${h % 24} h left`, late: false };
}
