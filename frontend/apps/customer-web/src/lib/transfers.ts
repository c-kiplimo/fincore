import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Repeat, Store, type LucideIcon } from 'lucide-react';
import type { Transfer } from '@fincore/types';

export interface TransferDisplay {
  label: string;
  counterparty?: string;
  icon: LucideIcon;
  /** Money came into this wallet. */
  incoming: boolean;
}

/** How a wallet movement reads from the point of view of `walletId`. */
export function describeTransfer(transfer: Transfer, walletId?: string): TransferDisplay {
  const incoming = transfer.toRef === walletId;
  switch (transfer.transferType) {
    case 'TOP_UP':
      return { label: 'Top-up', counterparty: transfer.fromRef?.replace(/_/g, ' ').toLowerCase(), icon: ArrowDownLeft, incoming: true };
    case 'WALLET_PAYMENT':
      return { label: 'Merchant payment', counterparty: transfer.toRef, icon: Store, incoming: false };
    case 'MERCHANT_DISBURSEMENT':
      return { label: 'Received from merchant', counterparty: transfer.fromRef, icon: ArrowDownLeft, incoming: true };
    case 'CONVERSION':
      return { label: 'Currency conversion', icon: Repeat, incoming };
    case 'OWN':
      return { label: 'Between your wallets', icon: ArrowLeftRight, incoming };
    default:
      return incoming
        ? { label: 'Received', counterparty: transfer.fromRef, icon: ArrowDownLeft, incoming: true }
        : { label: 'Sent', counterparty: transfer.toRef, icon: ArrowUpRight, incoming: false };
  }
}
