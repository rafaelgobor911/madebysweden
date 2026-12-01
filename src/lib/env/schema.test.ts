import { describe, expect, it } from "vitest";

import {
  DEFAULT_BMV_URL,
  DEFAULT_SITE_NAME,
  DEFAULT_SITE_URL,
  EnvError,
  parsePublicEnv,
  parseServerEnv,
  requireKeys,
} from "./schema";

describe("parsePublicEnv", () => {
  it("uses safe defaults when nothing is set", () => {
    expect(parsePublicEnv({})).toEqual({
      NEXT_PUBLIC_SITE_NAME: DEFAULT_SITE_NAME,
      NEXT_PUBLIC_SITE_URL: DEFAULT_SITE_URL,
      NEXT_PUBLIC_BMV_URL: DEFAULT_BMV_URL,
      NEXT_PUBLIC_ALLOW_INDEXING: false,
      NEXT_PUBLIC_SUPABASE_URL: undefined,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: undefined,
      NEXT_PUBLIC_DEMO_MODE: false,
    });
  });

  it("treats blank values as unset and trims pasted values", () => {
    const env = parsePublicEnv({
      NEXT_PUBLIC_SITE_NAME: "   ",
      NEXT_PUBLIC_SITE_URL: " https://madebysweden.com.br/ \n",
    });
    expect(env.NEXT_PUBLIC_SITE_NAME).toBe(DEFAULT_SITE_NAME);
    expect(env.NEXT_PUBLIC_SITE_URL).toBe("https://madebysweden.com.br");
  });

  it("only allows indexing when explicitly turned on", () => {
    expect(parsePublicEnv({ NEXT_PUBLIC_ALLOW_INDEXING: "true" }).NEXT_PUBLIC_ALLOW_INDEXING).toBe(
      true,
    );
    expect(parsePublicEnv({ NEXT_PUBLIC_ALLOW_INDEXING: "0" }).NEXT_PUBLIC_ALLOW_INDEXING).toBe(
      false,
    );
  });

  it("rejects an invalid URL with a readable message", () => {
    expect(() => parsePublicEnv({ NEXT_PUBLIC_SITE_URL: "madebysweden" })).toThrow(EnvError);
    expect(() => parsePublicEnv({ NEXT_PUBLIC_SITE_URL: "madebysweden" })).toThrow(
      /NEXT_PUBLIC_SITE_URL/,
    );
  });

  it("says the expected shape of a Supabase address", () => {
    expect(() => parsePublicEnv({ NEXT_PUBLIC_SUPABASE_URL: "abcdefgh.supabase.co" })).toThrow(
      /NEXT_PUBLIC_SUPABASE_URL: .*https:\/\/xxxx\.supabase\.co/,
    );
    expect(() => parseServerEnv({ BMV_SUPABASE_URL: "abcdefgh" })).toThrow(
      /BMV_SUPABASE_URL: .*Project URL/,
    );
    expect(
      parseServerEnv({ BMV_SUPABASE_URL: " https://abcdefgh.supabase.co\n" }).BMV_SUPABASE_URL,
    ).toBe("https://abcdefgh.supabase.co");
    // the REST endpoint pasted instead of the Project URL: only the origin counts
    expect(
      parseServerEnv({ BMV_SUPABASE_URL: "https://abcdefgh.supabase.co/rest/v1/" })
        .BMV_SUPABASE_URL,
    ).toBe("https://abcdefgh.supabase.co");
    expect(
      parsePublicEnv({ NEXT_PUBLIC_SUPABASE_URL: "https://abcdefgh.supabase.co/" })
        .NEXT_PUBLIC_SUPABASE_URL,
    ).toBe("https://abcdefgh.supabase.co");
  });
});

describe("requireKeys", () => {
  it("lists every missing key", () => {
    const env = { A: undefined as string | undefined, B: undefined as string | undefined, C: "x" };
    expect(() => requireKeys(env, ["A", "B", "C"])).toThrow(/A, B/);
  });

  it("returns the env when everything is present", () => {
    const env = parseServerEnv({ VERCEL_ENV: "preview" });
    expect(requireKeys(env, ["VERCEL_ENV"]).VERCEL_ENV).toBe("preview");
  });
});
