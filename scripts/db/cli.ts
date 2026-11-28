/**
 * npm run db:<command>
 *   status   pending migrations (read-only)
 *   migrate  apply pending migrations (what production runs)
 *   seed     fictitious data (local and staging only)
 *   setup    migrate + seed
 *   reset    local only: drop schema mbs, migrate and seed again
 */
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

loadLocalEnv();
const command = process.argv[2];
const url = process.env.DATABASE_URL ?? "";
const sql = connect(url);

async function guardSeed() {
  if (await isSharedProduction(sql)) {
    throw new Error(
      "Refusing to seed: this database holds Buy My Volvo (shared production project).",
    );
  }
  if (!isLocalUrl(url) && process.env.MBS_ALLOW_REMOTE_SEED !== "staging") {
    throw new Error("Refusing to seed a remote database without MBS_ALLOW_REMOTE_SEED=staging.");
  }
}

async function main() {
  switch (command) {
    case "status": {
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
      console.error("Usage: npm run db:<status|migrate|seed|setup|reset>");
      process.exitCode = 1;
  }
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => sql.end());
