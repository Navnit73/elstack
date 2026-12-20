import { Types } from "mongoose";
import type { TenantCtx } from "@/server/tenant";

export const PAGE_SIZE = 20;

/** Every tenant query goes through this: merges the org filter into the caller's filter. */
export function scoped<T extends object>(ctx: TenantCtx, filter: T = {} as T) {
  return { ...filter, organizationId: new Types.ObjectId(ctx.orgId) };
}

/** Builds {$set, $unset}: Mongoose drops undefined keys from $set, so a cleared optional field would never save. */
export function setUnset(fields: Record<string, unknown>) {
  const $set: Record<string, unknown> = {}, $unset: Record<string, 1> = {};
  for (const [k, v] of Object.entries(fields)) {
    if (v === undefined) $unset[k] = 1;
    else $set[k] = v;
  }
  return Object.keys($unset).length ? { $set, $unset } : { $set };
}

export const isId =(id: unknown): id is string => typeof id === "string" && Types.ObjectId.isValid(id);

export const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const pageOf = (page?: number) => Math.max(1, Math.floor(page || 1));

/** Convert lean Mongo docs to plain JSON (ObjectIds and Dates to strings) for client components. */
export function plain<T>(doc: T): Serialized<T> {
  return JSON.parse(JSON.stringify(doc));
}
export type Serialized<T> = T extends Types.ObjectId
  ? string
  : T extends Date
    ? string
    : T extends (infer U)[]
      ? Serialized<U>[]
      : T extends object
        ? { [K in keyof T]: Serialized<T[K]> }
        : T;
