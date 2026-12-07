'use client';

import { PageHeader } from '@fincore/ui';

/** Page title block. Navigation, the user menu and sign-out live in the app shell. */
export function Header({
  title,
  description,
  actions,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return <PageHeader title={title} description={description} actions={actions} className="mb-0" />;
}
