export interface PageRequest {
  page: number;
  pageSize: number;
}

export interface PageResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export function paginateArray<T>(
  allItems: T[],
  page: number = 1,
  pageSize: number = 12
): PageResult<T> {
  const safeSize = Math.max(1, Math.min(100, Math.floor(pageSize)));
  const totalItems = allItems.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const safePage = Math.max(1, Math.min(totalPages, Math.floor(page)));
  const start = (safePage - 1) * safeSize;
  const items = allItems.slice(start, start + safeSize);

  return {
    items,
    page: safePage,
    pageSize: safeSize,
    totalItems,
    totalPages,
    hasNext: safePage < totalPages,
    hasPrev: safePage > 1,
  };
}

export function toSupabaseRange(page: number, pageSize: number): { from: number; to: number } {
  const safePage = Math.max(1, Math.floor(page));
  const safeSize = Math.max(1, Math.min(100, Math.floor(pageSize)));
  const from = (safePage - 1) * safeSize;
  return { from, to: from + safeSize - 1 };
}
