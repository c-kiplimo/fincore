'use client';

import { useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { createWebSocketClient } from '@fincore/api-client';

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
        console.error('[Admin] WebSocket error:', error);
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

  return <>{children}</>;
}
