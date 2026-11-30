export interface PaginatedResult<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export function paginate<T>(
  values: T[],
  pageValue?: string,
  limitValue?: string,
): PaginatedResult<T> {
  const parsedPage = Number(pageValue ?? 1);
  const parsedLimit = Number(limitValue ?? 10);
  const requestedPage = Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const limit =
    Number.isInteger(parsedLimit) && parsedLimit > 0
      ? Math.min(parsedLimit, 100)
      : 10;
  const total = values.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const page = Math.min(requestedPage, totalPages);

  return {
    items: values.slice((page - 1) * limit, page * limit),
    page,
    limit,
    total,
    totalPages,
  };
}
