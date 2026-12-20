"use client";
import { useState } from "react";

/** Uploads an image via a presigned URL (R2/S3) or the dev fallback; resolves to the public URL. */
export function useUpload(kind: "logo" | "photo") {
  const [uploading, setUploading] = useState(false);
  async function upload(file: File): Promise<string> {
    setUploading(true);
    try {
      const res = await fetch("/api/upload", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contentType: file.type, size: file.size, kind }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Upload failed");
      const put = await fetch(data.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
      if (!put.ok) throw new Error("Upload failed");
      return data.publicUrl as string;
    } finally {
      setUploading(false);
    }
  }
  return { upload, uploading };
}
