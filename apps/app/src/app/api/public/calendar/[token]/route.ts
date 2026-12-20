import { connectDb } from "@/lib/db";
import { rateLimit, RateLimitError } from "@/lib/rate-limit";
import { calendarFeed } from "@/server/services/integrations";

export const dynamic = "force-dynamic";

/** Private calendar feed: the token in the URL is the only key (reset it in Settings to revoke). */
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    await rateLimit(`cal:${req.headers.get("x-forwarded-for") ?? "local"}`, 60, 60);
  } catch (e) {
    if (e instanceof RateLimitError) return new Response(e.message, { status: 429 });
    throw e;
  }
  await connectDb();
  const token = (await params).token.replace(/\.ics$/, "");
  const ics = await calendarFeed(token, process.env.NEXT_PUBLIC_APP_URL ?? "");
  if (!ics) return new Response("Not found", { status: 404 });
  return new Response(ics, { headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "private, max-age=900", "X-Robots-Tag": "noindex" } });
}
