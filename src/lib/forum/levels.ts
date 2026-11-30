/**
 * Reputation levels (plan 4.6): points for "useful" received and accepted
 * solutions; each level unlocks permissions. Names are a proposal (D-94),
 * changed here in one place. Pure (unit-tested).
 */

export const POINTS = { useful: 1, solution: 5 } as const;

export interface Level {
  level: number;
  name: string;
  /** points needed */
  min: number;
}

export const LEVELS: readonly Level[] = [
  { level: 0, name: "Test-drive", min: 0 },
  { level: 1, name: "Amaciando", min: 3 },
  { level: 2, name: "Rodando", min: 15 },
  { level: 3, name: "Estradeiro", min: 50 },
  { level: 4, name: "Teste do alce", min: 150 },
  { level: 5, name: "Lenda de Gotemburgo", min: 500 },
];

export function levelFor(points: number): Level {
  let current = LEVELS[0]!;
  for (const l of LEVELS) if (points >= l.min) current = l;
  return current;
}

export const nextLevel = (points: number): Level | null =>
  LEVELS.find((l) => l.min > points) ?? null;

export interface Permissions {
  /** links to other sites (links to this site and to Buy My Volvo are always allowed) */
  links: boolean;
  /** images per post */
  maxImages: number;
  /** classified ads of parts (Phase 7) */
  sellParts: boolean;
}

/** What each level may do. The team has no limits. */
export function permissionsFor(level: number, staff = false): Permissions {
  if (staff) return { links: true, maxImages: 10, sellParts: true };
  return {
    links: level >= 1,
    maxImages: level >= 1 ? 10 : 2,
    sellParts: level >= 2,
  };
}

/** Where each permission opens, for the messages. */
export const UNLOCKS = {
  links: LEVELS[1]!,
  sellParts: LEVELS[2]!,
} as const;
