import "server-only";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { nanoid } from "nanoid";
import crypto from "node:crypto";

export const ALLOWED_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic" };
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

// Works with Cloudflare R2 (S3-compatible endpoint) or AWS S3.
const bucket = process.env.S3_BUCKET;
const publicBase = process.env.S3_PUBLIC_URL; // e.g. https://files.quoteasily.com
const client = bucket
  ? new S3Client({
      region: process.env.S3_REGION ?? "auto",
      endpoint: process.env.S3_ENDPOINT, // R2: https://<account>.r2.cloudflarestorage.com
      credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID!, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY! },
    })
  : null;

export const remoteStorage = !!client;

export function newKey(orgId: string, kind: "logo" | "photo", contentType: string) {
  return `${orgId}/${kind}/${nanoid(16)}.${ALLOWED_TYPES[contentType]}`;
}

/** Presigned PUT valid for 5 minutes; the browser uploads directly to the bucket. */
export async function presign(key: string, contentType: string, size: number) {
  if (!client || !bucket || !publicBase) throw new Error("Remote storage is not configured");
  const url = await getSignedUrl(client, new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: contentType, ContentLength: size }), { expiresIn: 300 });
  return { uploadUrl: url, publicUrl: `${publicBase.replace(/\/$/, "")}/${key}` };
}

/** HMAC for dev upload URLs so only server-issued keys can be written. */
export const signUpload = (key: string, exp: number) => crypto.createHmac("sha256", process.env.AUTH_SECRET!).update(`${key}:${exp}`).digest("hex");
