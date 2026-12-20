/**
 * Same-site paths only, so a crafted link can't send people to another website after sign-in.
 * Accepts a path or a full URL (Auth.js sends the full callbackUrl); keeps only path + query.
 * Backslashes are rejected because browsers treat "/\evil.com" like "//evil.com".
 */
export function safeNext(v: unknown): string | undefined {
  if (typeof v !== "string" || !v || v.includes("\\") || /[\u0000-\u001f]/.test(v)) return undefined;
  if (v.startsWith("//") || (!v.startsWith("/") && !/^https?:\/\//i.test(v))) return undefined;
  if (!URL.canParse(v, "http://x")) return undefined;
  const u = new URL(v, "http://x");
  const path = `${u.pathname.replace(/^\/+/, "/")}${u.search}`;
  return path.startsWith("//") ? undefined : path;
}
