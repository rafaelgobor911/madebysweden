import { connect, isLocalUrl, loadLocalEnv, migrate } from "../../scripts/db/lib";
import { seed } from "../../scripts/db/seed";

/** The admin tests write to the database: start every run from the seed (local databases only). */
export default async function globalSetup() {
  loadLocalEnv();
  const url = process.env.DATABASE_URL;
  if (!url || !isLocalUrl(url))
    throw new Error("e2e needs a local DATABASE_URL (the seed is reapplied before the suite).");
  const sql = connect(url);
  try {
    await migrate(sql, () => {});
    await seed(sql, () => {});
  } finally {
    await sql.end();
  }
}
