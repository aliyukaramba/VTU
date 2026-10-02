import { describe, expect, it } from "vitest";
import { CLI_ONLY_ROLES, missingPermissions } from "./team";

describe("missingPermissions", () => {
  it("is empty when the actor holds every permission in the role", () => {
    expect(missingPermissions(["A", "B", "C"], ["A", "C"])).toEqual([]);
  });

  it("lists the permissions the actor lacks", () => {
    expect(missingPermissions(["A"], ["A", "B", "C"])).toEqual(["B", "C"]);
  });

  it("treats a role with no permissions as grantable", () => {
    expect(missingPermissions([], [])).toEqual([]);
  });
});

describe("CLI_ONLY_ROLES", () => {
  it("keeps SUPER_ADMIN out of the web UI", () => {
    expect(CLI_ONLY_ROLES).toContain("SUPER_ADMIN");
  });
});
