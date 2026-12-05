"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import { parseFilters, serializeFilters, type BoardFilters } from "@/lib/board/filters";

/** Board filters stored in the URL query string. Must be used inside <Suspense>. */
export function useBoardFilters() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  const filters = useMemo(() => parseFilters(new URLSearchParams(searchParams.toString())), [searchParams]);

  const setFilters = useCallback(
    (patch: Partial<BoardFilters>) => {
      const next = serializeFilters({ ...filters, ...patch }, new URLSearchParams(searchParams.toString()));
      const query = next.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [filters, pathname, router, searchParams],
  );

  return { filters, setFilters };
}
