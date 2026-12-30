import { describe, expect, it } from "vitest";

import { shouldShowWhatsNew } from "./whats-new";

const done = { onboardingCompleted: true };
const v1 = "2026-11-01T10:00:00Z";
const v2 = "2026-11-08T10:00:00Z";

describe("whats-new popup", () => {
  it("stays off by default even with an unseen release", () => {
    expect(shouldShowWhatsNew("/feed", done, v1, false, null)).toBe(false);
    expect(shouldShowWhatsNew("/feed", done, v1, undefined, null)).toBe(false);
  });

  it("opens on the feed once per release when enabled, then stays closed", () => {
    expect(shouldShowWhatsNew("/feed", done, v1, true, null)).toBe(true);
    expect(shouldShowWhatsNew("/feed", done, v1, true, v1)).toBe(false);
  });

  it("opens again when the release is republished", () => {
    expect(shouldShowWhatsNew("/feed", done, v2, true, v1)).toBe(true);
  });

  it("stays closed with nothing on air", () => {
    expect(shouldShowWhatsNew("/feed", done, null, true, null)).toBe(false);
  });

  it("waits for the onboarding and stays off other pages and signed-out visits", () => {
    expect(shouldShowWhatsNew("/feed", { onboardingCompleted: false }, v1, true, null)).toBe(false);
    expect(shouldShowWhatsNew("/boas-vindas", done, v1, true, null)).toBe(false);
    expect(shouldShowWhatsNew("/feed", null, v1, true, null)).toBe(false);
  });

  it("treats a backend without the onboarding field as done", () => {
    expect(shouldShowWhatsNew("/feed", {}, v1, true, null)).toBe(true);
  });
});
