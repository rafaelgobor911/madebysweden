import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { publicEnv } from "@/lib/env/public";
import { serverEnv } from "@/lib/env/server";

import { type BmvCar, bmvModelIds, listingsQuery, parseListings, totalFromRange } from "./cars";

export const BMV_TAG = "bmv";

/** The BMV project's REST API, when configured (BMV_SUPABASE_URL + BMV_SUPABASE_ANON_KEY). */
export function bmvConfig() {
  const env = serverEnv();
  if (!env.BMV_SUPABASE_URL || !env.BMV_SUPABASE_ANON_KEY) return null;
  return {
    supabaseUrl: env.BMV_SUPABASE_URL.replace(/\/+$/, ""),
    anonKey: env.BMV_SUPABASE_ANON_KEY,
    bmvUrl: publicEnv.NEXT_PUBLIC_BMV_URL,
  };
}

export interface BmvCars {
  cars: BmvCar[];
  /** Active cars matching (all of them, not only the ones shown). */
  total: number;
}

/**
 * Active cars on Buy My Volvo: the newest (featured first), or those of one model
 * hub (with its variants). Null when the BMV is not configured or does not answer:
 * the page shows the link to the BMV instead. Cached for 15 minutes (a failure
 * for 1), so a slow BMV never slows the MBS down.
 */
export async function bmvCars(options: { modelId?: string; limit?: number } = {}) {
  const config = bmvConfig();
  if (!config) return null;
  return fetchCars(config, options.modelId ?? null, options.limit ?? 3);
}

async function fetchCars(
  config: NonNullable<ReturnType<typeof bmvConfig>>,
  modelId: string | null,
  limit: number,
): Promise<BmvCars | null> {
  "use cache";
  cacheTag(BMV_TAG);
  try {
    const query = listingsQuery({ modelIds: modelId ? bmvModelIds(modelId) : undefined, limit });
    const res = await fetch(`${config.supabaseUrl}/rest/v1/listings?${query}`, {
      headers: {
        apikey: config.anonKey,
        // only the legacy anon key is a JWT; the new publishable key (sb_publishable_…)
        // goes in apikey alone, or the API refuses it as an invalid token
        ...(config.anonKey.startsWith("eyJ") ? { Authorization: `Bearer ${config.anonKey}` } : {}),
        Prefer: "count=exact",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(4000),
    });
    // the host in the message (logs only) tells a wrong address from a BMV problem
    if (!res.ok) throw new Error(`HTTP ${res.status} at ${new URL(config.supabaseUrl).host}`);
    const json: unknown = await res.json();
    const cars = parseListings(json, config);
    if (Array.isArray(json) && cars.length < json.length) {
      // rows outside the contract are dropped: say so, or the page would look empty for no reason
      console.warn(`[bmv] ${json.length - cars.length} of ${json.length} cars dropped (contract)`);
    }
    cacheLife({ stale: 300, revalidate: 900, expire: 86_400 });
    return { cars, total: totalFromRange(res.headers.get("content-range")) ?? cars.length };
  } catch (error) {
    console.warn(`[bmv] cars unavailable: ${error instanceof Error ? error.message : error}`);
    // expire under 5 minutes: a failure is never baked into a prerendered page (it
    // would stay there until the page is rebuilt); the next request tries again
    cacheLife({ stale: 60, revalidate: 60, expire: 240 });
    return null;
  }
}
