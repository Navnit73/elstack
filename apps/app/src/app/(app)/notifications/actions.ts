"use server";
import { getTenant } from "@/server/tenant";
import { run } from "@/server/action";
import { markNotificationsSeen } from "@/server/services/notifications";

export async function markNotificationsSeenAction() {
  return run(async () => {
    const t = await getTenant();
    await markNotificationsSeen(t);
  });
}
