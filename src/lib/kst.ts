// Calendar dates are Seoul dates. Keep timestamps as UTC instants on the wire.
export const DAY_MS = 86_400_000;
export const kstDay = (ms: number) => Math.floor((ms + 9 * 3_600_000) / DAY_MS);
export const kstIsoDate = (ms = Date.now()) => new Date(kstDay(ms) * DAY_MS).toISOString().slice(0, 10);
