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
    // The forum test signs up the team address of playwright.config (ADMIN_EMAILS)
    // every run: drop its local login and profile from earlier runs.
    await sql`delete from mbs.profiles where email = 'moderacao.teste@example.com'`;
    await sql`delete from auth.users where email = 'moderacao.teste@example.com'`;
  } finally {
    await sql.end();
  }
}
