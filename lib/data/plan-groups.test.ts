import { describe, expect, it } from "vitest";
import { planGroup } from "./plan-groups";

describe("planGroup", () => {
  it("groups 1 day plans as daily", () => {
    expect(planGroup("1 Day")).toBe("daily");
  });

  it("groups 2 and 3 day plans as 2 days", () => {
    expect(planGroup("2 Days")).toBe("two-days");
    expect(planGroup("3 Days")).toBe("two-days");
  });

  it("groups 4 to 7 day plans as weekly", () => {
    expect(planGroup("7 Days")).toBe("weekly");
  });

  it("groups 8 to 14 day plans as 2 weeks", () => {
    expect(planGroup("14 Days")).toBe("two-weeks");
  });

  it("groups 15 days and longer as monthly", () => {
    expect(planGroup("30 Days")).toBe("monthly");
    expect(planGroup("365 Days")).toBe("monthly");
  });

  it("returns null when validity has no number", () => {
    expect(planGroup("Unlimited")).toBeNull();
  });
});
