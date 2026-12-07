'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { SessionProvider } from 'next-auth/react';
import { Toaster } from '@fincore/ui';
import { useRef } from 'react';

export function Providers({ children }: { children: React.ReactNode }) {
  const queryClientRef = useRef<QueryClient>();

  if (!queryClientRef.current) {
    queryClientRef.current = new QueryClient({
      defaultOptions: {
        queries: {
          staleTime: 5 * 60 * 1000, // 5 minutes
          // 4xx responses won't change on retry, so fail fast instead of backing off.
          retry: (failureCount, error) => {
            const status = (error as { response?: { status?: number } }).response?.status;
            if (status && status >= 400 && status < 500) return false;
            return failureCount < 2;
          },
          refetchOnWindowFocus: false,
        },
        mutations: {
          retry: false,
        },
      },
    });
  }

  return (
    <SessionProvider>
      <QueryClientProvider client={queryClientRef.current}>
        {children}
        <Toaster />
        <ReactQueryDevtools initialIsOpen={false} />
      </QueryClientProvider>
    </SessionProvider>
  );
}
