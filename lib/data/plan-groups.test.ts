import { describe, expect, it } from "vitest";
import { planGroup } from "./plan-groups";

describe("planGroup", () => {
  it("groups 1 to 3 day plans as daily", () => {
    expect(planGroup("1 Day")).toBe("daily");
    expect(planGroup("2 Days")).toBe("daily");
    expect(planGroup("3 Days")).toBe("daily");
  });

  it("groups 4 to 14 day plans as weekly", () => {
    expect(planGroup("7 Days")).toBe("weekly");
    expect(planGroup("14 Days")).toBe("weekly");
  });

  it("groups longer plans as monthly", () => {
    expect(planGroup("30 Days")).toBe("monthly");
    expect(planGroup("365 Days")).toBe("monthly");
  });

  it("returns null when validity has no number", () => {
    expect(planGroup("Unlimited")).toBeNull();
  });
});
