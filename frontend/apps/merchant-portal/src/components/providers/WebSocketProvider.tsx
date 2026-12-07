'use client';

import { useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { createWebSocketClient } from '@fincore/api-client';
import { usePayoutUpdates, useDisputeUpdates } from '@fincore/api-client/hooks';
import { toast } from 'sonner';

// Real-time updates are opt-in: the backend has no WebSocket endpoint yet,
// so only connect when a URL is configured.
const WS_URL = process.env.NEXT_PUBLIC_WS_URL;

export function WebSocketProvider({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();

  useEffect(() => {
    if (!WS_URL || !session?.accessToken) {
      return;
    }

    // Create WebSocket client
    const wsClient = createWebSocketClient({
      url: WS_URL,
      getAccessToken: async () => session.accessToken || null,

      onError: (error) => {
        console.error('[Merchant] WebSocket error:', error);
      },
      reconnectInterval: 3000,
      maxReconnectAttempts: 10,
    });

    // Connect to WebSocket
    wsClient.connect();

    // Cleanup on unmount
    return () => {
      wsClient.disconnect();
    };
  }, [session?.accessToken]);

  // Real-time notifications for merchants
  usePayoutUpdates((payout) => {
    toast.info(`Payout ${payout.id} is now ${String(payout.status).toLowerCase()}`);
  });

  useDisputeUpdates((dispute) => {
    toast.warning(`Dispute ${dispute.id} is now ${String(dispute.status).toLowerCase()}`);
  });

  return <>{children}</>;
}
