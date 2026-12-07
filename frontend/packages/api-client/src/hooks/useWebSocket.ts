import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { WebSocketEvent, WebSocketEventHandler, WebSocketClient } from '../websocket';
import { getWebSocketClient } from '../websocket';

/**
 * Hook to subscribe to WebSocket events
 */
export function useWebSocketEvent(
  event: WebSocketEvent,
  handler: WebSocketEventHandler,
  enabled: boolean = true
): void {
  const handlerRef = useRef(handler);

  // Keep handler ref up to date
  useEffect(() => {
    handlerRef.current = handler;
  }, [handler]);

  useEffect(() => {
    if (!enabled) return;

    const wsClient = getWebSocketClient();
    if (!wsClient) {
      console.warn('WebSocket client not initialized');
      return;
    }

    // Subscribe with a stable handler wrapper
    const unsubscribe = wsClient.subscribe(event, (data) => {
      handlerRef.current(data);
    });

    return unsubscribe;
  }, [event, enabled]);
}

/**
 * Hook to get WebSocket connection status
 */
export function useWebSocketStatus(): {
  isConnected: boolean;
  client: WebSocketClient | null;
} {
  const [isConnected, setIsConnected] = useState(false);
  const wsClient = getWebSocketClient();

  useEffect(() => {
    if (!wsClient) return;

    const checkStatus = () => {
      setIsConnected(wsClient.isConnected);
    };

    // Check immediately
    checkStatus();

    // Check periodically
    const interval = setInterval(checkStatus, 1000);

    return () => clearInterval(interval);
  }, [wsClient]);

  return { isConnected, client: wsClient };
}

/**
 * Hook to automatically invalidate queries on WebSocket events
 */
export function useWebSocketQueryInvalidation(
  event: WebSocketEvent,
  queryKeys: string[][],
  enabled: boolean = true
): void {
  const queryClient = useQueryClient();

  useWebSocketEvent(
    event,
    () => {
      queryKeys.forEach((key) => {
        queryClient.invalidateQueries({ queryKey: key });
      });
    },
    enabled
  );
}

/**
 * Hook to listen for transaction updates
 */
export function useTransactionUpdates(
  onUpdate?: (transaction: any) => void,
  enabled: boolean = true
): void {
  const queryClient = useQueryClient();

  useWebSocketEvent(
    'transaction.updated',
    (transaction) => {
      // Invalidate payment queries
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      onUpdate?.(transaction);
    },
    enabled
  );

  useWebSocketEvent(
    'transaction.captured',
    (transaction) => {
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      onUpdate?.(transaction);
    },
    enabled
  );

  useWebSocketEvent(
    'transaction.refunded',
    (transaction) => {
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      onUpdate?.(transaction);
    },
    enabled
  );
}

/**
 * Hook to listen for balance updates
 */
export function useBalanceUpdates(
  walletId?: string,
  onUpdate?: (balance: any) => void,
  enabled: boolean = true
): void {
  const queryClient = useQueryClient();

  useWebSocketEvent(
    'balance.updated',
    (data) => {
      // Only invalidate if it's for our wallet
      if (!walletId || data.walletId === walletId) {
        queryClient.invalidateQueries({ queryKey: ['wallets', 'detail', walletId] });
        queryClient.invalidateQueries({ queryKey: ['wallets', 'detail', walletId, 'transfers'] });
        onUpdate?.(data);
      }
    },
    enabled
  );

  useWebSocketEvent(
    'transfer.completed',
    (data) => {
      if (!walletId || data.fromWalletId === walletId || data.toWalletId === walletId) {
        queryClient.invalidateQueries({ queryKey: ['wallets', 'detail', walletId] });
        queryClient.invalidateQueries({ queryKey: ['wallets', 'detail', walletId, 'transfers'] });
        onUpdate?.(data);
      }
    },
    enabled
  );
}

/**
 * Hook to listen for dispute updates
 */
export function useDisputeUpdates(
  onUpdate?: (dispute: any) => void,
  enabled: boolean = true
): void {
  const queryClient = useQueryClient();

  useWebSocketEvent(
    'dispute.created',
    (dispute) => {
      queryClient.invalidateQueries({ queryKey: ['disputes'] });
      onUpdate?.(dispute);
    },
    enabled
  );

  useWebSocketEvent(
    'dispute.updated',
    (dispute) => {
      queryClient.invalidateQueries({ queryKey: ['disputes'] });
      onUpdate?.(dispute);
    },
    enabled
  );

  useWebSocketEvent(
    'dispute.resolved',
    (dispute) => {
      queryClient.invalidateQueries({ queryKey: ['disputes'] });
      onUpdate?.(dispute);
    },
    enabled
  );
}

/**
 * Hook to listen for payout updates
 */
export function usePayoutUpdates(
  onUpdate?: (payout: any) => void,
  enabled: boolean = true
): void {
  const queryClient = useQueryClient();

  useWebSocketEvent(
    'payout.updated',
    (payout) => {
      queryClient.invalidateQueries({ queryKey: ['payouts'] });
      onUpdate?.(payout);
    },
    enabled
  );

  useWebSocketEvent(
    'payout.completed',
    (payout) => {
      queryClient.invalidateQueries({ queryKey: ['payouts'] });
      onUpdate?.(payout);
    },
    enabled
  );
}

/**
 * Hook to show toast notifications for real-time events
 */
export function useRealtimeNotifications(enabled: boolean = true): void {
  useWebSocketEvent(
    'transaction.captured',
    (transaction) => {
      console.log('Transaction captured:', transaction.id);
      // In production, show toast notification
    },
    enabled
  );

  useWebSocketEvent(
    'dispute.created',
    (dispute) => {
      console.log('New dispute:', dispute.id);
      // In production, show toast notification
    },
    enabled
  );

  useWebSocketEvent(
    'payout.completed',
    (payout) => {
      console.log('Payout completed:', payout.id);
      // In production, show toast notification
    },
    enabled
  );
}
