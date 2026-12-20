import "server-only";
import { unstable_rethrow } from "next/navigation";
import { ZodError } from "zod";

export type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: string; code?: string; fieldErrors?: Record<string, string> };

const EXPECTED = ["NotFoundError", "ForbiddenError", "PlanLimitError", "RateLimitError", "QuoteClosedError", "ConflictError", "UserError", "InvoiceError", "TeamError", "IntegrationError", "BillingError", "LibraryError"];

/** Thrown for messages that are safe to show the user. */
export class UserError extends Error {
  name = "UserError";
}

/** Runs a server action body and converts errors into a typed result the client can toast. */
export async function run<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    unstable_rethrow(e); // let redirect()/notFound() through
    if (e instanceof ZodError) {
      const fieldErrors = Object.fromEntries(e.issues.map((i) => [i.path.join("."), i.message]));
      return { ok: false, error: e.issues[0]?.message ?? "Check the form", fieldErrors };
    }
    // Match on the explicit `name` field: production minification renames classes, so constructor.name is unreliable.
    if (e instanceof Error && EXPECTED.includes(e.name)) return { ok: false, error: e.message, code: e.name };
    console.error(e); // Sentry hook: report here when SENTRY_DSN is configured
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}
