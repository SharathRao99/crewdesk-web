import "server-only";

import { QueryClient } from "@tanstack/react-query";
import { cache } from "react";

/**
 * One QueryClient per request, for server components that prefetch data. The page prefetches into it,
 * dehydrates it into a HydrationBoundary, and the browser's useQuery starts with that data already there.
 * Never shared between requests: it would mix one person's data into another's.
 */
export const getQueryClient = cache(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } }));
