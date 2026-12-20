"use client";
import { useEffect } from "react";

const CHECK_EVERY_MS = 5 * 60_000;

/** Sends the user to the login page as soon as an open tab's session has expired or been ended elsewhere. */
export function SessionGuard() {
  useEffect(() => {
    const check = async () => {
      try {
        const res = await fetch("/api/auth/session", { cache: "no-store" });
        if (res.ok && !(await res.json())?.user) window.location.assign(`/login?callbackUrl=${encodeURIComponent(location.pathname + location.search)}`);
      } catch { /* offline: try again later */ }
    };
    const onVisible = () => document.visibilityState === "visible" && void check();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", check);
    const id = setInterval(check, CHECK_EVERY_MS);
    return () => { document.removeEventListener("visibilitychange", onVisible); window.removeEventListener("online", check); clearInterval(id); };
  }, []);
  return null;
}
