import { describe, expect, it } from "vitest";
import { publicDecisionSchema } from "@/lib/validators";

const token = "x".repeat(24);
const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

describe("drawn signature on acceptance", () => {
  it("requires a signature to accept, but not to decline", () => {
    expect(publicDecisionSchema.safeParse({ token, decision: "accept", name: "Pat" }).success).toBe(false);
    expect(publicDecisionSchema.safeParse({ token, decision: "accept", name: "Pat", signature: png }).success).toBe(true);
    expect(publicDecisionSchema.safeParse({ token, decision: "decline" }).success).toBe(true);
  });

  it("only accepts an inline PNG, never a URL or other content", () => {
    for (const bad of ["https://evil.example/x.png", "/uploads/a/logo/x.png", "data:image/svg+xml;base64,PHN2Zz4=", "data:image/png;base64,<script>", `data:image/png;base64,${"A".repeat(300_000)}`]) {
      expect(publicDecisionSchema.safeParse({ token, decision: "accept", name: "Pat", signature: bad }).success).toBe(false);
    }
  });
});
