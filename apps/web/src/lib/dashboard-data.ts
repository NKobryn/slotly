import 'server-only';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { ApiError, api } from './api';
import { getCurrentUser, getSessionToken } from './session';
import type { OwnMasterProfile, PublicUser } from './types';

export interface MasterSession {
  user: PublicUser;
  token: string;
}

/**
 * The dashboard is for masters only: a guest goes to sign in and comes back,
 * a client goes to their own bookings. The API checks the role on every call
 * anyway; this only picks the right page.
 */
export async function requireMaster(next: string): Promise<MasterSession> {
  const [user, token] = await Promise.all([
    getCurrentUser(),
    getSessionToken(),
  ]);
  if (!user || !token) {
    redirect(`/login?next=${encodeURIComponent(next)}`);
  }
  if (user.role !== 'MASTER') {
    redirect('/bookings');
  }
  return { user, token };
}

/** The master's own profile, or null before they have created one. */
export const getOwnProfile = cache(
  async (token: string): Promise<OwnMasterProfile | null> => {
    try {
      return await api<OwnMasterProfile>('/masters/me', { token });
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        return null;
      }
      throw error;
    }
  },
);

/** Pages that need a profile send a master without one to create it first. */
export async function requireProfile(
  next: string,
): Promise<MasterSession & { profile: OwnMasterProfile }> {
  const session = await requireMaster(next);
  const profile = await getOwnProfile(session.token);
  if (!profile) {
    redirect('/dashboard/profile');
  }
  return { ...session, profile };
}
