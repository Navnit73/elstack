import path from "node:path";

/** Dev-only email outbox (.dev-mail/). Never on in a real deployment. */
export const devFallbacks = () => process.env.NODE_ENV !== "production" || process.env.DEV_FALLBACKS === "1";

/**
 * Local-disk uploads: used on a single VPS (UPLOAD_DIR is a folder served at /uploads by nginx)
 * and in development (public/uploads, served by Next).
 */
export const localUploadsEnabled = () => !!process.env.UPLOAD_DIR || devFallbacks();
export const uploadDir = () => process.env.UPLOAD_DIR || path.join(process.cwd(), "public", "uploads");
