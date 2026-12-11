import { describe, expect, it } from "vitest";
import type { User } from "@supabase/supabase-js";
import { hasRecoverableEmail, isAnonymousUser } from "@/lib/auth/user";
import { isStateCode, stateName } from "@/lib/states";

function user(partial: Partial<User>): User {
  return { id: "x", app_metadata: {}, user_metadata: {}, aud: "authenticated", created_at: "", ...partial } as User;
}

describe("anonymous detection", () => {
  it("treats is_anonymous and missing email as anonymous", () => {
    expect(isAnonymousUser(user({ is_anonymous: true }))).toBe(true);
    expect(isAnonymousUser(user({ is_anonymous: false, email: undefined }))).toBe(true);
    expect(isAnonymousUser(user({ is_anonymous: false, email: "a@b.com" }))).toBe(false);
    expect(hasRecoverableEmail(user({ email: "a@b.com", is_anonymous: false }))).toBe(true);
    expect(hasRecoverableEmail(user({ is_anonymous: true }))).toBe(false);
  });
});

describe("states", () => {
  it("validates codes and names", () => {
    expect(isStateCode("tx")).toBe(true);
    expect(isStateCode("XX")).toBe(false);
    expect(stateName("TX")).toBe("Texas");
  });
});
