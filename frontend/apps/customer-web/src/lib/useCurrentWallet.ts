'use client';

import { useSession } from 'next-auth/react';
import { useWallets } from '@fincore/api-client/hooks';
import { walletsApi } from './api';

/**
 * The signed-in customer's main wallet.
 * A login is linked to an individual; the individual can hold several wallets, and the MAIN one is the default.
 */
export function useCurrentWallet() {
  const { data: session, status } = useSession();
  const individualId = session?.user?.individualId;

  const walletsQuery = useWallets(walletsApi, individualId ?? '', { enabled: !!individualId });
  const wallets = walletsQuery.data ?? [];
  const wallet = wallets.find((w) => w.kind === 'MAIN' && w.status === 'ACTIVE') ?? wallets[0];

  return {
    individualId,
    wallet,
    walletId: wallet?.id,
    wallets,
    isLoading: status === 'loading' || walletsQuery.isLoading,
    error: walletsQuery.error,
  };
}
