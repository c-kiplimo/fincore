import type { Metadata } from 'next';
import { PageHeader } from '@fincore/ui';
import { ProfileForm } from '@/components/features/settings/ProfileForm';

export const metadata: Metadata = { title: 'Account' };

export default function ProfilePage() {
  return (
    <div>
      <PageHeader title="Account" description="Your profile and sign-in security." />
      <ProfileForm />
    </div>
  );
}
