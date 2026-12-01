/**
 * npm run db:<command>
 *   status   pending migrations (read-only)
 *   migrate  apply pending migrations (what production runs)
 *   seed     fictitious data (local and staging only)
 *   setup    migrate + seed
 *   bootstrap  production structure, nothing fictitious (idempotent, Phase 9)
 *   reset    local only: drop schema mbs, migrate and seed again
 *
 * Vercel build step (vercel.json → npm run build:vercel):
 *   prepare-staging  previews in demo mode (staging): migrate and, when the
 *                    database has no posts yet, seed; when it has posts but no
 *                    forum yet (staging from before Phase 5), seed the forum;
 *                    without blocked terms (before Phase 6), the moderation scenario.
 *                    Anything else: no-op.
 */
import { bootstrap } from "./bootstrap";
import {
  connect,
  isLocalUrl,
  isSharedProduction,
  loadLocalEnv,
  migrate,
  pendingMigrations,
  reset,
} from "./lib";
import { seed } from "./seed";
import { seedForum } from "./seed-forum";
import { seedModeration } from "./seed-moderation";
import { seedParts } from "./seed-parts";

loadLocalEnv();
const command = process.argv[2];
const url = process.env.DATABASE_URL ?? "";
let client: ReturnType<typeof connect> | null = null;
// Lazy: prepare-staging must not need a database when it has nothing to do.
const db = () => (client ??= connect(url));

async function guardSeed() {
  const sql = db();
  if (await isSharedProduction(sql)) {
    throw new Error(
      "Refusing to seed: this database holds Buy My Volvo (shared production project).",
    );
  }
  if (!isLocalUrl(url) && process.env.MBS_ALLOW_REMOTE_SEED !== "staging") {
    throw new Error("Refusing to seed a remote database without MBS_ALLOW_REMOTE_SEED=staging.");
  }
}

const isStagingBuild = () =>
  process.env.VERCEL_ENV === "preview" &&
  ["true", "1"].includes(process.env.NEXT_PUBLIC_DEMO_MODE?.trim() ?? "");

async function main() {
  if (command === "prepare-staging") {
    if (!isStagingBuild()) {
      console.log("• not a staging build (Vercel preview in demo mode): database untouched");
      return;
    }
    const sql = db();
    if (await isSharedProduction(sql)) {
      throw new Error(
        "Refusing to prepare staging: DATABASE_URL points to the shared production project (Buy My Volvo).",
      );
    }
    await migrate(sql);
    const [{ posts } = { posts: 0 }] = await sql<{ posts: number }[]>`
      select count(*)::int as posts from mbs.posts`;
    if (posts > 0) {
      const [{ sections } = { sections: 0 }] = await sql<{ sections: number }[]>`
        select count(*)::int as sections from mbs.forum_sections`;
      if (sections === 0) {
        await sql.begin((tx) => seedForum(tx));
        console.log(`• staging has ${posts} posts and no forum: forum seeded`);
      }
      // Phase 6: the moderation scenario, once (staging without blocked terms yet).
      const [{ terms } = { terms: 0 }] = await sql<{ terms: number }[]>`
        select count(*)::int as terms from mbs.blocked_terms`;
      if (terms === 0) {
        await sql.begin((tx) => seedModeration(tx));
        console.log("• moderation scenario seeded");
      }
      // Phase 7: sample part ads, once (the ad numbers were never used).
      const [{ used } = { used: true }] = await sql<{ used: boolean }[]>`
        select is_called as used from mbs.part_listing_number_seq`;
      if (!used) {
        await sql.begin((tx) => seedParts(tx));
        console.log("• sample part ads seeded");
      }
      if (sections > 0 && terms > 0 && used)
        console.log(`• staging already has ${posts} posts: seed skipped`);
      // Phase 9: the production structure on top (welcome topics, institutional pages), idempotent.
      await bootstrap(sql);
      return;
    }
    await seed(sql);
    await bootstrap(sql);
    return;
  }
  const sql = db();
  switch (command) {
    case "status": {
      // Which database this is (never its address: the logs of a public repository are public).
      console.log(
        (await isSharedProduction(sql))
          ? "Database: production (the project shared with Buy My Volvo)."
          : "Database: not the Buy My Volvo project (local, CI or staging).",
      );
      const pending = await pendingMigrations(sql);
      console.log(
        pending.length
          ? `Pending:\n${pending.map((f) => `  - ${f}`).join("\n")}`
          : "No pending migrations.",
      );
      break;
    }
    case "migrate":
      await migrate(sql);
      break;
    case "bootstrap":
      await bootstrap(sql);
      break;
    case "seed":
      await guardSeed();
      await seed(sql);
      break;
    case "setup":
      await migrate(sql);
      await guardSeed();
      await seed(sql);
      break;
    case "reset":
      await reset(sql, url);
      await migrate(sql);
      await seed(sql);
      break;
    default:
      console.error(
        "Usage: npm run db:<status|migrate|bootstrap|seed|setup|reset> (or cli.ts prepare-staging)",
      );
      process.exitCode = 1;
  }
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => client?.end());
