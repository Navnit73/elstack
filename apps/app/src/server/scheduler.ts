import { connectDb } from "@/lib/db";
import { runJobs } from "@/server/services/jobs";

const HOUR = 3_600_000;
const g = globalThis as unknown as { _qeScheduler?: boolean };

/**
 * Runs the background jobs (expiry, follow-ups) every hour inside the app process.
 * shortcut: an in-process timer fits the single app container; jobs claim work atomically, so extra replicas
 * are safe but wasteful. Move to a dedicated worker or cron if the app ever scales out.
 */
export function startScheduler() {
  if (g._qeScheduler) return; // dev reloads modules; start once per process
  g._qeScheduler = true;
  const tick = async () => {
    try {
      await connectDb();
      const r = await runJobs();
      if (r.expired || r.followUps) console.info(`[jobs] expired ${r.expired}, follow-ups ${r.followUps}`);
    } catch (e) {
      console.error("[jobs] run failed", e);
    }
  };
  setTimeout(tick, 60_000).unref(); // shortly after boot, then hourly
  setInterval(tick, HOUR).unref();
}
