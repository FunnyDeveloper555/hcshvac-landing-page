import { describe, expect, it } from "vitest";
import { passwordProblem, passwordPageUrl } from "@/lib/passwordRules";

describe("passwordProblem", () => {
  it("refuses a password shorter than 8 characters", () => {
    expect(passwordProblem("short1!", "short1!")).toMatch(/at least 8/);
  });
  it("refuses when the confirmation differs", () => {
    expect(passwordProblem("LongEnough1!", "LongEnough2!")).toMatch(/do not match/);
  });
  it("accepts a matching password of 8 or more characters", () => {
    expect(passwordProblem("LongEnough1!", "LongEnough1!")).toBeNull();
  });
});

describe("passwordPageUrl", () => {
  it("points at the set-password page of the same site", () => {
    expect(passwordPageUrl("https://hcshvac.com/")).toBe("https://hcshvac.com/reset-password");
  });
});
