import "server-only";

import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { createClient } from "@supabase/supabase-js";

import { publicEnv } from "@/lib/env/public";
import { serverEnv } from "@/lib/env/server";

import { MEDIA_BUCKET } from "./url";

/**
 * Where images live: Supabase Storage (public bucket) when the secret key is
 * configured; otherwise, outside Vercel production, the local folder .data/media
 * served by /media (development, tests, CI). Neither → uploads are unavailable.
 */
export interface MediaStorage {
  kind: "supabase" | "local";
  put(objectPath: string, data: Buffer, contentType: string): Promise<void>;
  /** Deletes files (member photos removed or an account deleted). */
  remove?(objectPaths: string[]): Promise<void>;
  /** Fails when the storage can't be written (e.g. a key that is not the service key). */
  check?(): Promise<void>;
}

export const LOCAL_MEDIA_DIR = path.join(process.cwd(), ".data", "media");

/** "<yyyy>/<mm>/<uuid>-<width>.<webp|avif>": nothing else is ever written or served. */
export const SAFE_MEDIA_PATH = /^\d{4}\/\d{2}\/[0-9a-f-]{36}-\d{2,4}\.(webp|avif)$/;

let bucketReady: Promise<void> | null = null;

function supabaseStorage(url: string, secret: string): MediaStorage {
  const storage = createClient(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage;
  const ensureBucket = () => {
    bucketReady ??= (async () => {
      const { error } = await storage.getBucket(MEDIA_BUCKET);
      if (!error) return;
      const created = await storage.createBucket(MEDIA_BUCKET, {
        public: true,
        fileSizeLimit: "5MB",
        allowedMimeTypes: ["image/webp", "image/avif"],
      });
      if (created.error && !/exist/i.test(created.error.message)) {
        bucketReady = null;
        // anon or publishable key: Storage applies RLS and refuses to create the bucket
        if (/row-level security/i.test(created.error.message)) {
          throw new Error(
            "SUPABASE_SERVICE_ROLE_KEY is not the service_role (secret) key: Storage refused to create the media bucket.",
          );
        }
        throw created.error;
      }
    })();
    return bucketReady;
  };
  return {
    kind: "supabase",
    check: ensureBucket,
    async put(objectPath, data, contentType) {
      await ensureBucket();
      const { error } = await storage
        .from(MEDIA_BUCKET)
        .upload(objectPath, data, { contentType, upsert: true, cacheControl: "31536000" });
      if (error) throw error;
    },
    async remove(objectPaths) {
      if (!objectPaths.length) return;
      const { error } = await storage.from(MEDIA_BUCKET).remove(objectPaths);
      if (error) throw error;
    },
  };
}

const localStorage: MediaStorage = {
  kind: "local",
  async put(objectPath, data) {
    if (!SAFE_MEDIA_PATH.test(objectPath)) throw new Error("Invalid media path");
    const file = path.join(LOCAL_MEDIA_DIR, objectPath);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, data);
  },
  async remove(objectPaths) {
    for (const objectPath of objectPaths) {
      if (SAFE_MEDIA_PATH.test(objectPath))
        await rm(path.join(LOCAL_MEDIA_DIR, objectPath), { force: true });
    }
  },
};

export function mediaStorage(): MediaStorage | null {
  const env = serverEnv();
  if (publicEnv.NEXT_PUBLIC_SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) {
    return supabaseStorage(publicEnv.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
  }
  if (env.VERCEL_ENV === "production") return null;
  return localStorage;
}

export const localMediaAllowed = () =>
  !publicEnv.NEXT_PUBLIC_SUPABASE_URL && serverEnv().VERCEL_ENV !== "production";
