// Next.js calls register() once when the server starts.
export async function register() {
  // Node server only: not the edge runtime, not `next build`, and it can be switched off (e.g. a second replica).
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build" || process.env.JOBS_DISABLED === "1") return;
  const { startScheduler } = await import("./server/scheduler");
  startScheduler();
}
