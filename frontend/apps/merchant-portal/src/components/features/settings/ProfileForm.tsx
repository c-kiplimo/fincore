'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { toast } from 'sonner';
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Input,
  Skeleton,
} from '@fincore/ui';
import { useChangePassword, useProfile, useUpdateProfile } from '@fincore/api-client/hooks';
import { settingsApi } from '@/lib/api';

/** The signed-in user's details and password. */
export function ProfileForm() {
  const { data: session } = useSession();
  const { data: profile, isLoading, error } = useProfile(settingsApi);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');

  useEffect(() => {
    if (profile) {
      setName(profile.name);
      setEmail(profile.email);
    }
  }, [profile]);

  const update = useUpdateProfile(settingsApi, {
    onSuccess: () => toast.success('Profile updated'),
    onError: (e) => toast.error(e.message || 'Could not update your profile'),
  });
  const changePassword = useChangePassword(settingsApi, {
    onSuccess: () => {
      toast.success('Password changed');
      setCurrent('');
      setNext('');
      setConfirm('');
    },
    onError: (e) => toast.error(e.message || 'Could not change your password'),
  });

  if (isLoading) return <Skeleton className="h-72 w-full" />;
  if (error || !profile) return <Alert variant="error">Your profile could not be loaded.</Alert>;

  const dirty = name.trim() !== profile.name || email.trim().toLowerCase() !== profile.email;
  const tooShort = next.length > 0 && next.length < 12;
  const mismatch = confirm.length > 0 && confirm !== next;

  return (
    <div className="space-y-6">
      <Card>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            update.mutate({ name: name.trim(), email: email.trim() });
          }}
        >
          <CardHeader>
            <CardTitle>Profile</CardTitle>
            <CardDescription>Your name and sign-in email.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} />
            <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <dl className="grid gap-4 rounded-lg bg-slate-50 p-4 text-sm sm:col-span-2 sm:grid-cols-3">
              <div>
                <dt className="text-slate-500">Role</dt>
                <dd className="mt-0.5 font-medium text-slate-900">{profile.role}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Merchant ID</dt>
                <dd className="mt-0.5 font-mono text-slate-900">{session?.user?.merchantId ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Legal entity</dt>
                <dd className="mt-0.5 font-medium text-slate-900">{profile.tenantId}</dd>
              </div>
            </dl>
          </CardContent>
          <CardFooter className="justify-end">
            <Button type="submit" loading={update.isPending} disabled={!dirty || !name.trim()}>
              Save profile
            </Button>
          </CardFooter>
        </form>
      </Card>

      <Card>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            changePassword.mutate({ currentPassword: current, newPassword: next });
          }}
        >
          <CardHeader>
            <CardTitle>Password</CardTitle>
            <CardDescription>At least 12 characters. You stay signed in on this device.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <Input label="Current password" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
            <Input
              label="New password"
              type="password"
              autoComplete="new-password"
              value={next}
              onChange={(e) => setNext(e.target.value)}
              error={tooShort ? 'Use at least 12 characters' : undefined}
            />
            <Input
              label="Confirm new password"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              error={mismatch ? 'Passwords do not match' : undefined}
            />
          </CardContent>
          <CardFooter className="justify-end">
            <Button
              type="submit"
              loading={changePassword.isPending}
              disabled={!current || next.length < 12 || next !== confirm}
            >
              Change password
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
