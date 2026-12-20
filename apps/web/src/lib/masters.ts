import 'server-only';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { ApiError, api } from './api';
import type { PublicMasterProfile } from './types';

/**
 * A master's public profile, or the 404 page. Wrapped in React `cache`, so
 * generateMetadata and the page share one API call per request.
 */
export const getMaster = cache(async (slug: string) => {
  try {
    return await api<PublicMasterProfile>(
      `/masters/${encodeURIComponent(slug)}`,
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      notFound();
    }
    throw error;
  }
});
