import { describe, expect, it } from "vitest";
import { pageOf, readPaging, PAGE_SIZE, MAX_PAGE_SIZE } from "./paging";

const u = (qs: string) => new URL(`http://x/api?${qs}`);

describe("readPaging", () => {
  it("uses sensible defaults", () => {
    expect(readPaging(u(""))).toEqual({ limit: PAGE_SIZE, offset: 0 });
  });

  it("clamps the page size and rejects negative or junk offsets", () => {
    expect(readPaging(u("limit=9999")).limit).toBe(MAX_PAGE_SIZE);
    expect(readPaging(u("limit=-4")).limit).toBe(1);
    expect(readPaging(u("offset=-10")).offset).toBe(0);
    expect(readPaging(u("offset=abc")).offset).toBe(0);
  });
});

describe("pageOf", () => {
  it("reports another page only when an extra row came back", () => {
    expect(pageOf([1, 2, 3], 2)).toEqual({ data: [1, 2], hasMore: true });
    expect(pageOf([1, 2], 2)).toEqual({ data: [1, 2], hasMore: false });
    expect(pageOf([], 2)).toEqual({ data: [], hasMore: false });
  });
});
