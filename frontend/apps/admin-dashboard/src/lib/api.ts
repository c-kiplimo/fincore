'use client';

import {
  createApiClient,
  PaymentsApi,
  PayoutsApi,
  MerchantsApi,
  DisputesApi,
  ReportsApi,
  SettingsApi,
  AdminApi,
} from '@fincore/api-client';
import { getSession, signOut } from 'next-auth/react';

// Reading the session is a network call; reuse the token briefly instead of asking on every request.
let cachedToken: { value: string; at: number } | null = null;
const TOKEN_CACHE_MS = 60_000;

async function cachedAccessToken(): Promise<string | null> {
  if (cachedToken && Date.now() - cachedToken.at < TOKEN_CACHE_MS) {
    return cachedToken.value;
  }
  try {
    const session = await getSession({ broadcast: false });
    const token = session?.accessToken ?? null;
    // Only cache a real token, so a sign-in that has just completed is picked up straight away.
    cachedToken = token ? { value: token, at: Date.now() } : null;
    return token;
  } catch {
    return null;
  }
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';

// Create API client with auth token from session
const client = createApiClient({
  baseURL: API_URL,
  getAccessToken: cachedAccessToken,
  onUnauthorized: () => {
    // The backend rejected the token: end the session so the user signs in again.
    cachedToken = null;
    void signOut({ callbackUrl: '/login' });
  },
});

// Export singleton API instances
export const paymentsApi = new PaymentsApi(client);
export const payoutsApi = new PayoutsApi(client);
export const merchantsApi = new MerchantsApi(client);
export const disputesApi = new DisputesApi(client);
export const reportsApi = new ReportsApi(client);
export const settingsApi = new SettingsApi(client);
export const adminApi = new AdminApi(client);
