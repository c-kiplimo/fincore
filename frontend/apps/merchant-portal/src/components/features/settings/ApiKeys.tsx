'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Copy, KeyRound, Plus } from 'lucide-react';
import type { ApiKey } from '@fincore/types';
import {
  Alert,
  Badge,
  Button,
  Card,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  Input,
  PageHeader,
  Skeleton,
} from '@fincore/ui';
import { useApiKeys, useCreateApiKey, useRevokeApiKey } from '@fincore/api-client/hooks';
import { formatDateTime } from '@fincore/utils';
import { settingsApi } from '@/lib/api';

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied`);
  } catch {
    toast.error('Copy failed. Select the text and copy it manually.');
  }
}

/** Secret API keys for server-to-server calls. */
export function ApiKeys() {
  const { data: keys, isLoading, error } = useApiKeys(settingsApi);
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [secret, setSecret] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<ApiKey | null>(null);

  const create = useCreateApiKey(settingsApi, {
    onSuccess: (res) => {
      setSecret(res.secretKey);
      setName('');
    },
    onError: (e) => toast.error(e.message || 'Could not create the key'),
  });
  const revoke = useRevokeApiKey(settingsApi, {
    onSuccess: () => {
      toast.success('Key revoked');
      setRevoking(null);
    },
    onError: (e) => toast.error(e.message || 'Could not revoke the key'),
  });

  const closeCreate = () => {
    setCreateOpen(false);
    setSecret(null);
    setName('');
  };

  return (
    <div>
      <PageHeader
        title="API keys"
        description={
          <>
            Authenticate server-to-server calls with <code className="text-slate-700">Authorization: Bearer sk_live_…</code>.
            Keep keys secret; anyone holding one can act as your business.
          </>
        }
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus aria-hidden="true" />
            Create key
          </Button>
        }
      />

      <Card>
        {isLoading ? (
          <div className="space-y-3 p-5">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : error ? (
          <div className="p-5">
            <Alert variant="error">API keys could not be loaded.</Alert>
          </div>
        ) : !keys || keys.length === 0 ? (
          <EmptyState
            icon={<KeyRound />}
            title="No API keys"
            description="Create a key to call the FinCore API from your servers."
            action={
              <Button onClick={() => setCreateOpen(true)}>
                <Plus aria-hidden="true" />
                Create key
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-2.5">Name</th>
                  <th className="px-5 py-2.5">Key</th>
                  <th className="px-5 py-2.5">Status</th>
                  <th className="px-5 py-2.5">Last used</th>
                  <th className="px-5 py-2.5">Created</th>
                  <th className="px-5 py-2.5">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {keys.map((k) => (
                  <tr key={k.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3 font-medium text-slate-900">{k.name}</td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-600">{k.keyPrefix}…</td>
                    <td className="px-5 py-3">
                      <Badge variant={k.status === 'ACTIVE' ? 'completed' : 'canceled'} dot>
                        {k.status === 'ACTIVE' ? 'Active' : 'Revoked'}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-500">{k.lastUsedAt ? formatDateTime(k.lastUsedAt) : 'Never'}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-500">{formatDateTime(k.createdAt)}</td>
                    <td className="px-5 py-3 text-right">
                      {k.status === 'ACTIVE' && (
                        <Button size="sm" variant="ghost" className="text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => setRevoking(k)}>
                          Revoke
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Create */}
      <Dialog open={createOpen} onOpenChange={(open) => !open && closeCreate()}>
        <DialogContent className="sm:max-w-md">
          {secret ? (
            <>
              <DialogHeader>
                <DialogTitle>Copy your secret key</DialogTitle>
                <DialogDescription>This is the only time the full key is shown. Store it in your secret manager.</DialogDescription>
              </DialogHeader>
              <div className="flex items-center gap-2">
                <code className="flex-1 break-all rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-800">
                  {secret}
                </code>
                <Button variant="outline" size="icon" aria-label="Copy key" onClick={() => copy(secret, 'Key')}>
                  <Copy aria-hidden="true" />
                </Button>
              </div>
              <DialogFooter>
                <Button onClick={closeCreate}>Done</Button>
              </DialogFooter>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (name.trim()) create.mutate({ name: name.trim() });
              }}
              className="space-y-4"
            >
              <DialogHeader>
                <DialogTitle>Create API key</DialogTitle>
                <DialogDescription>Name the key after the system that will use it.</DialogDescription>
              </DialogHeader>
              <Input label="Name" placeholder="e.g. Checkout server" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} autoFocus />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={closeCreate}>
                  Cancel
                </Button>
                <Button type="submit" loading={create.isPending} disabled={!name.trim()}>
                  Create key
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Revoke confirmation */}
      <Dialog open={!!revoking} onOpenChange={(open) => !open && setRevoking(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Revoke “{revoking?.name}”?</DialogTitle>
            <DialogDescription>Requests using this key will fail immediately. This cannot be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRevoking(null)}>
              Cancel
            </Button>
            <Button variant="danger" loading={revoke.isPending} onClick={() => revoking && revoke.mutate(revoking.id)}>
              Revoke key
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
