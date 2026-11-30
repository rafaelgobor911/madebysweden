import { describe, expect, it } from "vitest";

import { LEVELS, levelFor, nextLevel, permissionsFor, UNLOCKS } from "./levels";

describe("levels", () => {
  it("climbs with the points", () => {
    expect(levelFor(0).name).toBe("Test-drive");
    expect(levelFor(2).level).toBe(0);
    expect(levelFor(3).name).toBe("Amaciando");
    expect(levelFor(10_000).level).toBe(LEVELS.at(-1)!.level);
    expect(nextLevel(3)?.name).toBe("Rodando");
    expect(nextLevel(10_000)).toBeNull();
  });

  it("unlocks links at level 1 and selling parts at level 2; the team has no limits", () => {
    expect(permissionsFor(0)).toEqual({ links: false, maxImages: 2 });
    expect(permissionsFor(1)).toEqual({ links: true, maxImages: 10 });
    expect(permissionsFor(0, true)).toEqual({ links: true, maxImages: 10 });
    expect(UNLOCKS.links.level).toBe(1);
  });
});
