/** Shared paging for admin "browse everyone" lists: fetch one extra row to know if there is a next page. */
export const PAGE_SIZE = 25;
export const MAX_PAGE_SIZE = 50;

export function readPaging(url: URL): { limit: number; offset: number } {
  const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, Number(url.searchParams.get("limit")) || PAGE_SIZE));
  const offset = Math.max(0, Number(url.searchParams.get("offset")) || 0);
  return { limit, offset };
}

export function pageOf<T>(rowsPlusOne: T[], limit: number): { data: T[]; hasMore: boolean } {
  return { data: rowsPlusOne.slice(0, limit), hasMore: rowsPlusOne.length > limit };
}
