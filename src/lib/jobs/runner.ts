import type postgres from "postgres";

type Sql = postgres.Sql;

export interface JobContext {
  dryRun: boolean;
  /** Writes go through here: in a dry run the transaction is rolled back at the end. */
  write: <T>(fn: (tx: postgres.TransactionSql) => Promise<T>) => Promise<T>;
}

export interface JobResult {
  status: "ok" | "error" | "skipped";
  stats: Record<string, unknown>;
  error?: string;
}

class DryRunRollback extends Error {}

/**
 * Runs a job with a time-boxed lock (a concurrent run is skipped) and records it
 * in mbs.job_runs. Same contract as Buy My Volvo's runJob: idempotent jobs,
 * `dryRun` undoes every write.
 */
export async function runJob(
  sql: Sql,
  job: string,
  options: { dryRun?: boolean; lockSeconds?: number },
  fn: (ctx: JobContext) => Promise<Record<string, unknown>>,
): Promise<JobResult> {
  const dryRun = Boolean(options.dryRun);
  const holder = `${process.pid}-${Date.now()}`;
  const [lock] = await sql<{ job: string }[]>`
    insert into mbs.job_locks (job, locked_until, holder)
    values (${job}, now() + make_interval(secs => ${options.lockSeconds ?? 300}), ${holder})
    on conflict (job) do update set locked_until = excluded.locked_until, holder = excluded.holder
      where mbs.job_locks.locked_until < now()
    returning job`;
  if (!lock) {
    await sql`insert into mbs.job_runs (job, status, dry_run, finished_at) values (${job}, 'skipped', ${dryRun}, now())`;
    return { status: "skipped", stats: { reason: "another run holds the lock" } };
  }

  const [run] = await sql<{ id: number }[]>`
    insert into mbs.job_runs (job, status, dry_run) values (${job}, 'running', ${dryRun}) returning id`;
  try {
    let stats: Record<string, unknown> = {};
    const write: JobContext["write"] = async (inner) => {
      if (!dryRun) return sql.begin(inner) as never;
      let result: unknown;
      await sql
        .begin(async (tx) => {
          result = await inner(tx);
          throw new DryRunRollback();
        })
        .catch((e) => {
          if (!(e instanceof DryRunRollback)) throw e;
        });
      return result as never;
    };
    stats = await fn({ dryRun, write });
    await sql`update mbs.job_runs set status = 'ok', stats = ${sql.json(stats as never)}, finished_at = now() where id = ${run!.id}`;
    return { status: "ok", stats };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await sql`update mbs.job_runs set status = 'error', error = ${message}, finished_at = now() where id = ${run!.id}`;
    return { status: "error", stats: {}, error: message };
  } finally {
    await sql`delete from mbs.job_locks where job = ${job} and holder = ${holder}`;
  }
}
