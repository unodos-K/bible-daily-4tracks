// The order doubles as the order in Settings. Keep existing storage keys stable.
export const uiVersions = ["classic", "new", "dawn"] as const;
export type UIVersion = (typeof uiVersions)[number];
